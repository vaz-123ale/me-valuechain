const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'public', 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(raiz, 'public', 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(raiz, 'public', 'css', 'app.css'), 'utf8');

console.assert(html.includes('id="avisoLeitor"') && html.includes('aria-live="polite"'), 'Deve existir uma região de avisos comuns.');
console.assert(html.includes('id="alertaLeitor"') && html.includes('aria-live="assertive"'), 'Deve existir uma região de avisos urgentes.');
console.assert(css.includes('.sr-only'), 'As regiões devem ficar visualmente ocultas, mas acessíveis.');
console.assert(js.includes('function anunciar(msg, urgente)'), 'A interface deve centralizar anúncios para leitores de tela.');
console.assert(js.includes("anunciar(msg, tipo === 'erro')"), 'Os toasts devem encaminhar mensagens para a região apropriada.');
console.assert(html.includes('<html lang="pt-BR">'), 'A página deve informar o idioma português brasileiro.');
console.assert(html.includes('aria-controls="menuNotificacoes"') && html.includes('aria-controls="menuUsuario"'), 'Menus do topo devem estar associados aos botões que os abrem.');
console.assert(js.includes('function prenderFoco(camada, focoInicial)'), 'Janelas devem manter o foco do teclado dentro delas.');
console.assert(js.includes('aria-selected="${ativa ==='), 'Abas devem informar qual opção está selecionada.');
console.assert(js.includes('aria-label="Buscar ocorrências"') && js.includes('aria-label="Buscar pedidos"') && js.includes('aria-label="Buscar fornecedores"'), 'Campos de busca devem ter nomes acessíveis permanentes.');
console.assert(js.includes('class="tabela-acao"'), 'Ações nas tabelas devem usar controles acessíveis pelo teclado.');
