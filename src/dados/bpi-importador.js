// CAMADA 1 (dados reais) — Importação em streaming do log XES do
// BPI Challenge 2019 (4TU.ResearchData, DOI 10.4121/uuid:d06aff4b-79f0-45e6-8ec8-e19730c248f1).
// O arquivo tem ~728 MB em UMA linha; lemos em blocos e extraímos as tags
// com expressão regular, sem carregar o arquivo inteiro na memória.
// Amostragem reproduzível: "reservoir sampling" com semente fixa.

const fs = require('fs');
const { criarAleatorio } = require('../util/prng');
const { auditarCasoBpi } = require('../auditoria/auditoria-bpi');

const TAG = /<(\/?trace|\/?event)>|<(string|float|date|int|boolean) key="([^"]*)" value="([^"]*)"/g;

function decodificar(texto) {
  return texto.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

function normalizarCaso(atributos, eventos) {
  const ev = eventos.map((e) => ({
    atividade: e['concept:name'],
    data: e['time:timestamp'],
    usuario: e['User'] || e['org:resource'] || '',
    valorCentavos: Math.round(Number(e['Cumulative net worth (EUR)'] || 0) * 100),
  }));
  ev.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
  return {
    id: atributos['concept:name'],
    fonte: 'bpi',
    documento: atributos['Purchasing Document'],
    item: atributos['Item'],
    fornecedorId: atributos['Vendor'],
    fornecedorNome: atributos['Name'],
    compradorId: atributos['Company'],
    areaGasto: atributos['Spend area text'],
    subAreaGasto: atributos['Sub spend area text'],
    tipoDocumento: atributos['Document Type'],
    tipoItem: atributos['Item Type'],
    categoriaItem: atributos['Item Category'],
    verifFaturaPorRecebimento: atributos['GR-Based Inv. Verif.'] === 'true',
    exigeRecebimento: atributos['Goods Receipt'] === 'true',
    dataPedido: ev.length ? ev[0].data.slice(0, 10) : null,
    valorCentavos: ev.length ? ev[ev.length - 1].valorCentavos : 0,
    eventos: ev,
  };
}

function criarDiagnostico() {
  return {
    casos: 0, eventos: 0, atividades: {}, categoriasItem: {}, tiposDocumento: {},
    fornecedores: new Set(), empresas: new Set(), dataMin: null, dataMax: null,
    regras: {}, casosComOcorrencia: 0, valorTotalCentavos: 0,
  };
}

function acumularDiagnostico(d, caso) {
  d.casos++;
  d.eventos += caso.eventos.length;
  d.valorTotalCentavos += caso.valorCentavos;
  caso.eventos.forEach((e) => {
    d.atividades[e.atividade] = (d.atividades[e.atividade] || 0) + 1;
    if (!d.dataMin || e.data < d.dataMin) d.dataMin = e.data;
    if (!d.dataMax || e.data > d.dataMax) d.dataMax = e.data;
  });
  d.categoriasItem[caso.categoriaItem] = (d.categoriasItem[caso.categoriaItem] || 0) + 1;
  d.tiposDocumento[caso.tipoDocumento] = (d.tiposDocumento[caso.tipoDocumento] || 0) + 1;
  d.fornecedores.add(caso.fornecedorId);
  d.empresas.add(caso.compradorId);
  const oc = auditarCasoBpi(caso);
  if (oc.length) d.casosComOcorrencia++;
  oc.forEach((o) => { d.regras[o.categoria] = (d.regras[o.categoria] || 0) + 1; });
}

function finalizarDiagnostico(d) {
  return Object.assign({}, d, {
    fornecedores: d.fornecedores.size,
    empresas: d.empresas.size,
    atividades: Object.entries(d.atividades).sort((a, b) => b[1] - a[1]).map(([atividade, qtd]) => ({ atividade, qtd })),
  });
}

// Lê o XES e devolve { amostra, diagnostico }. Callback de progresso opcional.
function importarBpi(caminho, tamanhoAmostra, semente, aoProgredir) {
  return new Promise((resolve, reject) => {
    const rnd = criarAleatorio(semente);
    const amostra = [];
    const diag = criarDiagnostico();
    let resto = '';
    let atributos = null;
    let eventoAtual = null;
    let eventos = [];
    let lidos = 0;
    const total = fs.statSync(caminho).size;
    const fluxo = fs.createReadStream(caminho, { encoding: 'utf8', highWaterMark: 1 << 20 });

    function fecharCaso() {
      const caso = normalizarCaso(atributos, eventos);
      acumularDiagnostico(diag, caso);
      // Reservoir sampling (algoritmo R): cada caso tem a mesma chance.
      if (amostra.length < tamanhoAmostra) amostra.push(caso);
      else {
        const j = Math.floor(rnd.proximo() * diag.casos);
        if (j < tamanhoAmostra) amostra[j] = caso;
      }
    }

    fluxo.on('data', (bloco) => {
      lidos += Buffer.byteLength(bloco);
      const texto = resto + bloco;
      const corte = texto.lastIndexOf('>') + 1;
      resto = texto.slice(corte);
      const parte = texto.slice(0, corte);
      TAG.lastIndex = 0;
      let m;
      while ((m = TAG.exec(parte)) !== null) {
        if (m[1] === 'trace') { atributos = {}; eventos = []; }
        else if (m[1] === '/trace') { if (atributos) fecharCaso(); atributos = null; }
        else if (m[1] === 'event') { eventoAtual = {}; }
        else if (m[1] === '/event') { if (eventoAtual) eventos.push(eventoAtual); eventoAtual = null; }
        else if (m[2]) {
          const alvo = eventoAtual || atributos;
          if (alvo) alvo[m[3]] = decodificar(m[4]);
        }
      }
      if (aoProgredir) aoProgredir(lidos / total, diag.casos);
    });
    fluxo.on('error', reject);
    fluxo.on('end', () => {
      amostra.sort((a, b) => (a.id < b.id ? -1 : 1));
      resolve({ amostra, diagnostico: finalizarDiagnostico(diag) });
    });
  });
}

module.exports = { importarBpi, normalizarCaso };
