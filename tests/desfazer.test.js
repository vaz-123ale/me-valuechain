// Testes do "Desfazer última decisão" (src/ocorrencias/desfazer.js), usando o gestor real.
// Silenciosos quando passam.
const { criarGestorOcorrencias } = require('../src/ocorrencias/ocorrencias');
const { criarDesfazer } = require('../src/ocorrencias/desfazer');

function novo() {
  const gestor = criarGestorOcorrencias(['O1', 'O2', 'O3'].map((id, i) => ({ id, valorCentavos: (i + 1) * 1000, estado: 'pendente' })));
  return { gestor, d: criarDesfazer(gestor) };
}

// ---------- Nada para desfazer ----------
let { gestor, d } = novo();
console.assert(d.desfazer('ana').ok === false, 'sem decisões, não há o que desfazer');
console.assert(d.quantas('ana') === 0, 'pilha começa vazia');

// ---------- Desfaz a última primeiro (LIFO) ----------
d.decidir('O1', 'em_analise', { usuario: 'ana' });
console.assert(d.quantas('ana') === 0, 'colocar em análise não é decisão: não entra na pilha');
d.decidir('O1', 'confirmada', { usuario: 'ana', motivo: 'cobranca_indevida' });
d.decidir('O2', 'em_analise', { usuario: 'ana' });
d.decidir('O2', 'descartada', { usuario: 'ana', motivo: 'entrega_parcial' });
console.assert(d.quantas('ana') === 2, 'duas decisões na pilha');

let r = d.desfazer('ana');
console.assert(r.ok && r.desfeita.ocorrenciaId === 'O2', 'desfaz primeiro a decisão mais recente (O2)');
console.assert(gestor.obter('O2').estado === 'em_analise', 'O2 volta para em análise');
console.assert(gestor.obter('O2').motivo === null, 'o motivo do descarte é limpo');
r = d.desfazer('ana');
console.assert(r.ok && r.desfeita.ocorrenciaId === 'O1' && gestor.obter('O1').estado === 'em_analise', 'depois desfaz O1');
console.assert(d.desfazer('ana').ok === false && d.quantas('ana') === 0, 'pilha vazia depois de desfazer tudo');

// ---------- Nada é apagado: desfazer vira um novo registro ----------
const hist = gestor.obter('O1').historicoEstados;
console.assert(hist.length === 3, 'histórico guarda a decisão E o desfazer (em análise, confirmada, em análise)');
console.assert(hist[2].nota.indexOf('desfeita') !== -1, 'o registro do desfazer fica identificado na nota');

// ---------- Descarte direto da fila volta para "em análise" (não para a fila) ----------
({ gestor, d } = novo());
d.decidir('O3', 'descartada', { usuario: 'ana', motivo: 'valor_irrelevante' });
console.assert(gestor.tamanhoFila() === 2, 'descartar tira o caso da fila');
r = d.desfazer('ana');
console.assert(r.ok && gestor.obter('O3').estado === 'em_analise', 'descarte direto da fila volta para em análise (regras não deixam ir para pendente)');
console.assert(typeof r.aviso === 'string' && r.aviso.indexOf('em análise') !== -1, 'e o usuário recebe um aviso explicando isso');
console.assert(gestor.obter('O3').responsavel === 'ana', 'quem desfez vira o responsável pelo caso');
console.assert(gestor.tamanhoFila() === 2, 'o caso não volta para a fila');
({ gestor, d } = novo());
d.decidir('O1', 'em_analise', { usuario: 'ana' });
d.decidir('O1', 'descartada', { usuario: 'ana', motivo: 'erro_dados' });
console.assert(d.desfazer('ana').aviso === null, 'descarte feito depois da análise não precisa de aviso');

// ---------- Cada analista desfaz só as próprias decisões ----------
({ gestor, d } = novo());
d.decidir('O1', 'descartada', { usuario: 'ana', motivo: 'erro_dados' });
d.decidir('O2', 'descartada', { usuario: 'bia', motivo: 'erro_dados' });
r = d.desfazer('ana');
console.assert(r.ok && r.desfeita.ocorrenciaId === 'O1', 'ana desfaz a decisão dela, não a da bia');
console.assert(gestor.obter('O2').estado === 'descartada', 'a decisão da bia continua valendo');

// ---------- Não desfaz por cima de uma mudança feita depois ----------
({ gestor, d } = novo());
d.decidir('O1', 'em_analise', { usuario: 'ana' });
d.decidir('O1', 'confirmada', { usuario: 'ana', motivo: 'duplicidade' });
gestor.mudarEstado('O1', 'resolvida', { usuario: 'bia', valorRecuperadoCentavos: 1000 });
r = d.desfazer('ana');
console.assert(r.ok === false && gestor.obter('O1').estado === 'resolvida', 'caso que já mudou (aqui, resolvido) não é desfeito');
({ gestor, d } = novo());
d.decidir('O2', 'descartada', { usuario: 'ana', motivo: 'erro_dados' });
gestor.mudarEstado('O2', 'em_analise', { usuario: 'bia' }); // bia reabriu o caso
r = d.desfazer('ana');
console.assert(r.ok === false && r.erro.indexOf('mudou') !== -1, 'caso reaberto por outra pessoa: recusa com aviso');
console.assert(gestor.obter('O2').responsavel === 'bia', 'e o caso continua com quem mexeu por último');

// ---------- Decisão em lote não passa pela pilha ----------
({ gestor, d } = novo());
gestor.mudarEmLote(['O1', 'O2'], 'descartada', { usuario: 'ana', motivo: 'erro_dados' });
r = d.desfazer('ana');
console.assert(r.ok === false && r.erro.indexOf('lote') !== -1, 'lote não entra na pilha e a mensagem avisa que lote não se desfaz');

// ---------- Resolvida não entra na pilha ----------
({ gestor, d } = novo());
d.decidir('O1', 'em_analise', { usuario: 'ana' });
d.decidir('O1', 'confirmada', { usuario: 'ana', motivo: 'duplicidade' });
d.decidir('O1', 'resolvida', { usuario: 'ana', valorRecuperadoCentavos: 500 });
console.assert(d.quantas('ana') === 1, 'registrar recuperação (resolvida) não entra na pilha');

// ---------- Decisão recusada não entra na pilha ----------
({ gestor, d } = novo());
console.assert(d.decidir('O1', 'descartada', { usuario: 'ana' }).ok === false, 'descartar sem motivo é recusado');
console.assert(d.quantas('ana') === 0, 'decisão recusada não vai para a pilha');
