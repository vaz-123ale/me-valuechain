// Uso: node scripts/importar-bpi.js [caminho.xes] [tamanhoAmostra]
// Gera data/real/bpi2019_amostra_<n>.json e data/real/bpi2019_diagnostico.json
const fs = require('fs');
const path = require('path');
const { importarBpi } = require('../src/dados/bpi-importador');

const SEMENTE_BPI = 2019;
const caminho = process.argv[2] || path.join(__dirname, '..', 'data', 'raw', 'BPI_Challenge_2019.xes');
const n = Number(process.argv[3] || 10000);

if (!fs.existsSync(caminho)) {
  console.error('Arquivo não encontrado:', caminho);
  console.error('Baixe em https://data.4tu.nl/articles/dataset/BPI_Challenge_2019/12715853');
  process.exit(1);
}
const t0 = Date.now();
let ultimo = -1;
importarBpi(caminho, n, SEMENTE_BPI, (p, casos) => {
  const pct = Math.floor(p * 100);
  if (pct % 10 === 0 && pct !== ultimo) { ultimo = pct; console.log(`  ${pct}% lido — ${casos} casos`); }
}).then(({ amostra, diagnostico }) => {
  const dir = path.join(__dirname, '..', 'data', 'real');
  fs.mkdirSync(dir, { recursive: true });
  diagnostico.amostra = { tamanho: amostra.length, semente: SEMENTE_BPI, metodo: 'reservoir sampling (algoritmo R)', eventos: amostra.reduce((s, c) => s + c.eventos.length, 0) };
  diagnostico.arquivo = path.basename(caminho);
  diagnostico.duracaoImportacaoMs = Date.now() - t0;
  fs.writeFileSync(path.join(dir, `bpi2019_amostra_${n}.json`), JSON.stringify({ meta: { fonte: 'bpi', origem: 'BPI Challenge 2019 (4TU.ResearchData)', semente: SEMENTE_BPI, casos: amostra.length, aviso: 'Valores monetários anonimizados pelos organizadores; não representam prejuízos reais.' }, casos: amostra }));
  fs.writeFileSync(path.join(dir, 'bpi2019_diagnostico.json'), JSON.stringify(diagnostico, null, 2));
  console.log(`Casos: ${diagnostico.casos} | eventos: ${diagnostico.eventos} | amostra: ${amostra.length} (${diagnostico.amostra.eventos} eventos)`);
  console.log('Regras (base completa):', diagnostico.regras);
  console.log('Tempo:', (diagnostico.duracaoImportacaoMs / 1000).toFixed(1), 's');
});
