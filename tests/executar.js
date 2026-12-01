// Executa todos os testes. Os testes usam console.assert e ficam em silêncio
// quando passam; aqui apenas contamos as falhas para definir o código de saída.
const path = require('path');
const fs = require('fs');
let falhas = 0;
const original = console.assert;
console.assert = function (condicao) {
  if (!condicao) falhas++;
  original.apply(console, arguments);
};
fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).forEach((f) => require(path.join(__dirname, f)));
if (falhas) { console.error(`${falhas} asserção(ões) falharam.`); process.exit(1); }
