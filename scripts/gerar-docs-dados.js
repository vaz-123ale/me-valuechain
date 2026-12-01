// Copia os resultados REAIS (benchmark, métricas e diagnóstico BPI) para docs/dados/resultados.json,
// usado pela página de documentação (docs/index.html). Uso: npm run docs
const fs = require('fs');
const path = require('path');
const { criarSistema, lerJson } = require('../src/sistema');

const raiz = path.join(__dirname, '..');
const s = criarSistema();
s.carregarSintetico(10000);
const bpi = s.carregarBpi();
const rs = s.resumo('sintetico');
const saida = {
  geradoEm: new Date().toISOString(),
  benchmark: lerJson(path.join(raiz, 'data', 'resultados', 'benchmark.json'), null),
  sintetico: { resumo: rs, metricas: Object.assign({}, s.obter('sintetico').metricas, { falsosPositivos: undefined, falsosNegativos: undefined }) },
  bpi: bpi ? { resumo: s.resumo('bpi'), diagnostico: lerJson(path.join(raiz, 'data', 'real', 'bpi2019_diagnostico.json'), null) } : null,
};
fs.mkdirSync(path.join(raiz, 'docs', 'dados'), { recursive: true });
fs.writeFileSync(path.join(raiz, 'docs', 'dados', 'resultados.json'), JSON.stringify(saida, null, 1));
console.log('docs/dados/resultados.json atualizado', bpi ? '(com BPI 2019)' : '(sem BPI 2019)');
