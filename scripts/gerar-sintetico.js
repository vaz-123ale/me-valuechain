// Gera e salva a base sintética e o gabarito em arquivos SEPARADOS.
// Uso: node scripts/gerar-sintetico.js [n] [semente]
const fs = require('fs');
const path = require('path');
const { gerarBase, SEMENTE_PADRAO } = require('../src/dados/gerador');
const n = Number(process.argv[2] || 10000);
const semente = Number(process.argv[3] || SEMENTE_PADRAO);
const { dados, gabarito } = gerarBase(n, semente);
const dir = path.join(__dirname, '..', 'data', 'sintetico');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `base_${n}.json`), JSON.stringify(dados));
fs.writeFileSync(path.join(dir, `gabarito_${n}.json`), JSON.stringify(gabarito, null, 1));
console.log(`Base: ${dados.pedidos.length} pedidos, ${dados.contratos.length} contratos, ${dados.fornecedores.length} fornecedores.`);
console.log(`Gabarito: ${gabarito.erros.length} divergências inseridas (semente ${semente}) em data/sintetico/gabarito_${n}.json`);
