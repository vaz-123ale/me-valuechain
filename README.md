<p align="center">
  <img src="public/assets/robo.png" alt="Robô assistente do ME ValueChain" width="200">
</p>

<h1 align="center">
  <img src="public/assets/logo-me.png" alt="" height="34">&nbsp; ME ValueChain
</h1>

<p align="center">
  <b>Cada compra conferida. Nenhum valor contratado passa despercebido.</b><br>
  Auditoria, recuperação de valor e rastreabilidade de compras corporativas B2B
</p>

<p align="center">
  <img alt="Node.js 18+" src="https://img.shields.io/badge/Node.js-18%2B-8b5cf6?style=flat-square">
  <img alt="JavaScript puro" src="https://img.shields.io/badge/JavaScript-puro-a36eea?style=flat-square">
  <img alt="Zero dependências" src="https://img.shields.io/badge/depend%C3%AAncias-zero-4cc38a?style=flat-square">
  <img alt="Testes com console.assert" src="https://img.shields.io/badge/testes-console.assert-2a9d8f?style=flat-square">
  <img alt="Licença MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-6b6878?style=flat-square">
</p>

<p align="center">
  <a href="https://me-valuechain.vercel.app"><b>🚀 Abrir a plataforma</b></a> ·
  <a href="https://vaz-123ale.github.io/me-valuechain/"><b>📄 Documentação visual</b></a> ·
  <a href="docs/video/ME-ValueChain-apresentacao.mp4"><b>🎬 Vídeo de apresentação</b></a> ·
  <a href="#testar-online"><b>🌐 Testar online</b></a> ·
  <a href="#como-rodar"><b>▶️ Como rodar</b></a> ·
  <a href="https://vaz-123ale.github.io/me-valuechain/#checklist"><b>✅ Checklist da tarefa</b></a> ·
  <a href="#blockchain"><b>⛓️ Blockchain</b></a>
</p>

<p align="center">
  <img src="docs/img/inicio.jpg" alt="Tela inicial do ME ValueChain" width="860">
</p>

<p align="center"><sub>Projeto integrador · Atividade Principal 2 · Fundamentos de JavaScript · Ada Tech — proposta acadêmica contextualizada no ecossistema do Mercado Eletrônico, não é produto oficial da empresa.</sub></p>

---

## 🎬 Vídeo de apresentação

Apresentação de ~2 minutos, narrada pelo robô do ME ValueChain: um pedido cobrado a mais é encontrado, confirmado por uma pessoa e o valor volta para o caixa; depois, a adulteração da blockchain é detectada e corrigida.

**[▶️ Assistir ao vídeo](docs/video/ME-ValueChain-apresentacao.mp4)** · [legendas (.srt)](docs/video/ME-ValueChain-apresentacao.srt)

## 💸 Problemática

Empresas negociam **preço, desconto e frete** com fornecedores, mas os documentos fiscais recebidos nem sempre respeitam o que foi negociado. Cada diferença é pequena; somadas em milhares de notas por mês, podem gerar perdas financeiras. Esse fenômeno é conhecido como ***Contract Value Leakage***, e conferir tudo à mão é inviável.

| Exemplo fictício | Negociado | Faturado |
|---|---:|---:|
| 1.000 un. · preço | R$ 100,00 | **R$ 105,00** |
| Desconto | 5% | **0%** |
| Frete | grátis | **R$ 2.500,00** |
| **Total** | **R$ 95.000,00** | **R$ 107.500,00** |

**Cobrado a mais: R$ 12.500,00.** O ME ValueChain encontra esse tipo de diferença automaticamente, pede a decisão de uma pessoa e acompanha o dinheiro até ele voltar. Uma divergência não é considerada fraude automaticamente: ela nasce como **suspeita** e só vira **erro confirmado** depois da análise humana.

## ✨ O que tem na plataforma

<table>
  <tr>
    <td width="50%"><img src="docs/img/analise.jpg" alt="Análise contínua"><br><b>Análise contínua</b><br><sub>Motivo nas teclas 1–9, Enter aplica e o próximo caso já abre.</sub></td>
    <td width="50%"><img src="docs/img/fornecedores.jpg" alt="Fornecedores"><br><b>Ranking de fornecedores</b><br><sub>Quem mais cobra diferente do combinado, com a ficha de cada um.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/blockchain.jpg" alt="Blockchain"><br><b>Blockchain com 4 participantes</b><br><sub>Blocos assinados, consenso 3 de 4 e demonstração guiada de fraude.</sub></td>
    <td><img src="docs/img/contestacao.jpg" alt="Contestação"><br><b>Contestação ao fornecedor</b><br><sub>Documento pronto para imprimir, com a prova de integridade.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/img/busca.jpg" alt="Busca global"><br><b>Busca global (Ctrl+K)</b><br><sub>Pedido, fornecedor, caso, bloco ou hash.</sub></td>
    <td><img src="docs/img/celular.jpg" alt="Celular"><br><b>Funciona no celular</b><br><sub>Tabelas viram cartões; contraste acessível (WCAG AA).</sub></td>
  </tr>
</table>

Também tem: **login** com cadastro · **tour guiado** de 22 passos · página explicativa para cada **etapa do fluxo** · **recuperação de valor** (apontado → confirmado → recuperado) · **relatórios** com validação e desempenho · alternância entre base **sintética** e **real**.

<a id="testar-online"></a>

## 🌐 Testar sem instalar nada

<p>
  <a href="https://me-valuechain.vercel.app"><img alt="Abrir a plataforma na Vercel" src="https://img.shields.io/badge/abrir%20a%20plataforma-me--valuechain.vercel.app-8b5cf6?style=for-the-badge&logo=vercel&logoColor=white"></a>
</p>

**👉 [me-valuechain.vercel.app](https://me-valuechain.vercel.app)**: abra o link e clique em **Preencher automaticamente** para entrar com a conta de demonstração (`auditor@valuechain.local` · `ValueChain@2026`). Não precisa instalar nada nem ter conta.

Como funciona a versão online:

- **Tudo da plataforma está lá:** as duas bases (sintética e real BPI 2019), análise das ocorrências, histórico verificável, blockchain com demonstração guiada, relatórios e a [documentação](https://me-valuechain.vercel.app/docs/).
- **É uma demonstração:** a Vercel roda o servidor como função *serverless* (`api/index.js` + `vercel.json`). As decisões de análise ficam guardadas enquanto a instância está ativa; depois de um tempo sem acesso, tudo volta ao estado inicial. O primeiro acesso depois disso leva alguns segundos a mais.
- **Desligado online:** criar conta e rodar o benchmark (leva minutos). Os dois funcionam ao rodar localmente.
- **Atualização automática:** cada merge na `main` publica uma nova versão; cada Pull Request ganha um link de prévia, comentado pela Vercel no próprio PR.

<details>
<summary><b>Outras opções: GitHub Codespaces ou Render</b></summary>

**GitHub Codespaces** (servidor completo, com a sua conta do GitHub):

<a href="https://codespaces.new/vaz-123ale/me-valuechain?quickstart=1"><img alt="Abrir no GitHub Codespaces" src="https://github.com/codespaces/badge.svg" height="32"></a>

Aguarde cerca de 1 minuto: a plataforma sobe na nuvem e abre sozinha numa aba de pré-visualização. Se a aba não abrir, vá em **Portas → 3000 → 🌐**.

**Render** (o repositório já traz o `render.yaml`):

<a href="https://render.com/deploy?repo=https://github.com/vaz-123ale/me-valuechain"><img alt="Publicar no Render" src="https://render.com/images/deploy-to-render-button.svg"></a>

No plano gratuito, o serviço “dorme” após 15 minutos sem acesso; o primeiro acesso depois disso leva cerca de 1 minuto.
</details>

<a id="como-rodar"></a>

## ▶️ Como rodar

Precisa apenas do **Node.js 18+**. Não há `npm install`.

```bash
git clone https://github.com/vaz-123ale/me-valuechain
cd me-valuechain
npm start          # abre em http://localhost:3000
```

**Login de demonstração:** `auditor@valuechain.local` / `ValueChain@2026`, ou clique em *“clique para preencher”*. Na primeira visita, o tour guiado abre sozinho. A documentação visual também fica em `http://localhost:3000/docs/`.

<details>
<summary><b>Outros comandos</b></summary>

```bash
npm test               # testes com console.assert (silenciosos quando passam)
npm run benchmark      # mede 100, 1.000, 5.000 e 10.000 pedidos
npm run docs           # atualiza os números do README e da documentação a partir do benchmark
npm run relatorio      # relatório no terminal, sem interface
npm run gerar -- 10000 # salva base sintética e gabarito em arquivos separados
npm run importar-bpi   # importa o BPI Challenge 2019 (baixe o .xes em data/raw/)
```
</details>

---

## 📋 Descrição do sistema

O ME ValueChain compara o **combinado** (contrato vigente) com o que aconteceu depois (**recebimento, nota e pagamento**) e aponta:

| Divergência | Quando é apontada |
|---|---|
| Preço divergente · reajuste irregular | preço acima do contrato, ou de uma versão do contrato que ainda não valia na data do pedido |
| Desconto não aplicado · frete indevido | desconto menor ou frete maior que o contratado (considera exceções autorizadas) |
| Quantidade divergente | nota cobrando mais unidades do que o recebido |
| Fatura ou pagamento duplicado | a mesma entrega faturada duas vezes, ou a mesma nota paga duas vezes |
| Nota emitida antes do pedido | fatura com data anterior ao pedido, sem compra que a justifique (mesmo dia é permitido) |
| Alterações posteriores *(base real)* | preço ou quantidade alterados depois do pedido; adulterações no histórico |

**Para quem:** compras, financeiro, controladoria e auditoria de empresas compradoras.

**Como se usa:** em *Investigações*, o analista abre a fila (**⚡ Começar análise da fila**), escolhe o motivo e segue para o próximo caso, ou decide vários de uma vez, em lote. Erros confirmados viram **contestação** ao fornecedor e são acompanhados em *Recuperação*. Toda decisão fica registrada no **histórico verificável** e na **blockchain**.

## 🗂️ Dados

Três origens, sempre separadas e identificadas na interface:

| Origem | O que é |
|---|---|
| **Real** · `data/real/` | Amostra reproduzível de **10.000 casos** do **BPI Challenge 2019** ([4TU.ResearchData](https://data.4tu.nl/articles/dataset/BPI_Challenge_2019/12715853)), processo de compras real de uma multinacional. Valores **anonimizados** pelos organizadores, exibidos com `*` como exposição, nunca como prejuízo. |
| **Sintética** | 10.000 pedidos fictícios gerados com semente fixa `20261201`, com **1.000 erros escondidos de propósito** e exceções legítimas que não podem ser apontadas (entregas parciais, notas reenviadas, fretes autorizados, arredondamentos). |
| **Gabarito** | Lista dos erros inseridos, guardada à parte: o auditor nunca a lê. Serve para medir acertos e alarmes falsos. |

<details>
<summary><b>Diagnóstico exploratório da base real (251.734 casos)</b></summary>

Arquivo `BPI_Challenge_2019.xes` (728 MB, MD5 `4eb909242351193a61e1c15b9c3cc814`), lido em *streaming* em 12,2 s: **251.734 casos**, **1.595.923 eventos**, 1.975 fornecedores e 4 empresas compradoras. Amostra por *reservoir sampling* (semente 2019): 10.000 casos, 63.350 eventos.

| Inconsistência observável | Casos | % |
|---|---:|---:|
| Alteração posterior de quantidade | 17.590 | 7,0% |
| Alteração posterior de preço | 11.224 | 4,5% |
| Fatura cancelada ou estornada | 6.471 | 2,6% |
| Compensação múltipla de fatura | 5.971 | 2,4% |
| Faturado acima do recebido | 1.532 | 0,6% |
| Data fora do período do log | 82 | 0,03% |
| Fatura antes do recebimento (itens que exigem o contrário) | 0 | 0% |

**33.289 casos (13,2%)** têm ao menos uma inconsistência. O zero da última regra é real: o controle do ERP funcionou para essa categoria, conferido também na amostra. Alterações de preço e quantidade não são erros por si só: indicam renegociações que merecem conferência.
</details>

<details>
<summary><b>Parâmetros da base sintética</b></summary>

20 categorias, 100 produtos, 200 fornecedores, 50 unidades compradoras e 500 contratos (≈45% com reajuste autorizado). Erros por 10 mil pedidos: preço 250, desconto 200, frete 150, fatura duplicada 100, reajuste irregular 100 (proposta do grupo), quantidade 100 e pagamento duplicado 50 (escopo ampliado). São **parâmetros de projeto**, não estatísticas de mercado: os benchmarks citados na proposta (WorldCC/Deloitte, Ardent Partners, APQC) não foram usados por não terem sido conferidos nas fontes originais.
</details>

## 🏗️ Arquitetura

Seis camadas, **JavaScript puro e Node.js** (módulos `http` e `crypto`), sem frameworks:

```
src/
├── dados/          1 · geração sintética e importação do BPI 2019
├── indice/         2 · índices em Map e busca binária recursiva
├── auditoria/      3 · regras financeiras (centavos) e regras da base real
├── ocorrencias/    4 · fila de análise, motivos e decisões em lote
├── historico/      5 · histórico verificável (SHA-256)
├── blockchain/     5 · rede permissionada, Merkle e assinaturas
├── estruturas/        fila, listas e árvore, feitas do zero
└── auth/ util/ relatorio/ sistema.js
server.js · public/  6 · API e interface
```

<a id="blockchain"></a>

### ⛓️ Histórico verificável e blockchain

| Camada | O que garante |
|---|---|
| **Corrente de hashes** | Cada evento guarda o SHA-256 do anterior, numa **lista ligada**. Alterar o passado quebra a corrente. Três tipos de adulteração são detectados, inclusive alterações completas, por meio de uma **âncora criptográfica**. |
| **Blockchain permissionada** | **4 participantes** (compradora, fornecedores, auditoria e Mercado Eletrônico), cada um com a **sua cópia** numa **lista duplamente ligada**. Transações e blocos **assinados com Ed25519**, **árvore de Merkle** e **consenso 3 de 4**. A cópia adulterada é isolada e ressincronizada; blocos fraudulentos são recusados. |

O botão **“Iniciar demonstração guiada”** (Histórico → aba Blockchain) mostra, em 15 passos, uma fraude sendo pega e consertada. **Limite:** os 4 nós rodam no mesmo servidor, por fins didáticos. Assinaturas, votos e detecção são reais; numa implantação real, cada participante rodaria o seu nó.

## 🧱 Estruturas de dados usadas

| Estrutura | Onde trabalha | Por quê |
|---|---|---|
| **Array** | pedidos, notas, eventos; `map` / `filter` / `reduce` nos relatórios | percorrer e agregar |
| **Objeto** | pedido, contrato, nota, ocorrência, registro, bloco | representar entidades |
| **Map** | índices por id, agregação por fornecedor, sessões | achar por chave em O(1) |
| **Set** | notas reenviadas, pagamentos em dobro, gabarito | controlar unicidade |
| **Fila** ★ | casos aguardando análise; mempool da blockchain | ordem de chegada em O(1) |
| **Lista ligada** ★ | histórico verificável | encadear registros |
| **Lista duplamente ligada** ★ *extra* | cópia da blockchain em cada nó | navegar entre blocos nos dois sentidos |
| **Árvore binária de busca** ★ *extra* | ocorrências por valor | filtro “de R$ X a R$ Y” sem percorrer tudo |
| **Pilha** ★ | decisões de cada analista (botão “Desfazer”) | desfazer sempre a decisão mais recente (LIFO) em O(1) |

★ feitas do zero, **com funções e objetos, sem `class`**. Como extra, a fila também foi reescrita **com `class`** (`fila-classe.js`), passando nos mesmos testes. Medição: ~2× mais lenta (campos privados), ambas O(1).

**Recursão:** busca binária da versão do contrato · verificação da corrente de cada pedido · JSON canônico para o hash · raiz e prova de Merkle · inserção, busca por faixa e percursos da árvore. Cadeias longas usam a versão iterativa, para não estourar a pilha.

## 🔀 Alternativas consideradas

| Alternativa | Por que não |
|---|---|
| `Array.find` para achar contratos | O(m) por consulta, O(n·m) no total; o Map foi ~50× mais rápido |
| `Array.shift` como fila | reorganiza o array a cada retirada: 2.274 ms contra 16,1 ms com 100 mil itens |
| `filter` para faixa de valor | percorre tudo a cada consulta; a árvore foi ~4× mais rápida |
| Ordenar a fila por valor | perderia a ordem de chegada; “maior impacto” é uma visão separada |
| Comparar todas as notas entre si | O(f²); com Set/Map fica O(f) |
| Banco de dados, Express, React, Chart.js | esconderiam justamente o conteúdo que a disciplina pede |

## ⏱️ Complexidade

| Operação | Custo |
|---|---|
| Busca em array / em Map ou Set | O(m) / O(1) médio |
| Auditoria de n pedidos (com índices / sem) | O(n + m) / O(n · m) |
| Versão vigente (busca binária recursiva) | O(log v) |
| Enfileirar e retirar (fila ligada) / `Array.shift` | O(1) / O(n) |
| Empilhar e desempilhar (pilha ligada) | O(1) |
| Árvore binária: inserir / buscar faixa com k resultados | O(log r) médio / O(log r + k) médio; O(r) no pior caso |
| Verificar o histórico de k registros | O(k) |
| Raiz de Merkle / prova de inclusão (t transações) | O(t) / O(log t) |
| Verificar a rede (v nós, b blocos) | O(v · b · t) hashes |
| Ordenar r ocorrências por impacto | O(r log r) |

<!-- resultados:inicio -->
<details>
<summary><b>📊 Resultados medidos (100 a 10.000 pedidos)</b></summary>

Executado com `npm run benchmark` (mediana de 5 repetições) em Node v22.22.1, Intel(R) Core(TM) 5 210H, 14.6 GB de RAM, em 03/12/2026, 10:01:47. Valores desta máquina; variam de um computador para outro.

| Pedidos | Geração | Auditoria | Histórico | Verificação | Blockchain | Heap | Busca Array | Busca Map | Fila própria | Array.shift | VP / FP / FN | Corrente detecta | Rede detecta |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|:---:|
| 100 | 19,3 ms | 1,9 ms | 19,1 ms | 39,7 ms | 66 ms (2 blocos) | 1,1 MB | 0,30 ms | 0,02 ms | 0,22 ms | 0,36 ms | 12 / 0 / 0 | sim (3/3) | sim |
| 1.000 | 34,7 ms | 29,3 ms | 175,7 ms | 71,0 ms | 256 ms (11 blocos) | 5,4 MB | 2,78 ms | 0,14 ms | 0,87 ms | 2,65 ms | 100 / 0 / 0 | sim (3/3) | sim |
| 5.000 | 168,9 ms | 127,4 ms | 767,5 ms | 693,3 ms | 1.904 ms (51 blocos) | 26,1 MB | 30,66 ms | 0,70 ms | 11,24 ms | 620,58 ms | 500 / 0 / 0 | sim (3/3) | sim |
| 10.000 | 348,9 ms | 396,8 ms | 2.163,9 ms | 1.323,4 ms | 3.109 ms (101 blocos) | 52,0 MB | 72,41 ms | 1,46 ms | 16,11 ms | 2.274,09 ms | 1000 / 0 / 0 | sim (3/3) | sim |

- **Busca:** uma consulta de contrato por pedido. Com 10.000 consultas, o Map foi ~50× mais rápido que a busca sequencial.
- **Fila:** enfileirar e retirar 100.000 itens: `Array.shift` levou 2.274 ms contra 16,1 ms da fila ligada.
- **Fila com `class` × fila com funções:** 32,92 ms × 16,11 ms para 100.000 itens: a versão com `class` foi ~2,0× mais lenta nesta medição (campos privados), ambas O(1).
- **Árvore binária × filtro em array (faixa de valor):** 0,065 ms × 0,276 ms por consulta de faixa sobre 10.000 valores (altura da árvore: 30; o mínimo possível seria 14).
- **Validação (10.000 pedidos):** 1000 de 1000 divergências inseridas encontradas, 0 falsos positivos; erro monetário absoluto de R$ 3,79 sobre R$ 1.202.131,03 (arredondamento por unidade em quantidade divergente).
- **Corrente de hashes:** os três modos de adulteração foram detectados em todos os tamanhos.
- **Blockchain:** em todos os tamanhos, a cópia adulterada de um nó (com hashes e Merkle refeitos) foi isolada pela maioria, a ressincronização restaurou a rede e o bloco com assinatura falsa foi recusado.
</details>
<!-- resultados:fim -->

## ✅ Testes

`npm test` roda `tests/*.test.js` com **`console.assert`**, em silêncio quando tudo passa. Os testes cobrem:
- **estruturas:** fila (versão com funções e com `class`), listas e árvore;
- **histórico:** os três tipos de adulteração;
- **blockchain:** Merkle, assinaturas, consenso, nó adulterado e fraudes;
- **auditoria:** o exemplo de R$ 12.500 sem dupla contagem e as regras da base real;
- **gestão de casos:** motivos obrigatórios e decisão em lote.

## 🎯 Usabilidade, acessibilidade e segurança

- **Uso diário:** análise contínua por teclado, decisão em lote, filtro “Só as minhas”, filtro por período, itens por página, busca **Ctrl+K**, filtros no endereço da página, números reais no Início e exportação dos dados de cada fornecedor (CSV ou ZIP).
- **Acessibilidade:** contraste ≥ 4,5:1 (WCAG AA), foco visível, link “Pular para o conteúdo”, avisos para leitor de tela (mudança de página, decisões, erros), foco preso nas janelas e devolvido ao fechar, abas por setas, dicas dos gráficos por toque e teclado, tabelas em cartões no celular.
- **Configurações** (engrenagem no topo ou menu da conta): tema escuro, claro ou alto contraste; tamanho do texto; reduzir animações; ligar ou desligar atalhos de teclado. As escolhas ficam salvas no navegador.
- **Segurança:** senhas com **scrypt** e sal; sessão em cookie **HttpOnly / SameSite=Strict**; bloqueio após 5 tentativas; proteção contra *path traversal* e CSRF; todo texto escapado. Usuários, chaves e decisões ficam em `data/estado/`, fora do Git.

## ⚠️ Limitações

- Na base sintética, as regras conhecem os tipos de erro simulados: o acerto de 100% **não** representa o desempenho esperado em operações reais.
- Na base real não há contrato: as ocorrências são padrões que merecem análise, não erros.
- Valores do BPI são anonimizados; os sintéticos são hipotéticos. Contestação e recuperação são simuladas.
- A blockchain é permissionada e roda num único servidor.
- Blockchain, apontado na revisão com o Codex: se 2 ou mais nós estiverem adulterados, o bloco é recusado, mas a decisão continua salva. Além disso, uma decisão tomada logo depois de simular a reescrita do histórico passa a se apoiar na cadeia reescrita. Use “Ressincronizar” antes de seguir analisando.
- O “Desfazer” guarda as decisões numa pilha na memória do servidor: se ele reiniciar, a pilha zera (as decisões continuam salvas, só não dá mais para desfazê-las). Decisões em lote não se desfazem, e o caso desfeito sempre volta para “em análise”.

## 🤖 Registro de uso de IA

Onde a IA foi usada, o que foi aceito, o que foi rejeitado e por quê. A revisão completa da solução com o **Codex**, com o texto original da ferramenta e a nossa comparação, está em [docs/revisao-ia-codex.md](docs/revisao-ia-codex.md).

| Onde foi usada | O que foi aceito | O que foi rejeitado e por quê |
|---|---|---|
| Página de Configurações/Acessibilidade | Sugestões para criar opções de tema escuro, claro e alto contraste; ajustar o tamanho do texto em três níveis; permitir reduzir ou desativar animações; habilitar ou desabilitar atalhos de teclado; salvar as preferências no navegador e incluir botões para restaurar o padrão. | Algumas alterações removiam elementos ou comportamentos já existentes na página durante a geração do código. Esses pontos foram identificados durante a revisão e corrigidos manualmente, mantendo o conteúdo, o layout e a navegação anteriores. |
| Revisão de código com o Codex: servidor | Cookie mal codificado derrubava o processo Node. Reproduzimos o problema e corrigimos: agora o cookie inválido é ignorado. | — |
| Revisão de código com o Codex: auditoria | Pedido sem contrato, ou anterior à 1ª versão, aparecia como “conforme”. Agora fica “não auditado”, com o motivo. Na base BPI, vários alertas no mesmo item não somam mais o mesmo valor duas vezes. Os dois casos ganharam testes. | — |
| Revisão de código com o Codex: estruturas | Na lista duplamente ligada, uma posição inválida (`NaN`, fração) devolvia o último bloco. Agora devolve vazio, e há teste. | Balancear a árvore binária: medimos altura 24 para 1.000 ocorrências (o pior caso seria 1.000), porque os valores chegam fora de ordem. O ganho não compensa a complexidade. |
| Revisão de código com o Codex: blockchain | Três pontos foram registrados como limitações: bloco recusado pelo consenso, histórico reescrito na simulação e escolha da réplica pelo hash do topo. | Não corrigimos agora: só aparecem na demonstração de adulteração, e corrigir exigiria refazer o fluxo de gravação. |
| Comparação das estruturas com o Codex | A IA confirmou `Map` para buscas por ID e a fila ligada no lugar de `shift()`. | Trocar listas ligadas por arrays e a árvore por um array ordenado: faz sentido em outro contexto, mas aqui as estruturas feitas do zero são requisito e extra do enunciado. |

## 👥 Equipe e contribuição

O enunciado avalia os commits de **cada integrante**. Toda mudança entra por **branch + pull request**, nunca direto na `main`. Sugestão de responsáveis: estruturas e blockchain · dados e auditoria · interface e documentação.

<p align="center"><sub>Feito com JavaScript puro · <a href="LICENSE">Licença MIT</a> · Fonte Figtree (SIL OFL 1.1)</sub></p>
