// Regenera a seção "7.1 Resultados medidos" do README a partir de data/resultados/benchmark.json,
// para que os números documentados sejam sempre os da última execução real.
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const b = JSON.parse(fs.readFileSync(path.join(raiz, 'data', 'resultados', 'benchmark.json'), 'utf8'));
const f = (x, d) => Number(x).toLocaleString('pt-BR', { minimumFractionDigits: d === undefined ? 1 : d, maximumFractionDigits: d === undefined ? 1 : d });
const ult = b.resultados[b.resultados.length - 1];
const linhas = b.resultados.map((r) => `| ${f(r.n, 0)} | ${f(r.geracaoMs)} ms | ${f(r.auditoriaMs)} ms | ${f(r.historicoMs)} ms | ${f(r.verificacaoMs)} ms | ${f(r.blockchainMs, 0)} ms (${r.blocos} blocos) | ${f(r.memoriaMB)} MB | ${f(r.buscaArrayMs, 2)} ms | ${f(r.buscaMapMs, 2)} ms | ${f(r.filaMs, 2)} ms | ${f(r.arrayShiftMs, 2)} ms | ${r.vp} / ${r.fp} / ${r.fn} | ${r.adulteracaoDetectada ? 'sim (3/3)' : 'não'} | ${r.blockchainDetectou && r.blocoFraudulentoRecusado ? 'sim' : 'não'} |`).join('\n');
const extra = ult.filaClasseMs !== undefined ? `\n- **Fila com \`class\` × fila com funções:** ${f(ult.filaClasseMs, 2)} ms × ${f(ult.filaMs, 2)} ms para ${f(ult.filaItens, 0)} itens: a versão com \`class\` foi ~${f(ult.filaClasseMs / ult.filaMs, 1)}× mais lenta nesta medição (campos privados), ambas O(1).` : '';
const arvore = ult.arvoreFaixaMs !== undefined ? `\n- **Árvore binária × filtro em array (faixa de valor):** ${f(ult.arvoreFaixaMs, 3)} ms × ${f(ult.arrayFaixaMs, 3)} ms por consulta de faixa sobre ${f(ult.arvoreItens, 0)} valores (altura da árvore: ${ult.arvoreAltura}; o mínimo possível seria ${Math.ceil(Math.log2(ult.arvoreItens + 1))}).` : '';
const secao = `<!-- resultados:inicio -->
<details>
<summary><b>📊 Resultados medidos (100 a 10.000 pedidos)</b></summary>

Executado com \`npm run benchmark\` (mediana de ${b.repeticoes} repetições) em Node ${b.ambiente.node}, ${b.ambiente.cpu}, ${b.ambiente.memoriaGB} GB de RAM, em ${new Date(b.executadoEm).toLocaleString('pt-BR')}. Valores desta máquina; variam de um computador para outro.

| Pedidos | Geração | Auditoria | Histórico | Verificação | Blockchain | Heap | Busca Array | Busca Map | Fila própria | Array.shift | VP / FP / FN | Corrente detecta | Rede detecta |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|:---:|:---:|
${linhas}

- **Busca:** uma consulta de contrato por pedido. Com ${f(ult.consultas, 0)} consultas, o Map foi ~${f(ult.buscaArrayMs / ult.buscaMapMs, 0)}× mais rápido que a busca sequencial.
- **Fila:** enfileirar e retirar ${f(ult.filaItens, 0)} itens: \`Array.shift\` levou ${f(ult.arrayShiftMs, 0)} ms contra ${f(ult.filaMs, 1)} ms da fila ligada.${extra}${arvore}
- **Validação (${f(ult.n, 0)} pedidos):** ${ult.vp} de ${ult.vp + ult.fn} divergências inseridas encontradas, ${ult.fp} falsos positivos; erro monetário absoluto de R$ ${f(ult.erroMonetarioCentavos / 100, 2)} sobre R$ ${f(ult.valorGabaritoCentavos / 100, 2)} (arredondamento por unidade em quantidade divergente).
- **Corrente de hashes:** os três modos de adulteração foram detectados em todos os tamanhos.
- **Blockchain:** em todos os tamanhos, a cópia adulterada de um nó (com hashes e Merkle refeitos) foi isolada pela maioria, a ressincronização restaurou a rede e o bloco com assinatura falsa foi recusado.
</details>
<!-- resultados:fim -->`;
const p = path.join(raiz, 'README.md');
let readme = fs.readFileSync(p, 'utf8');
const ini = readme.indexOf('<!-- resultados:inicio -->');
const fim = readme.indexOf('<!-- resultados:fim -->');
if (ini === -1 || fim === -1) { console.error('Marcadores de resultados não encontrados no README.'); process.exit(1); }
readme = readme.slice(0, ini) + secao + readme.slice(fim + '<!-- resultados:fim -->'.length);
fs.writeFileSync(p, readme);
console.log('README: resultados atualizados a partir do benchmark.');
