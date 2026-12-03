// Gera um arquivo .zip só com o que já vem no Node (módulo zlib), sem bibliotecas.
// Formato ZIP (PKWARE APPNOTE): para cada arquivo, um cabeçalho local + dados
// comprimidos (DEFLATE); no fim, o diretório central e o registro de encerramento.
const zlib = require('zlib');

// CRC-32 (polinômio 0xEDB88320) com tabela pré-calculada: O(n) no tamanho dos dados.
const TABELA_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) c = TABELA_CRC[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Data e hora no formato do MS-DOS, que o ZIP usa.
function dataDos(d) {
  const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { hora, dia };
}

// arquivos: [{ nome: 'a.csv', conteudo: 'texto' | Buffer }] → Buffer do .zip
function criarZip(arquivos, data) {
  const { hora, dia } = dataDos(data || new Date());
  const partes = [];
  const central = [];
  let deslocamento = 0;

  arquivos.forEach(({ nome, conteudo }) => {
    const nomeBuf = Buffer.from(nome, 'utf8');
    const dados = Buffer.isBuffer(conteudo) ? conteudo : Buffer.from(String(conteudo), 'utf8');
    const comprimido = zlib.deflateRawSync(dados, { level: 6 });
    const crc = crc32(dados);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);   // assinatura do cabeçalho local
    local.writeUInt16LE(20, 4);           // versão mínima para extrair (2.0)
    local.writeUInt16LE(0x0800, 6);       // bit 11: nome em UTF-8
    local.writeUInt16LE(8, 8);            // método 8 = DEFLATE
    local.writeUInt16LE(hora, 10);
    local.writeUInt16LE(dia, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comprimido.length, 18);
    local.writeUInt32LE(dados.length, 22);
    local.writeUInt16LE(nomeBuf.length, 26);
    local.writeUInt16LE(0, 28);           // sem campo extra

    const reg = Buffer.alloc(46);
    reg.writeUInt32LE(0x02014b50, 0);     // assinatura do diretório central
    reg.writeUInt16LE(20, 4);             // versão que criou
    reg.writeUInt16LE(20, 6);             // versão mínima para extrair
    reg.writeUInt16LE(0x0800, 8);
    reg.writeUInt16LE(8, 10);
    reg.writeUInt16LE(hora, 12);
    reg.writeUInt16LE(dia, 14);
    reg.writeUInt32LE(crc, 16);
    reg.writeUInt32LE(comprimido.length, 20);
    reg.writeUInt32LE(dados.length, 24);
    reg.writeUInt16LE(nomeBuf.length, 28);
    reg.writeUInt32LE(deslocamento, 42);  // onde começa o cabeçalho local deste arquivo

    partes.push(local, nomeBuf, comprimido);
    central.push(reg, nomeBuf);
    deslocamento += local.length + nomeBuf.length + comprimido.length;
  });

  const tamanhoCentral = central.reduce((s, b) => s + b.length, 0);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);       // assinatura de encerramento
  fim.writeUInt16LE(arquivos.length, 8);  // registros neste disco
  fim.writeUInt16LE(arquivos.length, 10); // registros no total
  fim.writeUInt32LE(tamanhoCentral, 12);
  fim.writeUInt32LE(deslocamento, 16);    // início do diretório central
  return Buffer.concat(partes.concat(central, [fim]));
}

module.exports = { criarZip, crc32 };
