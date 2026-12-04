# Revisão da solução com IA (Codex)

Extra do enunciado: revisar a solução com uma ferramenta de IA e comparar.

- **Ferramenta:** Codex (OpenAI), via linha de comando, em modo **somente leitura**. Ele não podia alterar arquivos.
- **Pedido feito:** revisar as estruturas de dados, a auditoria, o histórico, a blockchain e o servidor, e apontar até 8 problemas com arquivo, linha, gravidade e sugestão. Também comparar as escolhas de estruturas com o que ele faria.
- **O que o grupo fez:** conferiu cada apontamento no código, reproduziu o que dava para reproduzir e decidiu o que aceitar. O resultado está na tabela abaixo e no README, na seção "Registro de uso de IA".

## O que aceitamos e o que rejeitamos

| # | Apontamento | Decisão | Por quê |
|---|---|---|---|
| 1 | Cookie mal codificado derruba o servidor | **Aceito e corrigido** | Reproduzido: com o cookie `%E0%A4%A`, o processo Node caía. Agora o cookie inválido é ignorado e o servidor responde 401. |
| 2 | Pedido sem contrato aparece como “conforme” | **Aceito e corrigido** | O pedido não foi conferido, então não pode ser dado como certo. Agora fica `nao_auditado`, com o motivo. Também tratamos o pedido feito antes da 1ª versão do contrato, que quebraria a auditoria. Há teste novo. |
| 3 | BPI: o mesmo item é somado várias vezes na exposição do pedido | **Aceito e corrigido** | Vários alertas no mesmo item apontam o mesmo dinheiro. A exposição do pedido agora é o maior alerta, não a soma. Os totais do painel não mudam, porque já eram somados por ocorrência. |
| 4 | Altura de bloco inválida (`NaN`, fração) devolve o último bloco | **Aceito e corrigido** | `noNaPosicao` agora aceita só inteiros. Há teste novo. |
| 5 | Árvore binária pode degenerar com valores ordenados | **Rejeitado** | O risco é real só com chaves inseridas em ordem, e isso já estava documentado no código. Aqui os valores chegam na ordem dos pedidos: medimos altura **24** para 1.000 ocorrências, longe do pior caso (1.000). Balancear a árvore traria complexidade sem ganho nos nossos dados. |
| 6 | Bloco recusado pelo consenso: a decisão fica salva fora da blockchain | **Aceito como limitação** | Só acontece quando 2 ou mais nós estão adulterados, cenário que existe apenas na demonstração. Corrigir exigiria refazer o fluxo de gravação. Registrado em “Limitações”. |
| 7 | Uma decisão nova pode “legitimar” um histórico reescrito na simulação | **Aceito como limitação** | A reescrita é uma simulação didática, desfeita pelo botão “Ressincronizar”. Registrado em “Limitações”. |
| 8 | A consulta pode escolher uma réplica que a verificação completa rejeita | **Aceito como limitação** | A escolha da réplica usa o hash do topo, e a verificação completa usa o conteúdo. Na demonstração, a verificação da rede mostra a divergência na hora. Registrado em “Limitações”. |

## Comparação: a nossa solução e a sugestão da IA

- **Map para buscas por ID:** a IA concorda com a escolha.
- **Fila ligada em vez de `Array.shift()`:** a IA concorda, porque evita deslocar os elementos. Ela sugeriu um *buffer* circular como alternativa. Mantivemos a fila ligada, porque ela é a estrutura feita do zero que o enunciado pede.
- **Histórico e livros-razão:** a IA usaria arrays, pelo acesso direto por posição. Mantivemos as listas ligadas pelo requisito didático, como ela mesma admite. O acesso por posição já começa pela ponta mais próxima.
- **Faixas de valor:** a IA usaria um array ordenado com busca binária, porque o índice é montado de uma vez. É uma boa alternativa. Mantivemos a árvore binária porque ela é um extra do enunciado e porque medimos busca por faixa cerca de 4× mais rápida que `filter` (README, seção de complexidade).

**Conclusão do grupo:** a revisão achou 4 problemas reais que os nossos testes não cobriam. O mais sério era o servidor cair com um cookie mal formado. Nas estruturas de dados, a IA confirmou as escolhas principais e sugeriu alternativas que fazem sentido em outro contexto.

---

## Achados do Codex (texto original)

| Arquivo e linha | Gravidade | Problema e sugestão |
|---|---|---|
| [src/blockchain/blockchain.js:142](../src/blockchain/blockchain.js#L142), [src/sistema.js:53](../src/sistema.js#L53) | Alta | **Uma decisão pode ser salva sem entrar na blockchain.** `fecharBloco` retira as transações da fila antes da votação. Se o bloco for recusado, o lote sai da fila mesmo assim, e o sistema persiste a decisão sem consultar `aceito`. Confirme a remoção do lote só após o quórum e trate a recusa no fluxo que grava a decisão. |
| [src/historico/historico.js:94](../src/historico/historico.js#L94), [src/sistema.js:47](../src/sistema.js#L47) | Alta | **Uma nova decisão pode legitimar um histórico reescrito.** Após a simulação que recalcula a cadeia, o próximo registro usa o topo alterado, e `fixarAncora` substitui a referência que permitiria detectar a reescrita. Execute a simulação em uma cópia e valide a extensão da cadeia contra a âncora anterior antes de atualizá-la. |
| [src/auditoria/auditoria.js:61](../src/auditoria/auditoria.js#L61), [src/auditoria/auditoria.js:166](../src/auditoria/auditoria.js#L166) | Alta | **Pedido sem contrato aparece como conforme.** `auditarPedido` devolve `contrato_inexistente`, mas `auditarBase` descarta esse erro e usa apenas a presença de ocorrências para definir o status. Além disso, sem versão vigente, o acesso a `vigente.precoUnit` pode interromper a auditoria. Trate os dois casos como `nao_auditado`, preserve o motivo e contabilize esse status no resumo. |
| [server.js:510](../server.js#L510) | Alta | **Falhas ao interpretar cookies escapam do tratamento HTTP.** `lerCookies` chama `decodeURIComponent` antes do `try`. Se a decodificação lançar uma exceção, o handler assíncrono pode produzir uma rejeição sem tratamento e derrubar o processo Node. Coloque a leitura da URL e dos cookies dentro do `try` e trate cookie inválido como sessão ausente ou requisição inválida. |
| [src/blockchain/blockchain.js:178](../src/blockchain/blockchain.js#L178), [server.js:446](../server.js#L446) | Média | **A consulta pode escolher uma réplica que a verificação rejeita.** A seleção do nó canônico agrupa os nós pelo hash do topo e depende da flag `adulterado`, que a rota de simulação deixa inalterada. Uma alteração apenas no conteúdo mantém o mesmo hash armazenado no topo. Use nas consultas o mesmo critério de validade e quórum de `verificarRede`, com cache invalidado quando os livros forem modificados. |
| [src/auditoria/auditoria-bpi.js:97](../src/auditoria/auditoria-bpi.js#L97) | Média | **A exposição do mesmo item pode ser somada várias vezes.** Regras como `faturamento_acima_recebido` e `pagamento_multiplo` podem atribuir o valor integral do item à mesma compra, e o total soma os dois alertas. Preserve a exposição por ocorrência e defina uma regra de deduplicação para o total por pedido. |
| [src/estruturas/arvore-binaria.js:15](../src/estruturas/arvore-binaria.js#L15) | Média | **Valores distintos inseridos em ordem degeneram a árvore.** A construção pode chegar a O(n²), e a profundidade linear pode estourar a pilha das operações recursivas. Como o índice é montado a partir da base auditada, agrupe valores iguais e construa a árvore a partir das medianas das chaves ordenadas. |
| [src/estruturas/lista-duplamente-ligada.js:47](../src/estruturas/lista-duplamente-ligada.js#L47), [server.js:465](../server.js#L465) | Baixa | **Alturas inválidas podem devolver outro bloco.** `noNaPosicao` aceita `NaN` e índices fracionários. Com `NaN`, a busca retorna a cauda. Valide com `Number.isInteger` na estrutura e devolva HTTP 400 quando a API receber uma altura inválida. |

## Comparação das estruturas de dados, segundo o Codex

Manteria o `Map` para buscas exatas por ID, com custo médio O(1), e os arrays para processamento sequencial e ordenação. A fila ligada do grupo já oferece inserção e retirada O(1) e evita o deslocamento de elementos de `Array.shift()`. Para a mempool, um buffer circular também seria uma opção se a alocação de um nó por transação pesasse no benchmark.

No histórico e nos livros-razão, os índices são sequenciais. Eu usaria arrays para acessar diretamente um registro ou bloco por posição e percorrer nos dois sentidos. Se as listas forem parte do requisito didático, manteria os encadeamentos e acrescentaria um índice auxiliar por posição. Para as faixas de valor, adotaria um array ordenado com busca binária enquanto o índice for reconstruído em lote. Se passasse a receber inserções frequentes, usaria uma árvore balanceada.

`npm test` terminou com código de saída 0. Nenhum arquivo foi alterado.
