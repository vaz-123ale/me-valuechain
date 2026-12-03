// "Desfazer última decisão" usando a pilha (src/estruturas/pilha.js).
// Cada analista tem a sua própria pilha: só desfaz as decisões que ele mesmo tomou.
//
// Desfazer NÃO apaga nada: o histórico e a blockchain só aceitam acréscimos.
// Por isso desfazer é uma NOVA transição que leva o caso de volta ao estado anterior,
// e ela fica registrada como qualquer outra decisão (com a nota "Decisão desfeita").
//
// Este módulo só "envolve" o gestor de ocorrências: não altera ocorrencias.js.
//
// Limites (combinados com o grupo):
// - Só entram na pilha as decisões tomadas uma a uma (rota /estado). Decisão em lote não se desfaz.
// - O caso sempre volta para "em análise": as regras de transição não deixam
//   "descartada" voltar direto para "pendente".
// - A pilha fica na memória do servidor: se ele reiniciar, a pilha zera.

const { criarPilha } = require('../estruturas/pilha');

// Só confirmar e descartar entram na pilha. "Resolvida" registra dinheiro recuperado
// e é um estado final no sistema, então não pode ser desfeita.
const DESFAZIVEIS = { confirmada: true, descartada: true };

function criarDesfazer(gestor) {
  const pilhas = new Map(); // usuário -> pilha com as decisões dele

  function pilhaDe(usuario) {
    if (!pilhas.has(usuario)) pilhas.set(usuario, criarPilha());
    return pilhas.get(usuario);
  }

  // Faz a decisão no gestor e, se der certo, guarda na pilha do usuário. O(1).
  function decidir(id, novoEstado, dados) {
    const r = gestor.mudarEstado(id, novoEstado, dados);
    if (r.ok && DESFAZIVEIS[novoEstado]) {
      pilhaDe(r.registro.usuario).empilhar({ ocorrenciaId: id, de: r.registro.de, para: novoEstado });
    }
    return r;
  }

  // Desfaz a decisão mais recente do usuário (a do topo da pilha). O(1).
  function desfazer(usuario) {
    const pilha = pilhaDe(usuario);
    const ultima = pilha.desempilhar();
    if (!ultima) return { ok: false, erro: 'Nada para desfazer. Só dá para desfazer decisões tomadas uma a uma nesta sessão (decisões em lote não se desfazem).' };

    const o = gestor.obter(ultima.ocorrenciaId);
    // Se o caso mudou depois da decisão (outra pessoa reabriu, por exemplo), não voltamos por cima.
    if (!o || o.estado !== ultima.para) {
      return { ok: false, erro: 'Essa ocorrência mudou depois da sua decisão, então ela não pode mais ser desfeita.' };
    }

    // Volta para "em análise", que as regras permitem a partir de confirmada e descartada.
    const r = gestor.mudarEstado(ultima.ocorrenciaId, 'em_analise', { usuario, nota: 'Decisão desfeita: voltou para em análise.' });
    if (!r.ok) return r;
    // Descarte feito direto da fila: as regras não deixam voltar para "pendente", então avisamos.
    const aviso = ultima.de === 'pendente'
      ? 'Esse caso foi descartado direto da fila. Ele voltou para "em análise" (com você como responsável), e não para a fila.'
      : null;
    return { ok: true, ocorrencia: r.ocorrencia, desfeita: ultima, restantes: pilha.tamanho(), aviso };
  }

  // Quantas decisões o usuário ainda pode desfazer. O(1).
  function quantas(usuario) {
    return pilhas.has(usuario) ? pilhas.get(usuario).tamanho() : 0;
  }

  return { decidir, desfazer, quantas };
}

module.exports = { criarDesfazer };
