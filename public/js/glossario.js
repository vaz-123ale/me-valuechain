// Glossário da plataforma: os termos que aparecem nas telas, explicados em linguagem simples.
// Só dados: a página que mostra o glossário fica no app.js (paginaGlossario).
// Para incluir um termo novo, basta acrescentar um objeto no grupo certo.
window.GLOSSARIO = [
  {
    grupo: 'O problema',
    termos: [
      { termo: 'Contract Value Leakage', definicao: 'Perda de valor entre o que foi negociado em contrato e o que a empresa realmente paga. Cada diferença é pequena, mas somadas em milhares de notas viram muito dinheiro.' },
      { termo: 'Valor negociado', definicao: 'Quanto o pedido deveria custar segundo o contrato vigente: preço, desconto e frete combinados.', onde: 'Pedidos' },
      { termo: 'Valor faturado', definicao: 'Quanto o fornecedor de fato cobrou na nota fiscal.', onde: 'Pedidos' },
      { termo: 'Divergência', definicao: 'Diferença entre o valor negociado e o valor faturado. É o ponto de partida de toda investigação.', onde: 'Início e Pedidos' },
      { termo: 'Contrato e versão vigente', definicao: 'Um contrato pode ter várias versões ao longo do tempo (reajustes). Vale a versão que estava em vigor na data do pedido, encontrada por busca binária.' },
    ],
  },
  {
    grupo: 'Análise dos casos',
    termos: [
      { termo: 'Ocorrência', definicao: 'Cada divergência apontada pela auditoria num pedido, por exemplo "frete indevido". Um mesmo pedido pode ter mais de uma.', onde: 'Investigações' },
      { termo: 'Suspeita', definicao: 'Toda ocorrência começa como suspeita, nunca como fraude ou prejuízo comprovado. Só vira erro depois da análise humana.' },
      { termo: 'Conforme', definicao: 'Pedido em que o faturado bate com o negociado: nenhuma ocorrência.', onde: 'Início e Pedidos' },
      { termo: 'Fila de análise', definicao: 'Ordem em que os casos esperam para ser analisados: o primeiro que chegou é o primeiro a ser atendido (FIFO).', onde: 'Investigações' },
      { termo: 'Maior impacto', definicao: 'Outra forma de ver os casos, do maior valor para o menor. Serve para priorizar sem mudar a ordem da fila.', onde: 'Investigações' },
      { termo: 'Pendente · Em análise', definicao: 'Pendente: o caso está na fila esperando. Em análise: um analista abriu o caso e é o responsável por ele.', onde: 'Investigações' },
      { termo: 'Erro confirmado · Descartada', definicao: 'As duas decisões possíveis. Confirmar diz que é erro de verdade; descartar diz que existe uma explicação legítima. Ambas exigem um motivo.', onde: 'Investigações' },
      { termo: 'Motivo', definicao: 'Justificativa padronizada que acompanha cada decisão, por exemplo "Entrega parcial legítima" ou "Cobrança em duplicidade".', onde: 'Investigações' },
      { termo: 'Decisão em lote', definicao: 'Confirmar ou descartar vários casos selecionados de uma vez, com o mesmo motivo. Não pode ser desfeita.', onde: 'Investigações' },
      { termo: 'Desfazer', definicao: 'Volta a sua decisão mais recente (confirmar ou descartar) para "em análise". Usa uma pilha: a última decisão é a primeira a ser desfeita. Nada é apagado, o desfazer vira um novo registro.', onde: 'Investigações' },
      { termo: 'Contestação · Recuperação · Resolvida', definicao: 'Um erro confirmado vira contestação ao fornecedor. Quando o dinheiro volta, o caso é marcado como resolvido, com o valor recuperado.', onde: 'Investigações → Recuperação' },
    ],
  },
  {
    grupo: 'Dados',
    termos: [
      { termo: 'Base sintética', definicao: '10.000 pedidos fictícios gerados pelo sistema, com 1.000 erros escondidos de propósito para testar a auditoria.', onde: 'Seletor de base' },
      { termo: 'Gabarito', definicao: 'Lista dos erros escondidos na base sintética. A auditoria nunca lê o gabarito: ele só serve para medir acertos e alarmes falsos.', onde: 'Relatórios' },
      { termo: 'Base real (BPI 2019)', definicao: 'Amostra de 10.000 casos reais de compras de uma multinacional, com valores anonimizados. Como não há contrato, as ocorrências são padrões que merecem conferência, e não erros.', onde: 'Seletor de base' },
      { termo: 'Exposição', definicao: 'Na base real, o valor envolvido num caso suspeito. Não é prejuízo: é quanto dinheiro está em jogo.', onde: 'Base real' },
      { termo: 'Centavos', definicao: 'Todo valor é calculado em centavos inteiros, para não acumular erros de arredondamento do computador.' },
    ],
  },
  {
    grupo: 'Histórico verificável e blockchain',
    termos: [
      { termo: 'Hash (SHA-256)', definicao: 'Uma "impressão digital" calculada a partir do conteúdo de um registro. Se qualquer detalhe mudar, o hash muda completamente.', onde: 'Histórico Verificável' },
      { termo: 'Histórico verificável', definicao: 'Registro de todos os eventos de cada pedido, em que cada evento guarda o hash do anterior (uma corrente). Alterar o passado quebra a corrente.', onde: 'Histórico Verificável' },
      { termo: 'Âncora', definicao: 'Hash do último registro guardado à parte. Permite perceber até uma alteração "completa", em que alguém recalcula a corrente inteira.', onde: 'Histórico Verificável' },
      { termo: 'Blockchain permissionada', definicao: 'Uma blockchain em que só participantes conhecidos podem gravar: a compradora, os fornecedores, a auditoria e o Mercado Eletrônico. Cada um guarda a sua cópia.', onde: 'Histórico → Blockchain' },
      { termo: 'Nó · Participante', definicao: 'Cada uma das 4 cópias da blockchain, uma por participante. Por fins didáticos, os 4 rodam no mesmo servidor.', onde: 'Histórico → Blockchain' },
      { termo: 'Transação', definicao: 'Um fato gravado na blockchain, como uma decisão do analista, assinado por quem o enviou.', onde: 'Histórico → Blockchain' },
      { termo: 'Bloco', definicao: 'Um pacote de transações, ligado ao bloco anterior pelo hash. Também é assinado.', onde: 'Histórico → Blockchain' },
      { termo: 'Assinatura digital (Ed25519)', definicao: 'Prova de quem enviou uma transação ou bloco. Ninguém consegue assinar no nome de outro participante.' },
      { termo: 'Árvore de Merkle', definicao: 'Resumo, em um único hash, de todas as transações de um bloco. Permite provar que uma transação está no bloco sem mostrar todas as outras.' },
      { termo: 'Consenso · Quórum (3 de 4)', definicao: 'Um bloco só entra quando pelo menos 3 dos 4 participantes concordam. Assim, uma cópia adulterada fica em minoria e é recusada.', onde: 'Histórico → Blockchain' },
      { termo: 'Ressincronizar', definicao: 'Consertar uma cópia adulterada copiando os blocos válidos da maioria.', onde: 'Histórico → Blockchain' },
    ],
  },
];
