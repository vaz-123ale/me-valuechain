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

**Documentação visual:** em http://localhost:3000/docs/ (também acessível pelo ícone “Documentação” na tela de login e no menu do avatar), ou online no GitHub Pages.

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

#### Diagnóstico exploratório (base completa, `npm run importar-bpi`)

| Indicador | Valor |
|---|---:|
| Casos (itens de pedido) | **251.734** |
| Eventos | **1.595.923** |
| Fornecedores / empresas compradoras | 1.975 / 4 |
| Tempo de importação em streaming (728 MB) | 12,2 s |
| Amostra reproduzível (semente 2019) | 10.000 casos · 63.350 eventos |

Categorias de item: *3-way match, invoice before GR* (221.010), *3-way match, invoice after GR* (15.182), *Consignment* (14.498) e *2-way match* (1.044). Atividades mais frequentes: `Record Goods Receipt` (314.097), `Create Purchase Order Item` (251.734), `Record Invoice Receipt` (228.760), `Vendor creates invoice` (219.919) e `Clear Invoice` (194.393).

**Inconsistências observáveis na base completa** (um caso pode ter mais de uma):

| Regra | Casos | % dos casos |
|---|---:|---:|
| Alteração posterior de quantidade (`Change Quantity`) | 17.590 | 7,0% |
| Alteração posterior de preço (`Change Price`) | 11.224 | 4,5% |
| Fatura cancelada/estornada | 6.471 | 2,6% |
| Compensação múltipla (mais `Clear Invoice` do que faturas líquidas) | 5.971 | 2,4% |
| Faturado acima do recebido (3-way match) | 1.532 | 0,6% |
| Data de evento fora do período do log (ex.: 1948, 2020) | 82 | 0,03% |
| Fatura antes do recebimento em item *invoice after GR* | 0 | 0% |

Ao todo, **33.289 casos (13,2%)** têm ao menos uma inconsistência observável; na amostra de 10 mil, são 1.411 casos e 1.830 ocorrências.

Leitura dos resultados:
- **A regra “fatura antes do recebimento” deu zero de verdade.** Nos 15.182 itens que exigem recebimento antes da fatura, o recebimento sempre veio antes: o controle do ERP funcionou para essa categoria. Conferimos o resultado também na amostra (420 itens com fatura, nenhum caso).
- Alterações de preço e quantidade **não são erros por si só**: indicam renegociação ou correção depois do pedido, que merece conferência contra a condição comercial vigente.
- Os valores (`Cumulative net worth`) são **anonimizados**: a soma dos itens da amostra (≈ 40,7 milhões em EUR anonimizados) não representa valores reais da empresa.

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

### 2.1 Fluxo de trabalho do analista

1. Em **Investigações**, clique em **⚡ Começar análise da fila**: abre o primeiro caso, na ordem de chegada.
2. Escolha o **motivo** (teclas **1–4** confirmam o erro; **5–9** descartam) e aperte **Enter**. O próximo caso abre sozinho.
3. **→** pula o caso (volta ao fim da fila); **Esc** encerra.
4. Para casos parecidos, marque várias linhas e use a **decisão em lote**, também com motivo.
5. Toda decisão exige um **motivo padronizado**, registrado no histórico verificável e na blockchain, e aparece em **Relatórios → Por que os casos foram decididos**.
6. A tabela mostra **quando** cada caso foi detectado e **quem** é o responsável; **Só as minhas** filtra os seus.

### 2.2 Navegação

- **Busca global:** **Ctrl+K** (ou **/**) abre uma busca por pedido, fornecedor, tipo de problema, ocorrência, número de bloco ou trecho de hash, além de atalhos para todas as páginas. Navegação por **↑ ↓** e **Enter**.
- **Abas** mantêm o menu idêntico à referência: *Investigações → Fila de análise | Recuperação*, *Pedidos → Pedidos | Fornecedores*, *Histórico → Corrente de hashes | Blockchain*.
- **A base em uso** (sintética ou real) aparece no topo de todas as páginas e pode ser trocada com um clique.
- **Filtros e base ficam no endereço da página:** dá para recarregar ou mandar o link de uma busca filtrada.
- **Início com números reais** nos cards: casos na fila, blocos da blockchain e valor a recuperar.

### 2.3 Fornecedores

Em **Pedidos → aba Fornecedores**, um ranking mostra quem concentra mais valor cobrado diferente do combinado, a % de pedidos com problema, o tipo de problema mais comum e quantos erros foram confirmados. Na base sintética, os 10 primeiros concentram ~32% do valor em jogo; na amostra real, ~51%. Clicando numa linha abre a **ficha do fornecedor**, com tipos de problema, ocorrências por valor e os pedidos com maior diferença: base para renegociar contratos ou contestar cobranças. A agregação usa **Map** como acumulador, em O(n + r).

### 2.4 Contestação ao fornecedor

Para um caso **confirmado**, o botão **📄 Gerar contestação ao fornecedor** (na gaveta do caso e na aba Recuperação) abre um documento pronto para **imprimir ou salvar em PDF**. Ele traz comprador e fornecedor, combinado × cobrado, valor a ressarcir, evidência, motivo e data da confirmação, prazo para resposta e a **prova de integridade**: histórico íntegro, rede blockchain em consenso, bloco, prova de Merkle e assinatura. Casos ainda não confirmados saem com a marca d'água **RASCUNHO · NÃO CONFIRMADA**. O documento é didático e não constitui cobrança real.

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

### 4.2 Blockchain permissionada (aba “Blockchain” do Histórico Verificável)

Evolução da corrente de hashes para uma **blockchain permissionada**, com os elementos de uma blockchain real (`src/blockchain/`):

| Elemento | Como funciona |
|---|---|
| **Participantes** | 4 nós com interesses diferentes: Empresa compradora, Rede de fornecedores, Auditoria independente e Mercado Eletrônico. Cada um tem um par de chaves **Ed25519** (módulo `crypto`). |
| **Transações assinadas** | Cada pedido vira uma transação assinada, que guarda a **raiz de Merkle dos hashes dos seus eventos** no histórico (ancoragem). Cada decisão do analista vira uma transação assinada pela Auditoria. |
| **Mempool** | Transações aguardam numa **fila FIFO** (a fila feita do zero). |
| **Blocos** | Até 100 transações, com **árvore de Merkle** (recursiva), hash do bloco anterior e **assinatura do validador**. |
| **Consenso (Proof of Authority)** | O validador da vez (rodízio) propõe; **cada nó valida** encadeamento, assinatura, raiz de Merkle e transações e **vota**. O bloco entra com **3 de 4 votos**, tolerando 1 nó defeituoso. |
| **Livro-razão por nó** | Cada nó guarda **sua própria cópia** numa **lista duplamente ligada** (extra do enunciado): o explorador navega para trás e para frente. |
| **Detecção e recuperação** | Um nó adulterado é isolado pela maioria. Mesmo refazendo hashes e Merkle, o atacante não consegue **reassinar** sem a chave privada do validador. “Ressincronizar” copia o livro-razão da maioria. |
| **Prova de inclusão** | Para qualquer pedido, a prova de Merkle mostra em ~log₂(n) hashes que a transação está no bloco. |
| **Fraudes simuladas** | Bloco proposto fora da vez, assinado com a chave errada ou com transação alterada depois de assinada: os nós recusam. |

**Demonstração guiada:** o botão **“Iniciar demonstração guiada”** na aba Blockchain conduz, em 15 passos, verificação da rede → adulteração de uma cópia (com hashes refeitos) → detecção → ressincronização → tentativa de bloco fraudulento → prova de Merkle → explorador. Os passos marcados executam a ação de verdade no sistema; ao final (ou se a demonstração for interrompida), qualquer nó divergente é ressincronizado automaticamente.

**O que é simulado:** os quatro nós rodam no mesmo servidor e se comunicam por chamada de função. Numa implantação real, cada participante rodaria seu nó em infraestrutura própria e trocaria blocos pela rede (HTTP/gRPC). Na carga inicial, as transações importadas são assinadas e a raiz de Merkle e a assinatura de cada bloco são conferidas; a conferência individual de todas as assinaturas é feita na **auditoria completa** de um nó (botão na interface), por custo de tempo.

## 5. Estruturas de dados usadas

| Estrutura | Onde | Por quê |
|---|---|---|
| **Array** | coleções de pedidos, faturas, eventos, ocorrências; `map`/`filter`/`reduce` nos relatórios | percorrer, filtrar e agregar |
| **Objeto** | pedido, contrato, versão, fatura, ocorrência, registro do histórico | representar entidades com atributos nomeados |
| **Map** | índices de contratos, fornecedores, produtos e pedidos por id; recebimentos por id; nós do histórico por pedido; sessões e usuários | busca por chave em O(1) médio |
| **Set** | ids de faturas já vistas (descarta reprocessamento), faturas já pagas (detecta pagamento em dobro), comparação com o gabarito | controle de unicidade |
| **Fila (do zero)** | `src/estruturas/fila.js` — ocorrências pendentes de análise | FIFO com ponteiros de início e fim: O(1) |
| **Lista ligada (do zero)** | `src/estruturas/lista-ligada.js` — base do histórico verificável | encadeamento natural entre registros |
| **Árvore binária de busca (do zero, extra)** | `src/estruturas/arvore-binaria.js` — índice das ocorrências por valor | filtro por faixa de valor e “maiores pendentes” sem percorrer tudo |
| **Lista duplamente ligada (do zero, extra)** | `src/estruturas/lista-duplamente-ligada.js` — livro-razão de cada nó da blockchain | navegar entre blocos nos dois sentidos; remover do fim em O(1) |

A fila, a lista ligada, a lista duplamente ligada e a árvore binária são implementadas **com funções e objetos, sem `class`** (requisito 2 do enunciado). `class` não é usada em nenhuma estrutura obrigatória.

### 5.1 Extra: a fila reescrita com `class`

`src/estruturas/fila-classe.js` reimplementa a fila com `class` e campos privados (`#inicio`, `#fim`, `#tamanho`), com a mesma interface da versão obrigatória. A **mesma bateria de testes** roda contra as duas (`tests/fila.test.js`); quebrando a classe de propósito, 8 asserções falham, o que mostra que os testes de fato a exercitam.

| | Funções e objetos (obrigatória) | `class` (extra) |
|---|---|---|
| Estado | escondido no escopo da função (closure) | campos privados `#` |
| Métodos | cada fila cria suas próprias funções | compartilhados no protótipo |
| Leitura | familiar para quem vem das aulas de funções | familiar para quem vem de orientação a objetos |
| Desempenho (100 mil itens) | 4,9 ms | 8,9 ms (~1,8× mais lenta nesta medição; ambas O(1)) |

Os campos privados (`#`) têm um custo de acesso um pouco maior no motor V8; ainda assim, as duas versões ficam muito à frente de `Array.shift`. O sistema usa a versão com funções, exigida pelo enunciado; a versão com `class` existe para comparação.

### 5.2 Recursão

- `buscarVersaoVigente` (`src/indice/contratos.js`): **busca binária recursiva** da versão contratual vigente na data do pedido. Caso-base: intervalo vazio.
- `verificarNosRecursivo` (`src/historico/historico.js`): verificação **recursiva** da cadeia curta de eventos de um pedido. Caso-base: fim da lista. Para a cadeia inteira (dezenas de milhares de registros) usamos a versão **iterativa**, para não estourar a pilha de chamadas.
- `jsonCanonico` (`src/util/json-canonico.js`): serialização determinística recursiva (objetos e arrays aninhados).
- `inserirEm`, `faixaEm`, `emOrdemEm` e `decrescenteEm` (`src/estruturas/arvore-binaria.js`): inserção, busca por faixa com poda e percursos da árvore binária.
- `calcularRaiz` e `gerarProva` (`src/blockchain/merkle.js`): árvore de Merkle e prova de inclusão. Caso-base: um único hash.

## 6. Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| Buscar contratos com `Array.find` | O(m) por consulta → O(n·m) na auditoria; o benchmark mostra a diferença para o Map |
| Filtrar faixa de valor com `filter` | O(r) a cada consulta; a árvore binária responde em O(log r + k) em média |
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
| Inserir na árvore binária (r ocorrências) | O(log r) em média; O(r) no pior caso (chaves já ordenadas) |
| Busca por faixa na árvore (k resultados) | O(log r + k) em média, contra O(r) do `filter` |
| Raiz de Merkle de t transações | O(t) hashes; recursão com profundidade O(log t) |
| Prova de inclusão de Merkle | O(log t) hashes |
| Fechar bloco (validação por v nós) | O(v · t) hashes + v verificações de assinatura |
| Verificar a rede (v nós, b blocos) | O(v · b · t) hashes; auditoria completa adiciona t·b verificações Ed25519 por nó |

### 7.1 Resultados medidos

Executado com `npm run benchmark` (mediana de 5 repetições) em Node v22.22.1, Intel(R) Core(TM) 5 210H, 14.6 GB de RAM, em 01/12/2026, 19:09:33. Valores desta máquina; variam de um computador para outro.

| Pedidos | Geração | Auditoria | Histórico | Verificação | Blockchain | Heap | Busca Array | Busca Map | Fila própria | Array.shift | VP / FP / FN | Corrente detecta | Rede detecta |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|:---:|
| 100 | 3,4 ms | 1,2 ms | 6,0 ms | 5,6 ms | 17 ms (2 blocos) | 1,1 MB | 0,17 ms | 0,02 ms | 0,17 ms | 0,27 ms | 11 / 0 / 0 | sim (3/3) | sim |
| 1.000 | 9,2 ms | 7,9 ms | 45,7 ms | 34,6 ms | 118 ms (11 blocos) | 5,2 MB | 1,60 ms | 0,09 ms | 0,49 ms | 1,70 ms | 95 / 0 / 0 | sim (3/3) | sim |
| 5.000 | 32,0 ms | 31,0 ms | 181,1 ms | 156,3 ms | 508 ms (51 blocos) | 26,2 MB | 8,13 ms | 0,44 ms | 2,43 ms | 263,07 ms | 475 / 0 / 0 | sim (3/3) | sim |
| 10.000 | 67,8 ms | 59,4 ms | 366,0 ms | 306,0 ms | 1.005 ms (101 blocos) | 52,0 MB | 15,10 ms | 0,83 ms | 4,93 ms | 1.024,98 ms | 950 / 0 / 0 | sim (3/3) | sim |

- **Busca:** uma consulta de contrato por pedido. Com 10.000 consultas, o Map foi ~18× mais rápido que a busca sequencial.
- **Fila:** enfileirar e retirar 100.000 itens: `Array.shift` levou 1.025 ms contra 4,9 ms da fila ligada.
- **Fila com `class` × fila com funções:** 8,91 ms × 4,93 ms para 100.000 itens: a versão com `class` foi ~1,8× mais lenta nesta medição (campos privados), ambas O(1).
- **Árvore binária × filtro em array (faixa de valor):** 0,017 ms × 0,161 ms por consulta de faixa sobre 10.000 valores (altura da árvore: 33; o mínimo possível seria 14).
- **Validação (10.000 pedidos):** 950 de 950 divergências inseridas encontradas, 0 falsos positivos; erro monetário absoluto de R$ 2,81 sobre R$ 881.720,14 (arredondamento por unidade em quantidade divergente).
- **Corrente de hashes:** os três modos de adulteração foram detectados em todos os tamanhos.
- **Blockchain:** em todos os tamanhos, a cópia adulterada de um nó (com hashes e Merkle refeitos) foi isolada pela maioria, a ressincronização restaurou a rede e o bloco com assinatura falsa foi recusado.

## 8. Testes

`npm test` executa `tests/*.test.js`. Os testes usam **`console.assert` e não imprimem nada quando passam**; o executor só conta falhas para definir o código de saída.

- `fila.test.js` — fila vazia, inserção, remoção, ordem FIFO, tamanho, `espiar`, reutilização após esvaziar, remoção no início/meio/fim, 100 mil itens;
- `lista-historico.test.js` — lista ligada, JSON canônico, hashes determinísticos, cadeia válida aprovada e os três tipos de adulteração detectados, verificação recursiva por pedido;
- `arvore-binaria.test.js` — árvore vazia, repetições, percurso crescente e decrescente com parada, faixas (bordas, abertas, valor único), árvore degenerada e conferência contra `filter`;
- `blockchain.test.js` — lista duplamente ligada (dois sentidos, remoção), Merkle (caso-base, provas para cada folha, folha intrusa), assinaturas Ed25519, consenso (rodízio, 4 votos), prova de inclusão, nó adulterado isolado e ressincronizado, hashes refeitos sem chave privada detectados e os 3 blocos maliciosos recusados;
- `auditoria.test.js` — o exemplo da proposta (R$ 12.500,00 = R$ 5.000 de preço + R$ 5.000 de desconto + R$ 2.500 de frete, sem dupla contagem), reprocessamento ignorado, duplicidades, busca binária recursiva, reprodutibilidade do gerador, transições de estado e regras da base real.

Teste de regressão: o benchmark revelou que a simulação de adulteração não alterava campos numéricos pequenos (ex.: versão 1 × 0,9 arredonda para 1). O defeito foi corrigido e coberto em `lista-historico.test.js`.

## 8.1 Acessibilidade e celular

- Textos secundários com contraste **≥ 4,5:1** sobre todos os fundos (WCAG AA). Antes, notas e rodapés chegavam a 3,6:1.
- No celular, a fila de trabalho aparece logo depois do título, e **as tabelas viram cartões empilhados**, com o nome de cada campo, sem colunas cortadas.
- Os valores dos gráficos aparecem ao passar o mouse, **ao tocar** ou ao navegar com **Tab**; as barras têm rótulo acessível para leitores de tela.
- Linhas de tabela, motivos e resultados da busca têm foco visível no teclado.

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
- A blockchain é permissionada e simulada em um único processo (ver 4.2); a corrente de hashes simples não é distribuída (ver 4.1).

## 11. Registro de uso de IA

> Seção exigida pelo enunciado (p. 3). **A preencher pelo grupo** antes da entrega: onde ferramentas de IA foram usadas, o que foi aceito, o que foi rejeitado e por quê. Se o grupo não usou, declarar.

| Onde foi usada | O que foi aceito | O que foi rejeitado e por quê |
|---|---|---|
| | | |

## 12. Entrega no GitHub

O enunciado avalia os commits de **cada integrante**. Sugestão de divisão (um responsável por arquivo, commits pequenos):
`estruturas/fila.js` · `estruturas/lista-ligada.js` + `historico/` · `dados/gerador.js` · `dados/bpi-importador.js` · `auditoria/` · `ocorrencias/` · `server.js` + `auth/` · `public/` · `tests/` · `README.md`.
