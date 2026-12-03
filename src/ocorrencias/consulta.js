// Funções puras de consulta sobre ocorrências: paginação, período e agrupamento por mês.
// Ficam fora do server.js para poderem ser testadas sem subir o servidor.
// Todas as datas são strings ISO ("AAAA-MM-DD"); a comparação de strings ISO respeita a ordem cronológica.

const POR_PAGINA_MIN = 5;
const POR_PAGINA_MAX = 200;
const POR_PAGINA_PADRAO = 20;

// Pagina uma lista. Valores inválidos caem em padrões seguros:
// página < 1 ou não numérica vira 1; itens por página fica entre 5 e 200.
function paginar(lista, pagina, porPagina) {
  const total = lista.length;
  const p = Math.max(1, Math.floor(Number(pagina)) || 1);
  const pp = Math.min(POR_PAGINA_MAX, Math.max(POR_PAGINA_MIN, Math.floor(Number(porPagina)) || POR_PAGINA_PADRAO));
  return { total, pagina: p, porPagina: pp, paginas: Math.max(1, Math.ceil(total / pp)), itens: lista.slice((p - 1) * pp, p * pp) };
}

// Aceita somente "AAAA-MM-DD" que seja uma data real (rejeita 2025-02-30, 2025-13-01 etc.).
function dataValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = new Date(texto + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

// Valida o período pedido. Campos vazios significam "sem limite" naquele lado.
// Devolve { inicio, fim } (strings ou null) ou { erro } com a mensagem para o usuário.
function normalizarPeriodo(inicio, fim) {
  const ini = inicio === undefined || inicio === null || inicio === '' ? null : String(inicio);
  const f = fim === undefined || fim === null || fim === '' ? null : String(fim);
  if (ini !== null && !dataValida(ini)) return { erro: 'Data inicial inválida. Use o formato AAAA-MM-DD.' };
  if (f !== null && !dataValida(f)) return { erro: 'Data final inválida. Use o formato AAAA-MM-DD.' };
  if (ini !== null && f !== null && ini > f) return { erro: 'Período inválido: a data inicial é posterior à data final.' };
  return { inicio: ini, fim: f };
}

// Mantém as ocorrências detectadas dentro do período (limites inclusivos).
// Ocorrência sem data de detecção nunca entra quando há algum limite.
function filtrarPorPeriodo(itens, inicio, fim) {
  if (!inicio && !fim) return itens;
  return itens.filter((o) => {
    const d = o.detectadaEm ? String(o.detectadaEm).slice(0, 10) : '';
    if (!d) return false;
    if (inicio && d < inicio) return false;
    if (fim && d > fim) return false;
    return true;
  });
}

// Agrupa ocorrências por mês de detecção ("AAAA-MM"), em ordem cronológica.
// Meses sem ocorrência entre o primeiro e o último ficam com zero, para o gráfico não "pular" meses.
// Ocorrências sem data válida são contadas à parte em semData.
function ocorrenciasPorMes(ocorrencias) {
  const mapa = new Map();
  let semData = 0;
  ocorrencias.forEach((o) => {
    const d = o.detectadaEm ? String(o.detectadaEm).slice(0, 10) : '';
    if (!dataValida(d)) { semData++; return; }
    const mes = d.slice(0, 7);
    const m = mapa.get(mes) || { mes, qtd: 0, valorCentavos: 0 };
    m.qtd++;
    m.valorCentavos += o.valorCentavos || 0;
    mapa.set(mes, m);
  });
  const chaves = Array.from(mapa.keys()).sort();
  const meses = [];
  if (chaves.length) {
    let [ano, mes] = chaves[0].split('-').map(Number);
    const [anoFim, mesFim] = chaves[chaves.length - 1].split('-').map(Number);
    while (ano < anoFim || (ano === anoFim && mes <= mesFim)) {
      const chave = ano + '-' + String(mes).padStart(2, '0');
      meses.push(mapa.get(chave) || { mes: chave, qtd: 0, valorCentavos: 0 });
      mes++;
      if (mes > 12) { mes = 1; ano++; }
    }
  }
  return { meses, semData };
}

module.exports = { paginar, dataValida, normalizarPeriodo, filtrarPorPeriodo, ocorrenciasPorMes, POR_PAGINA_MIN, POR_PAGINA_MAX, POR_PAGINA_PADRAO };
