# ME ValueChain

📄 **Documentação visual:** https://vaz-123ale.github.io/me-valuechain/

**Identificação de perdas financeiras, auditoria e rastreabilidade de compras corporativas B2B.**
Projeto integrador — Atividade Principal 2 (Fundamentos de JavaScript, Ada Tech), contextualizado no ecossistema do Mercado Eletrônico.

> Proposta acadêmica. Nome, arquitetura, parâmetros e metas não são funcionalidades oficiais do Mercado Eletrônico. Nenhuma divergência apontada pelo sistema é tratada como fraude ou prejuízo comprovado.

---

## 1. Descrição do sistema

O ME ValueChain compara as **condições negociadas** (contrato vigente: preço, desconto, frete) com o que aconteceu depois — **recebimentos, faturamentos e pagamentos** — e aponta divergências como:

| Tipo | Regra |
|---|---|
| Preço divergente | preço faturado acima do vigente, sem versão contratual que o justifique |
| Desconto não aplicado | desconto faturado menor que o contratual |
| Frete indevido | frete cobrado acima do permitido (considera exceções autorizadas) |
| Fatura duplicada | segunda fatura, com outro id, para a **mesma entrega** |
| Pagamento duplicado | segunda quitação da mesma fatura |
| Reajuste irregular | preço de uma versão contratual **posterior** à data do pedido |
| Quantidade divergente | quantidade faturada maior que a recebida |
| Alterações posteriores | (base real) `Change Price` / `Change Quantity` depois da criação do item; detectadas também por adulteração no histórico |

Cada divergência nasce como **inconsistência suspeita**, entra numa **fila FIFO** e só vira **erro confirmado** depois da análise humana (ou é descartada). Valores sinalizados, confirmados e recuperados são contabilizados separadamente.

**Para quem:** equipes de compras, financeiro, controladoria e auditoria de empresas compradoras.

## 2. Como executar

Requisitos: **Node.js 18+** (testado em v22). Nenhuma dependência externa (`npm install` não é necessário).

```bash
npm start                 # servidor em http://localhost:3000
npm test                  # testes com console.assert (silenciosos quando passam)
npm run benchmark         # mede 100, 1.000, 5.000 e 10.000 pedidos → data/resultados/benchmark.json
npm run relatorio         # relatório no terminal, sem interface
npm run gerar -- 10000    # salva base sintética e gabarito em arquivos separados (data/sintetico/)
npm run importar-bpi      # importa o BPI Challenge 2019 (ver seção 3.1)
npm run docs              # atualiza os números da documentação visual (docs/)
```

**Login de demonstração:** `auditor@valuechain.local` / `ValueChain@2026` — ou crie uma conta na tela de login.

Páginas: **Início** (réplica da tela de referência), **Investigações** (fila e análise), **Pedidos** (negociado × faturado), **Histórico Verificável** (cadeia de hashes e demonstração de adulteração), **Recuperação de valor** (card "Acompanhar recuperação") e **Relatórios** (gabarito, desempenho, diagnóstico da base real). Em cada página é possível alternar entre a base **sintética** e a **real (BPI 2019)**.

## 3. Fontes de dados

Os dados ficam separados por origem e **nunca são misturados**:

| Origem | Onde | O que é |
|---|---|---|
| **Real** | `data/raw/` (não versionado) → `data/real/` | Log de eventos do BPI Challenge 2019 e a amostra derivada dele |
| **Sintética** | gerada em memória (ou `data/sintetico/`) | Contratos, pedidos, faturas e pagamentos fictícios, com erros inseridos |
| **Gabarito** | `data/sintetico/gabarito_<n>.json` | Lista independente dos erros inseridos — o auditor nunca a lê |
| **Derivada** | `data/resultados/`, `data/real/bpi2019_diagnostico.json` | Métricas e diagnósticos calculados pelo sistema |

### 3.1 Base real — BPI Challenge 2019

- Fonte: van Dongen, B.F. (2019). *BPI Challenge 2019*. 4TU.ResearchData. <https://data.4tu.nl/articles/dataset/BPI_Challenge_2019/12715853> — arquivo `BPI_Challenge_2019.xes` (728.558.522 bytes, MD5 `4eb909242351193a61e1c15b9c3cc814`).
- Processo de compras de uma multinacional (Países Baixos): cada caso é um **item de pedido**, com eventos como `Create Purchase Order Item`, `Record Goods Receipt`, `Record Invoice Receipt`, `Clear Invoice`, `Change Price`.
- Importação em *streaming* (`src/dados/bpi-importador.js`): o XES vem em **uma única linha**; o arquivo é lido em blocos de 1 MB e as tags são extraídas com expressão regular, sem carregar tudo na memória.
- **Amostra reproduzível:** 10.000 casos por *reservoir sampling* (algoritmo R) com semente fixa `2019`, preservando todos os eventos de cada caso selecionado.
- **Os valores monetários do log (`Cumulative net worth (EUR)`) foram anonimizados pelos organizadores** e não representam prejuízos reais. Na interface aparecem com asterisco e como "exposição", nunca como perda.
- O log não traz contrato, preço unitário negociado nem desconto. Por isso, na base real o sistema aplica apenas **regras observáveis** no próprio log (alterações posteriores de preço/quantidade, faturamento acima do recebido, fatura antes do recebimento em itens que o exigem, compensações múltiplas, cancelamentos, datas fora do período).

> **Status:** a importação da base real está em processamento e será publicada numa próxima atualização deste repositório, junto com o diagnóstico exploratório da base completa. Até lá, a plataforma funciona com a base sintética.

### 3.2 Base sintética

`src/dados/gerador.js` gera, com semente fixa **20261201** (mulberry32):

- 20 categorias, 100 produtos, 200 fornecedores, 50 unidades compradoras, 500 contratos (≈45% com reajuste **autorizado** em meados do ano);
- `n` pedidos com recebimentos, faturas e pagamentos; valores em **centavos inteiros** (ticket médio ≈ R$ 4,6 mil com 10 mil pedidos).

Erros inseridos por 10 mil pedidos (mutuamente exclusivos, escalados proporcionalmente para outros tamanhos):

| Tipo | Qtd. | Origem do parâmetro |
|---|---:|---|
| Preço divergente | 250 | proposta do grupo (seção 6) |
| Desconto não aplicado | 200 | proposta do grupo |
| Frete indevido | 150 | proposta do grupo |
| Fatura duplicada | 100 | proposta do grupo |
| Reajuste irregular | 100 | proposta do grupo |
| Quantidade divergente | 100 | acrescentado para cobrir o enunciado ampliado |
| Pagamento duplicado | 50 | acrescentado para cobrir o enunciado ampliado |

E **exceções legítimas que não devem ser sinalizadas**: 400 entregas parciais (duas faturas corretas), 200 eventos reprocessados (mesmo id de fatura), 100 fretes extras com autorização registrada e 100 diferenças de 1 centavo por arredondamento.

> Esses números são **parâmetros de projeto**, não estatísticas de mercado. Os benchmarks citados na proposta (WorldCC/Deloitte — *Contract Value Leakage*; Ardent Partners 2024 — exceções no processamento de faturas; APQC — pagamentos duplicados) **não foram usados como parâmetros**, porque não foram verificados nas fontes originais nesta versão, e porque frequência de exceções não é percentual de perda financeira. Antes de citá-los em apresentação, confira os relatórios originais.

## 4. Arquitetura em seis camadas

```
src/
├── dados/          1. Geração (gerador.js), importação BPI (bpi-importador.js)
├── indice/         2. Indexação e busca (contratos.js: Map, busca sequencial, busca binária recursiva)
├── auditoria/      3. Motor financeiro (auditoria.js) e regras da base real (auditoria-bpi.js)
├── ocorrencias/    4. Gestão de ocorrências com fila FIFO e máquina de estados
├── historico/      5. Registro encadeado por SHA-256 sobre lista ligada
├── estruturas/        fila.js e lista-ligada.js — feitas do zero, sem classes
├── relatorio/         métricas (precisão, recall, F1) contra o gabarito
├── auth/              login, cadastro e sessões (scrypt + cookie HttpOnly)
├── util/              PRNG com semente, JSON canônico (recursivo), dinheiro em centavos
└── sistema.js         integra as camadas
server.js           6. Servidor HTTP (módulo http do Node) + API
public/             6. Interface: HTML, CSS e JavaScript puros
tests/              testes com console.assert
scripts/            benchmark, importação, geração, relatório no terminal
```

Fluxo: gerar/importar → indexar (Map) → localizar a versão contratual vigente → calcular o esperado e comparar → classificar e enfileirar → registrar no histórico → consolidar indicadores.

### 4.1 Histórico verificável (inspirado em blockchain)

Cada evento (negociação aprovada, pedido, recebimento, fatura, pagamento e cada decisão do analista) vira um registro `{ indice, tipo, pedidoId, data, conteudo, hashAnterior, hash }` numa **lista ligada**. O `hash` é o SHA-256 (módulo `crypto`) do JSON canônico do registro, que inclui o `hashAnterior`.

A página Histórico Verificável demonstra três tipos de alteração retroativa, todos detectados:

1. **Alterar o conteúdo** → o hash recalculado não confere;
2. **Alterar e recalcular o hash do registro** → o sucessor deixa de apontar para ele (vínculo quebrado);
3. **Reescrever toda a cadeia seguinte** → todos os vínculos ficam coerentes; só a **âncora** (hash final guardado à parte) denuncia.

**Limitações (importante):** isto é um registro encadeado por hashes, **não uma blockchain descentralizada nem inviolável**. Quem controla todo o armazenamento — inclusive a âncora — pode reescrever tudo sem ser detectado. Uma versão empresarial exigiria assinaturas digitais, controle de acesso, ancoragem externa e/ou validação por participantes independentes. Hashes também não provam que a informação original era verdadeira.

## 5. Estruturas de dados usadas

| Estrutura | Onde | Por quê |
|---|---|---|
| **Array** | coleções de pedidos, faturas, eventos, ocorrências; `map`/`filter`/`reduce` nos relatórios | percorrer, filtrar e agregar |
| **Objeto** | pedido, contrato, versão, fatura, ocorrência, registro do histórico | representar entidades com atributos nomeados |
| **Map** | índices de contratos, fornecedores, produtos e pedidos por id; recebimentos por id; nós do histórico por pedido; sessões e usuários | busca por chave em O(1) médio |
| **Set** | ids de faturas já vistas (descarta reprocessamento), faturas já pagas (detecta pagamento em dobro), comparação com o gabarito | controle de unicidade |
| **Fila (do zero)** | `src/estruturas/fila.js` — ocorrências pendentes de análise | FIFO com ponteiros de início e fim: O(1) |
| **Lista ligada (do zero)** | `src/estruturas/lista-ligada.js` — base do histórico verificável | encadeamento natural entre registros |

A fila e a lista ligada são implementadas **com funções e objetos, sem `class`** (requisito 2 do enunciado). `class` não é usada em nenhuma estrutura obrigatória.

### 5.1 Recursão

- `buscarVersaoVigente` (`src/indice/contratos.js`): **busca binária recursiva** da versão contratual vigente na data do pedido. Caso-base: intervalo vazio.
- `verificarNosRecursivo` (`src/historico/historico.js`): verificação **recursiva** da cadeia curta de eventos de um pedido. Caso-base: fim da lista. Para a cadeia inteira (dezenas de milhares de registros) usamos a versão **iterativa**, para não estourar a pilha de chamadas.
- `jsonCanonico` (`src/util/json-canonico.js`): serialização determinística recursiva (objetos e arrays aninhados).

## 6. Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Buscar contratos com `Array.find` | O(m) por consulta → O(n·m) na auditoria; o benchmark mostra a diferença para o Map |
| Fila com `Array.push` + `Array.shift` | `shift` reindexa o array: O(n) por remoção; medimos a diferença |
| Ordenar ocorrências por valor e usar como fila | mudaria a semântica FIFO; a priorização por impacto é uma **visão** separada |
| Histórico em array simples | não demonstra encadeamento; usamos lista ligada + hash do anterior |
| Detectar duplicidade comparando todos os pares de faturas | O(f²); com Set/Map por entrega fica O(f) |
| Banco de dados / Express / bibliotecas de gráficos | substituiriam justamente o conteúdo que o projeto precisa demonstrar |

## 7. Complexidade (Big O)

| Operação | Custo |
|---|---|
| Busca sequencial de contrato em array de m contratos | O(m) |
| Busca por chave em Map / Set | O(1) médio |
| Construção dos índices (Map) | O(m) tempo e memória |
| Versão vigente (busca binária recursiva, v versões) | O(log v) tempo, O(log v) pilha |
| Auditoria de n pedidos com índices | O(n + m) (número limitado de faturas por pedido) |
| Auditoria sem índice (busca sequencial) | O(n · m) |
| Enfileirar / desenfileirar (fila ligada) | O(1) |
| `Array.shift` | O(n) |
| Registrar evento no histórico | O(1) + custo do SHA-256 do registro |
| Verificar a cadeia de k registros | O(k) |
| Verificar um pedido (recursivo, e eventos) | O(e) tempo e pilha |
| Ordenar r ocorrências por impacto | O(r log r) |

### 7.1 Resultados medidos

Executado com `npm run benchmark` (mediana de 5 repetições) em Node v22.22.1, Intel(R) Core(TM) 5 210H, 14.6 GB de RAM. Valores obtidos nesta máquina; variam de um computador para outro.

| Pedidos | Geração | Índices | Auditoria | Histórico | Verificação | Heap | Busca Array | Busca Map | Fila própria | Array.shift | VP / FP / FN | Adulteração detectada |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|
| 100 | 5,8 ms | 0,40 ms | 0,8 ms | 8,9 ms | 22,0 ms | 0,7 MB | 0,29 ms | 0,02 ms | 0,42 ms | 0,34 ms | 11 / 0 / 0 | sim (3/3) |
| 1.000 | 11,4 ms | 0,50 ms | 3,4 ms | 88,0 ms | 43,5 ms | 3,3 MB | 1,81 ms | 0,10 ms | 0,58 ms | 1,75 ms | 95 / 0 / 0 | sim (3/3) |
| 5.000 | 34,6 ms | 1,09 ms | 8,2 ms | 195,2 ms | 172,3 ms | 15,4 MB | 8,05 ms | 0,49 ms | 3,44 ms | 290,17 ms | 475 / 0 / 0 | sim (3/3) |
| 10.000 | 67,9 ms | 2,16 ms | 19,7 ms | 449,7 ms | 336,2 ms | 30,6 MB | 15,43 ms | 0,95 ms | 6,55 ms | 1.113,30 ms | 950 / 0 / 0 | sim (3/3) |

- **Busca:** uma consulta de contrato por pedido. O Map foi ~16× mais rápido que a busca sequencial com 10 mil consultas.
- **Fila:** enfileirar e retirar 10 × n itens. Com 100 mil itens, `Array.shift` levou ~1.113 ms contra ~6,5 ms da fila ligada.
- **Validação (10 mil pedidos):** 950 de 950 divergências inseridas encontradas, 0 falsos positivos (precisão, recall e F1 = 1,0); erro monetário absoluto de R$ 2,81 sobre R$ 881.720,14 de divergência inserida (arredondamento por unidade em quantidade divergente).
- **Adulteração:** os três modos (alterar conteúdo, recalcular o registro, reescrever a cadeia) foram detectados em todos os tamanhos.


## 8. Testes

`npm test` executa `tests/*.test.js`. Os testes usam **`console.assert` e não imprimem nada quando passam**; o executor só conta falhas para definir o código de saída.

- `fila.test.js` — fila vazia, inserção, remoção, ordem FIFO, tamanho, `espiar`, reutilização após esvaziar, remoção no início/meio/fim, 100 mil itens;
- `lista-historico.test.js` — lista ligada, JSON canônico, hashes determinísticos, cadeia válida aprovada e os três tipos de adulteração detectados, verificação recursiva por pedido;
- `auditoria.test.js` — o exemplo da proposta (R$ 12.500,00 = R$ 5.000 de preço + R$ 5.000 de desconto + R$ 2.500 de frete, sem dupla contagem), reprocessamento ignorado, duplicidades, busca binária recursiva, reprodutibilidade do gerador, transições de estado e regras da base real.

Teste de regressão: o benchmark revelou que a simulação de adulteração não alterava campos numéricos pequenos (ex.: versão 1 × 0,9 arredonda para 1). O defeito foi corrigido e coberto em `lista-historico.test.js`.

## 9. Segurança e login

- Senhas com **scrypt** + sal aleatório (módulo `crypto`), comparação em tempo constante;
- Sessão por token aleatório em **cookie HttpOnly, SameSite=Strict**, expiração de 8 h;
- Bloqueio de 60 s após 5 tentativas erradas; `POST` só aceita `application/json` e mesma origem;
- Arquivos estáticos protegidos contra *path traversal*; todo texto exibido na interface é escapado.

Usuários e decisões de análise ficam em `data/estado/` (fora do Git). Apague a pasta para recomeçar do zero.

## 10. Limitações

- Na base sintética as regras do auditor conhecem os tipos de erro simulados; precisão e recall altos **não** indicam o desempenho esperado em operações reais.
- Na base real não há contrato nem preço negociado: as ocorrências são padrões que merecem análise, não erros.
- Valores do BPI são anonimizados; valores sintéticos são hipóteses de simulação.
- Ações comerciais (contestação, recuperação) são simuladas; não há integração com ERP nem movimentação financeira.
- O histórico não é distribuído; ver 4.1.

## 11. Registro de uso de IA

> Seção exigida pelo enunciado (p. 3). **A preencher pelo grupo** antes da entrega: onde ferramentas de IA foram usadas, o que foi aceito, o que foi rejeitado e por quê. Se o grupo não usou, declarar.

| Onde foi usada | O que foi aceito | O que foi rejeitado e por quê |
|---|---|---|
| | | |

## 12. Entrega no GitHub

O enunciado avalia os commits de **cada integrante**. Sugestão de divisão (um responsável por arquivo, commits pequenos):
`estruturas/fila.js` · `estruturas/lista-ligada.js` + `historico/` · `dados/gerador.js` · `dados/bpi-importador.js` · `auditoria/` · `ocorrencias/` · `server.js` + `auth/` · `public/` · `tests/` · `README.md`.
