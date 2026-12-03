// Testes do gerador de ZIP sem dependências (src/util/zip.js).
const zlib = require('zlib');
const { criarZip, crc32 } = require('../src/util/zip');

// CRC-32 de referência: "123456789" → 0xCBF43926 (valor padrão do algoritmo).
console.assert(crc32(Buffer.from('123456789')) === 0xcbf43926, 'CRC-32 deve bater com o valor de referência.');
console.assert(crc32(Buffer.alloc(0)) === 0, 'CRC-32 de conteúdo vazio é zero.');

// Lê o ZIP de volta pelo diretório central e descomprime cada arquivo.
function lerZip(buf) {
  const fim = buf.length - 22;
  console.assert(buf.readUInt32LE(fim) === 0x06054b50, 'O ZIP deve terminar com o registro de encerramento.');
  const total = buf.readUInt16LE(fim + 10);
  let p = buf.readUInt32LE(fim + 16);
  const saida = [];
  for (let i = 0; i < total; i++) {
    console.assert(buf.readUInt32LE(p) === 0x02014b50, 'Cada arquivo deve ter registro no diretório central.');
    const crc = buf.readUInt32LE(p + 16), tamC = buf.readUInt32LE(p + 20), tam = buf.readUInt32LE(p + 24);
    const nTam = buf.readUInt16LE(p + 28), local = buf.readUInt32LE(p + 42);
    const nome = buf.slice(p + 46, p + 46 + nTam).toString('utf8');
    const inicio = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const dados = zlib.inflateRawSync(buf.slice(inicio, inicio + tamC));
    console.assert(dados.length === tam && crc32(dados) === crc, `Conteúdo de ${nome} deve conferir com tamanho e CRC.`);
    saida.push({ nome, texto: dados.toString('utf8') });
    p += 46 + nTam;
  }
  return saida;
}

const csv = '﻿id;nome\n1;"Fornecedor São João"\n';
const arquivos = lerZip(criarZip([
  { nome: 'Fornecedor_Dados-gerais.csv', conteudo: csv },
  { nome: 'Fornecedor_Ocorrências.csv', conteudo: 'a;b\n'.repeat(500) },
]));
console.assert(arquivos.length === 2, 'O ZIP deve conter os 2 arquivos.');
console.assert(arquivos[0].texto === csv, 'O CSV deve voltar idêntico, com acentos e BOM.');
console.assert(arquivos[1].nome === 'Fornecedor_Ocorrências.csv', 'Nomes com acento devem ser preservados (UTF-8).');
console.assert(lerZip(criarZip([])).length === 0, 'ZIP vazio deve ser válido.');
