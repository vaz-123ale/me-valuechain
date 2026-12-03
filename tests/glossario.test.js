// Testes dos dados do glossário (public/js/glossario.js). Silenciosos quando passam.
// O arquivo roda no navegador e grava em window.GLOSSARIO; aqui simulamos o "window".
const fs = require('fs');
const path = require('path');

const codigo = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'glossario.js'), 'utf8');
const window = {};
new Function('window', codigo)(window);
const grupos = window.GLOSSARIO;

console.assert(Array.isArray(grupos) && grupos.length >= 3, 'o glossário tem grupos de termos');

const vistos = new Set();
let total = 0;
grupos.forEach((g) => {
  console.assert(typeof g.grupo === 'string' && g.grupo.length > 0, 'todo grupo tem nome');
  console.assert(Array.isArray(g.termos) && g.termos.length > 0, `o grupo "${g.grupo}" tem termos`);
  g.termos.forEach((t) => {
    total++;
    console.assert(typeof t.termo === 'string' && t.termo.length > 0, 'todo termo tem nome');
    console.assert(typeof t.definicao === 'string' && t.definicao.length >= 20, `"${t.termo}" tem uma definição de verdade`);
    console.assert(!/[<>]/.test(t.termo + t.definicao + (t.onde || '')), `"${t.termo}" não tem HTML (o texto é escapado na tela)`);
    const chave = t.termo.toLowerCase();
    console.assert(!vistos.has(chave), `"${t.termo}" não está repetido`);
    vistos.add(chave);
  });
});
console.assert(total >= 25, 'cobre os principais termos da plataforma');

// Os termos pedidos na tarefa precisam estar lá.
const texto = JSON.stringify(grupos).toLowerCase();
['ocorrência', 'suspeita', 'conforme', 'hash', 'bloco', 'quórum'].forEach((t) => {
  console.assert(texto.includes(t), `o glossário explica "${t}"`);
});

// A página e o atalho no topo existem.
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'app.js'), 'utf8');
console.assert(html.includes('src="/js/glossario.js"') && html.indexOf('glossario.js') < html.indexOf('app.js'), 'glossario.js é carregado antes do app.js');
console.assert(html.includes('href="#/glossario"') && html.includes('aria-label="Glossário"'), 'o atalho do topo tem nome acessível');
console.assert(js.includes('glossario: paginaGlossario'), 'a rota #/glossario existe');
console.assert(js.includes('aria-label="Buscar no glossário"'), 'a busca do glossário tem nome acessível');
