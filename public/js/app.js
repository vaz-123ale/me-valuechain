// CAMADA 6 — Interface. JavaScript puro, sem frameworks.
// Todos os números exibidos vêm da API (dados efetivamente processados).
(function () {
  'use strict';

  // ---------------------------------------------------------------- utilidades
  const $ = (sel, raiz) => (raiz || document).querySelector(sel);
  const $$ = (sel, raiz) => Array.from((raiz || document).querySelectorAll(sel));
  const vista = $('#vista');
  const botaoPularConteudo = $('#pularConteudo');
  const avisoLeitor = $('#avisoLeitor');
  const alertaLeitor = $('#alertaLeitor');
  const timersAnuncio = { comum: null, urgente: null };

  if (botaoPularConteudo) {
    botaoPularConteudo.addEventListener('click', () => {
      const titulo = $('#vista h1');
      if (titulo) titulo.focus();
    });
  }

  const estado = {
    fonte: localStorage.getItem('vc_fonte') === 'bpi' ? 'bpi' : 'sintetico',
    usuario: null,
    resumo: {},
  };
  const temasDisponiveis = ['escuro', 'claro', 'alto-contraste'];
  let tema = temasDisponiveis.includes(localStorage.getItem('vc_tema')) ? localStorage.getItem('vc_tema') : 'escuro';
  let reduzirAnimacoes = localStorage.getItem('vc_reduzir_animacoes') === 'true';
  let atalhosTecladoAtivos = localStorage.getItem('vc_atalhos_teclado') !== 'false';

  function aplicarTema(novoTema) {
    tema = novoTema;
    document.documentElement.dataset.tema = tema;
    localStorage.setItem('vc_tema', tema);
  }
  function aplicarReducaoAnimacoes(ativado) {
    reduzirAnimacoes = ativado;
    document.documentElement.toggleAttribute('data-reduzir-animacoes', reduzirAnimacoes);
    localStorage.setItem('vc_reduzir_animacoes', String(reduzirAnimacoes));
  }
  function aplicarAtalhosTeclado(ativado) {
    atalhosTecladoAtivos = ativado;
    localStorage.setItem('vc_atalhos_teclado', String(atalhosTecladoAtivos));
  }
  // Tamanho do texto: amplia a interface inteira (texto, botões e espaçamentos juntos).
  const TAMANHOS_TEXTO = { normal: 1, grande: 1.125, maior: 1.25 };
  let tamanhoTexto = TAMANHOS_TEXTO[localStorage.getItem('vc_tamanho_texto')] ? localStorage.getItem('vc_tamanho_texto') : 'normal';
  function aplicarTamanhoTexto(novo) {
    tamanhoTexto = TAMANHOS_TEXTO[novo] ? novo : 'normal';
    document.documentElement.style.setProperty('--escala', TAMANHOS_TEXTO[tamanhoTexto]);
    document.documentElement.dataset.tamanhoTexto = tamanhoTexto;
    localStorage.setItem('vc_tamanho_texto', tamanhoTexto);
  }
  aplicarTamanhoTexto(tamanhoTexto);
  // Com o texto ampliado (zoom no body), coordenadas da tela precisam ser divididas
  // pela escala antes de virar left/top de elementos dentro do body.
  const escalaUI = () => TAMANHOS_TEXTO[tamanhoTexto] || 1;
  aplicarTema(tema);
  aplicarReducaoAnimacoes(reduzirAnimacoes);
  aplicarAtalhosTeclado(atalhosTecladoAtivos);

  function esc(v) {
    return String(v === undefined || v === null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  async function api(caminho, opcoes) {
    const op = Object.assign({ credentials: 'same-origin', headers: {} }, opcoes || {});
    if (op.corpo !== undefined) { op.method = op.method || 'POST'; op.headers['Content-Type'] = 'application/json'; op.body = JSON.stringify(op.corpo); }
    const r = await fetch(caminho, op);
    if (r.status === 401) { location.href = '/login'; throw new Error('Sessão expirada.'); }
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(dados.erro || 'Erro ' + r.status);
    return dados;
  }
  const comFonte = (caminho, fonte) => caminho + (caminho.indexOf('?') === -1 ? '?' : '&') + 'fonte=' + (fonte || estado.fonte);

  const fmtN = (n, d) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: d === undefined ? 0 : d, minimumFractionDigits: d === undefined ? 0 : d });
  const fmtPct = (x, d) => (x * 100).toLocaleString('pt-BR', { maximumFractionDigits: d === undefined ? 1 : d, minimumFractionDigits: d === undefined ? 1 : d }) + '%';
  function fmtDinheiro(centavos, fonte) {
    const f = fonte || estado.fonte;
    const v = (centavos || 0) / 100;
    if (f === 'bpi') return v.toLocaleString('pt-BR', { style: 'currency', currency: 'EUR' }) + '*';
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function fmtCompacto(centavos, fonte) {
    const v = (centavos || 0) / 100;
    const simb = (fonte || estado.fonte) === 'bpi' ? '€' : 'R$';
    const ast = (fonte || estado.fonte) === 'bpi' ? '*' : '';
    if (Math.abs(v) >= 1e9) return simb + ' ' + fmtN(v / 1e9, 2) + ' bi' + ast;
    if (Math.abs(v) >= 1e6) return simb + ' ' + fmtN(v / 1e6, 2) + ' mi' + ast;
    if (Math.abs(v) >= 1e3) return simb + ' ' + fmtN(v / 1e3, 1) + ' mil' + ast;
    return fmtDinheiro(centavos, fonte);
  }
  const fmtData = (iso) => (iso ? new Date(iso.length === 10 ? iso + 'T12:00:00Z' : iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—');
  const fmtDataHora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');

  const ROTULO_ESTADO = { pendente: 'Pendente', em_analise: 'Em análise', confirmada: 'Erro confirmado', descartada: 'Descartada', resolvida: 'Resolvida' };
  const ROTULO_STATUS = { conforme: 'Conforme', suspeita: 'Inconsistência suspeita' };
  const ACAO_ESTADO = { em_analise: 'Analisar', confirmada: 'Confirmar erro', descartada: 'Descartar', resolvida: 'Registrar recuperação', pendente: 'Devolver à fila' };
  const TRANSICOES = { pendente: ['em_analise', 'descartada'], em_analise: ['confirmada', 'descartada', 'pendente'], confirmada: ['resolvida', 'em_analise'], descartada: ['em_analise'], resolvida: [] };

  const ROTULO_EVENTO = { negociacao_aprovada: 'Negociação aprovada', pedido_registrado: 'Pedido registrado', recebimento: 'Recebimento', faturamento: 'Faturamento', pagamento: 'Pagamento', ocorrencia_em_analise: 'Ocorrência em análise', ocorrencia_confirmada: 'Erro confirmado', ocorrencia_descartada: 'Ocorrência descartada', ocorrencia_resolvida: 'Valor recuperado', ocorrencia_pendente: 'Ocorrência devolvida à fila' };
  const rotuloEvento = (t) => ROTULO_EVENTO[t] || t;
  const selo = (classe, texto) => `<span class="selo ${esc(classe)}">${esc(texto)}</span>`;
  const seloEstado = (e) => selo(e, ROTULO_ESTADO[e] || e);

  function anunciar(msg, urgente) {
    const alvo = urgente ? alertaLeitor : avisoLeitor;
    const tipo = urgente ? 'urgente' : 'comum';
    if (!alvo || !msg) return;
    clearTimeout(timersAnuncio[tipo]);
    alvo.textContent = '';
    timersAnuncio[tipo] = setTimeout(() => { alvo.textContent = String(msg); }, 50);
  }

  function toast(msg, tipo) {
    const t = document.createElement('div');
    t.className = 'toast ' + (tipo || '');
    t.setAttribute('aria-hidden', 'true');
    t.textContent = msg;
    document.body.appendChild(t);
    anunciar(msg, tipo === 'erro');
    setTimeout(() => t.remove(), 3800);
  }

  function carregando() { vista.innerHTML = '<div class="carregando"><div class="giro"></div></div>'; }
  function falha(err) { vista.innerHTML = `<div class="alerta erro" style="margin-top:0">${esc(err.message)}</div>`; anunciar(err.message, true); }

  // Tooltip das barras.
  const dica = $('#dica');
  document.addEventListener('mousemove', (e) => {
    const alvo = e.target.closest('[data-dica]');
    if (!alvo) { dica.hidden = true; return; }
    dica.hidden = false;
    dica.textContent = alvo.getAttribute('data-dica');
    const z = escalaUI();
    dica.style.left = Math.min(window.innerWidth / z - 290, (e.clientX + 14) / z) + 'px';
    dica.style.top = (e.clientY + 14) / z + 'px';
  });

  // Copia o título de cada coluna para as células (data-rotulo): no celular a tabela vira cartões.
  function rotularTabelas(raiz) {
    (raiz.matches && raiz.matches('table') ? [raiz] : Array.from(raiz.querySelectorAll ? raiz.querySelectorAll('table') : [])).forEach((t) => {
      const titulos = Array.from(t.querySelectorAll('thead th')).map((th) => th.textContent.trim());
      t.querySelectorAll('tbody tr').forEach((tr) => Array.from(tr.children).forEach((td, i) => { if (!td.hasAttribute('data-rotulo')) td.setAttribute('data-rotulo', titulos[i] || ''); }));
    });
  }
  new MutationObserver((mudancas) => mudancas.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) rotularTabelas(n); }))).observe(document.body, { childList: true, subtree: true });

  // Linhas de tabela: o teclado usa o botão da primeira coluna (.tabela-acao);
  // com o mouse ou o toque, clicar em qualquer ponto da linha faz o mesmo.
  document.addEventListener('click', (e) => {
    const tr = e.target.closest('tbody tr');
    if (!tr || e.target.closest('button, a, input, select, textarea, label')) return;
    const acao = tr.querySelector('.tabela-acao');
    if (!acao) return;
    acao.focus({ preventScroll: true }); // ao fechar a gaveta, o foco volta para esta linha
    acao.click();
  });

  function mostrarDica(el, x, y, ms) {
    dica.hidden = false;
    dica.textContent = el.getAttribute('data-dica');
    const z = escalaUI();
    dica.style.left = Math.min(window.innerWidth / z - 290, (x + 14) / z) + 'px';
    dica.style.top = (y + 14) / z + 'px';
    clearTimeout(mostrarDica.t);
    if (ms) mostrarDica.t = setTimeout(() => { dica.hidden = true; }, ms);
  }
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const alvo = e.target.closest('[data-dica]');
    if (alvo) mostrarDica(alvo, e.clientX - 60, e.clientY - 60, 2600);
  });
  document.addEventListener('focusin', (e) => {
    const alvo = e.target.closest && e.target.closest('[data-dica]');
    if (alvo) { const r = alvo.getBoundingClientRect(); mostrarDica(alvo, r.left + 40, r.bottom - 10, 0); } else dica.hidden = true;
  });

  // Barras horizontais (uma série, um tom). itens: [{nome, valor, texto, dica}]
  function graficoBarras(itens, opcoes) {
    if (!itens.length) return '<div class="vazio">Sem dados.</div>';
    const max = Math.max.apply(null, itens.map((i) => i.valor)) || 1;
    const classe = opcoes && opcoes.serie2 ? 's2' : '';
    return '<div class="barras" role="list">' + itens.map((i) => `
      <div class="barra-linha" role="listitem" tabindex="0" aria-label="${esc(i.dica || i.nome + ': ' + i.texto)}" data-dica="${esc(i.dica || i.nome + ': ' + i.texto)}">
        <span class="nome">${esc(i.nome)}</span>
        <span class="barra-trilho"><i class="${i.classe || classe}" style="width:${Math.max(0.4, (i.valor / max) * 100)}%"></i></span>
        <span class="valor">${esc(i.texto)}</span>
      </div>`).join('') + '</div>';
  }

  // "2025-03" -> "mar/2025"
  function rotuloMes(chave) {
    const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const [ano, mes] = String(chave).split('-');
    return (nomes[Number(mes) - 1] || mes) + '/' + ano;
  }

  // "2025-03" -> "mar/25" (rótulo curto para colunas estreitas)
  function rotuloMesCurto(chave) { return rotuloMes(chave).replace(/\/\d{2}(\d{2})$/, '/$1'); }

  // Colunas verticais para série no tempo (um tom). itens: [{nome, valor, texto, dica}]
  // Barras horizontais servem a categorias; mês pede ordem cronológica da esquerda para a direita.
  function graficoColunas(itens) {
    if (!itens.length) return '<div class="vazio">Sem dados.</div>';
    const max = Math.max.apply(null, itens.map((i) => i.valor)) || 1;
    return '<div class="colunas" role="list">' + itens.map((i) => {
      const dica = esc(i.dica || i.nome + ': ' + i.texto);
      return `<div class="coluna" role="listitem" tabindex="0" aria-label="${dica}" data-dica="${dica}">
        <span class="valor">${esc(i.texto)}</span>
        <span class="haste" style="height:${Math.max(2, Math.round((i.valor / max) * 150))}px"></span>
        <span class="nome">${esc(i.nome)}</span>
      </div>`;
    }).join('') + '</div>';
  }

  function seletorFonte() {
    const bpiOk = estado.resumo.disponivelBpi !== false;
    return `<div class="segmentado" role="group" aria-label="Fonte de dados">
      <button data-fonte="sintetico" class="${estado.fonte === 'sintetico' ? 'ativo' : ''}">Sintético · com gabarito</button>
      <button data-fonte="bpi" class="${estado.fonte === 'bpi' ? 'ativo' : ''}" ${bpiOk ? '' : 'disabled title="Rode npm run importar-bpi"'}>Real · BPI 2019</button>
    </div>`;
  }
  function ligarSeletorFonte(aoMudar) {
    $$('[data-fonte]').forEach((b) => b.addEventListener('click', () => {
      if (b.disabled || b.dataset.fonte === estado.fonte) return;
      definirFonte(b.dataset.fonte);
      aoMudar();
    }));
  }

  function notaFonte() {
    return estado.fonte === 'bpi'
      ? '<p class="nota-fonte">* Fonte real: amostra reproduzível de 10.000 casos do BPI Challenge 2019 (4TU.ResearchData). Valores em EUR <b>anonimizados</b> pelos organizadores: indicam exposição, não prejuízo real. Ocorrências são inconsistências observáveis no log, sempre sujeitas a análise.</p>'
      : '<p class="nota-fonte">Fonte sintética: registros fictícios gerados com semente fixa, com divergências inseridas e gabarito independente. Valores em reais são hipóteses de simulação.</p>';
  }

  function abasInvestigacoes(ativa) {
    return `<div class="segmentado" role="tablist" aria-label="Visão">
      <button data-abainv="fila" class="${ativa === 'fila' ? 'ativo' : ''}" role="tab" aria-selected="${ativa === 'fila'}" tabindex="${ativa === 'fila' ? '0' : '-1'}">Fila de análise</button>
      <button data-abainv="recuperacao" class="${ativa === 'recuperacao' ? 'ativo' : ''}" role="tab" aria-selected="${ativa === 'recuperacao'}" tabindex="${ativa === 'recuperacao' ? '0' : '-1'}">Recuperação</button>
    </div>`;
  }
  function ligarGrupoAbas(seletor, aoAtivar) {
    const abas = $$(seletor);
    abas.forEach((aba, indice) => {
      aba.addEventListener('click', () => aoAtivar(aba));
      aba.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        let proximo = indice;
        if (e.key === 'ArrowLeft') proximo = (indice - 1 + abas.length) % abas.length;
        if (e.key === 'ArrowRight') proximo = (indice + 1) % abas.length;
        if (e.key === 'Home') proximo = 0;
        if (e.key === 'End') proximo = abas.length - 1;
        abas[proximo].focus();
        abas[proximo].click();
      });
    });
  }
  function ligarAbasInvestigacoes() {
    ligarGrupoAbas('[data-abainv]', (b) => { location.hash = b.dataset.abainv === 'recuperacao' ? '#/investigacoes?aba=recuperacao' : '#/investigacoes'; });
  }

  function cabecalho(titulo, descricao, acoesHtml) {
    return `<div class="pagina-cab"><div><div class="linha"></div><h1 tabindex="-1">${esc(titulo)}</h1><p>${esc(descricao)}</p></div><div class="acoes">${acoesHtml || ''}</div></div>`;
  }

  function kpi(rotulo, valor, sub, destaque) {
    return `<div class="kpi ${destaque ? 'destaque' : ''}"><div class="rot">${esc(rotulo)}</div><div class="val">${esc(valor)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>`;
  }

  // 'tamanho' é opcional: { opcoes: [10, 15, ...], aoMudar(n) }. Sem ele, a tabela não mostra o seletor de itens por página.
  // "Primeira" e "Última" só aparecem com muitas páginas; abaixo disso, Anterior e Próxima bastam.
  function paginacao(d, aoIr, tamanho) {
    const id = 'pg' + Math.random().toString(36).slice(2, 7);
    setTimeout(() => {
      const raiz = document.getElementById(id);
      if (!raiz) return;
      $$('[data-pg]', raiz).forEach((b) => b.addEventListener('click', () => aoIr(Number(b.dataset.pg))));
      const sel = raiz.querySelector('[data-tamanho]');
      if (sel && tamanho) sel.addEventListener('change', () => tamanho.aoMudar(Number(sel.value)));
    });
    const seletor = tamanho ? `<label class="tamanho-pagina">Por página
        <select class="campo" data-tamanho aria-label="Itens por página">${tamanho.opcoes.map((n) => `<option value="${n}" ${n === d.porPagina ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : '';
    const muitas = d.paginas > 10;
    const ir = (pg, texto, desligado) => `<button class="btn pequeno" data-pg="${pg}" ${desligado ? 'disabled' : ''}>${texto}</button>`;
    return `<nav class="paginacao" id="${id}" aria-label="Paginação"><div class="pag-info"><span>${fmtN(d.total)} registro(s)</span>${seletor}</div>
      <div class="acoes"><span class="pag-posicao">Página ${d.pagina} de ${d.paginas}</span>${muitas ? ir(1, '« Primeira', d.pagina <= 1) : ''}${ir(d.pagina - 1, '‹ Anterior', d.pagina <= 1)}${ir(d.pagina + 1, 'Próxima ›', d.pagina >= d.paginas)}${muitas ? ir(d.paginas, 'Última »', d.pagina >= d.paginas) : ''}</div></nav>`;
  }

  function debounce(fn, ms) { let t; return function () { const a = arguments; clearTimeout(t); t = setTimeout(() => fn.apply(null, a), ms); }; }

  const SELETOR_FOCO = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function focaveis(raiz) {
    return $$(SELETOR_FOCO, raiz).filter((el) => !el.hidden && el.getAttribute('aria-hidden') !== 'true' && el.getClientRects().length);
  }
  function prenderFoco(camada, focoInicial) {
    const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const aoTeclar = (e) => {
      if (e.key !== 'Tab') return;
      const itens = focaveis(camada);
      if (!itens.length) { e.preventDefault(); return; }
      const primeiro = itens[0], ultimo = itens[itens.length - 1];
      if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
    };
    camada.addEventListener('keydown', aoTeclar);
    camada._liberarFoco = () => {
      camada.removeEventListener('keydown', aoTeclar);
      if (focoAnterior && document.contains(focoAnterior)) focoAnterior.focus();
    };
    requestAnimationFrame(() => {
      const alvo = focoInicial || focaveis(camada)[0];
      if (alvo) alvo.focus();
    });
  }
  function nomearDialogo(dialogo) {
    const titulo = $('h1, h2, h3', dialogo);
    if (!titulo) { dialogo.setAttribute('aria-label', 'Janela de informações'); return; }
    if (!titulo.id) titulo.id = `tituloDialogo${Date.now()}`;
    dialogo.setAttribute('aria-labelledby', titulo.id);
  }
  function fecharModal(fundo) {
    if (!fundo) return;
    if (fundo._liberarFoco) fundo._liberarFoco();
    fundo.remove();
  }

  // ---------------------------------------------------------------- gaveta / modal
  function abrirGaveta(html) {
    fecharGaveta();
    const fundo = document.createElement('div');
    fundo.className = 'gaveta-fundo';
    const g = document.createElement('aside');
    g.className = 'gaveta';
    g.setAttribute('role', 'dialog');
    g.setAttribute('aria-modal', 'true');
    g.innerHTML = '<button class="btn pequeno fechar" aria-label="Fechar">✕ Fechar</button>' + html;
    fundo.addEventListener('click', fecharGaveta);
    $('.fechar', g).addEventListener('click', fecharGaveta);
    document.body.append(fundo, g);
    nomearDialogo(g);
    prenderFoco(g, $('.fechar', g));
    return g;
  }
  function fecharGaveta() {
    const g = $('.gaveta');
    if (g && g._liberarFoco) g._liberarFoco();
    $$('.gaveta, .gaveta-fundo').forEach((e) => e.remove());
    if (typeof soltarTeclasGaveta === 'function') soltarTeclasGaveta();
  }

  function abrirModal(html) {
    const f = document.createElement('div');
    f.className = 'modal-fundo';
    f.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><button class="btn pequeno fechar" aria-label="Fechar">✕</button>${html}</div>`;
    f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('.fechar')) fecharModal(f); });
    document.body.appendChild(f);
    const dialogo = $('.modal', f);
    nomearDialogo(dialogo);
    prenderFoco(f, $('.fechar', f));
    return f;
  }
  document.addEventListener('keydown', (e) => {
    // Esc fecha janelas sempre: não é um atalho, é o jeito padrão de sair (por isso não depende da configuração).
    if (e.key === 'Escape' && !tour.ativo) { fecharGaveta(); $$('.modal-fundo').forEach(fecharModal); fecharMenus(true); }
  });

  // ---------------------------------------------------------------- topo (sino e avatar)
  function fecharMenus(devolverFoco) {
    const notificacoesAbertas = !$('#menuNotificacoes').hidden;
    const usuarioAberto = !$('#menuUsuario').hidden;
    $('#menuNotificacoes').hidden = true;
    $('#menuUsuario').hidden = true;
    $('#btnSino').setAttribute('aria-expanded', 'false');
    $('#btnAvatar').setAttribute('aria-expanded', 'false');
    if (devolverFoco && notificacoesAbertas) $('#btnSino').focus();
    else if (devolverFoco && usuarioAberto) $('#btnAvatar').focus();
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.menu-suspenso') && !e.target.closest('#btnSino') && !e.target.closest('#btnAvatar')) fecharMenus();
  });

  async function atualizarSino() {
    try {
      const n = await api('/api/notificacoes');
      $('#pontoSino').hidden = n.pendentes === 0 && !n.historicoAlterado;
      return n;
    } catch (e) { return null; }
  }

  $('#btnSino').addEventListener('click', async () => {
    const m = $('#menuNotificacoes');
    if (!m.hidden) { fecharMenus(); return; }
    fecharMenus();
    m.hidden = false;
    $('#btnSino').setAttribute('aria-expanded', 'true');
    m.setAttribute('aria-busy', 'true');
    m.innerHTML = '<div class="carregando" style="padding:20px"><div class="giro"></div></div>';
    const n = await atualizarSino();
    if (!n) { m.innerHTML = '<div class="vazio">Não foi possível carregar.</div>'; m.setAttribute('aria-busy', 'false'); return; }
    m.innerHTML = `<h4>Notificações</h4>
      ${n.historicoAlterado ? '<a class="item" href="#/historico"><b style="color:#ffb0b0">Alteração simulada ativa no histórico</b><small>Restaure a cadeia na página Histórico Verificável.</small></a>' : ''}
      <a class="item" href="#/investigacoes"><b>${fmtN(n.pendentes)} ocorrência(s) pendente(s) na fila</b><small>${fmtN(n.emAnalise)} em análise · base sintética</small></a>
      ${n.maioresImpactos.map((o) => `<a class="item" href="#/investigacoes?id=${encodeURIComponent(o.id)}">${esc(o.rotulo)} · ${esc(o.pedidoId)}<small>${fmtDinheiro(o.valorCentavos, 'sintetico')} — maior impacto pendente</small></a>`).join('')}`;
    m.setAttribute('aria-busy', 'false');
    const primeiro = $(SELETOR_FOCO, m);
    if (primeiro) primeiro.focus();
  });

  $('#btnAvatar').addEventListener('click', () => {
    const m = $('#menuUsuario');
    if (!m.hidden) { fecharMenus(); return; }
    fecharMenus();
    const u = estado.usuario || {};
    m.innerHTML = `<h4>${esc(u.nome)}</h4><div class="item" style="cursor:default"><small>${esc(u.email)}</small></div>
      <button class="item" id="btnTourMenu">Tour guiado: como usar a plataforma</button>
      <a class="item" href="/docs/" target="_blank" rel="noopener">📄 Documentação do projeto ↗</a>
      <a class="item" href="https://github.com/vaz-123ale/me-valuechain" target="_blank" rel="noopener">Código no GitHub ↗</a>
      <a class="item" href="#/relatorios">Relatórios e desempenho</a>
      <a class="item" href="#/configuracoes">Configurações</a>
      <button class="item" id="btnSair">Sair</button>`;
    m.hidden = false;
    $('#btnAvatar').setAttribute('aria-expanded', 'true');
    $('#btnTourMenu').addEventListener('click', () => iniciarTour(PASSOS_TOUR));
    $('#btnSair').addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', credentials: 'same-origin' });
      location.href = '/login';
    });
    $('#btnTourMenu').focus();
  });

  function menuLateral(abrir, devolverFoco) {
    const aberto = $('#sidebar').classList.toggle('aberta', abrir);
    $('#btnMenu').setAttribute('aria-expanded', String(aberto));
    $('#btnMenu').setAttribute('aria-label', aberto ? 'Fechar menu principal' : 'Abrir menu principal');
    if (aberto) $('.nav a').focus();
    else if (devolverFoco) $('#btnMenu').focus();
  }
  $('#btnMenu').addEventListener('click', () => menuLateral(!$('#sidebar').classList.contains('aberta')));
  // No celular: tocar fora do menu ou apertar Esc fecha o menu lateral.
  document.addEventListener('click', (e) => {
    if ($('#sidebar').classList.contains('aberta') && !e.target.closest('#sidebar') && !e.target.closest('#btnMenu')) menuLateral(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && $('#sidebar').classList.contains('aberta')) menuLateral(false, true);
  });
  $('#btnBusca').addEventListener('click', () => abrirBusca());
  $('#btnBase').addEventListener('click', () => {
    const nova = estado.fonte === 'bpi' ? 'sintetico' : 'bpi';
    if (nova === 'bpi' && estado.resumo && estado.resumo.disponivelBpi === false) { toast('Base real ainda não importada.', 'erro'); return; }
    definirFonte(nova);
    toast('Mostrando: ' + ROTULO_FONTE[nova] + '.', 'ok');
    const h = location.hash.replace(/([?&])fonte=[^&]*/, '$1').replace(/[?&]$/, '');
    if (h !== location.hash) history.replaceState(null, '', h || '#/inicio');
    rotear();
  });

  // ---------------------------------------------------------------- NAVEGAÇÃO: base, URL e busca global
  const ROTULO_FONTE = { sintetico: 'Base sintética', bpi: 'Base real · BPI 2019' };

  function definirFonte(f) {
    if (f !== 'sintetico' && f !== 'bpi') return;
    if (f === 'bpi' && estado.resumo && estado.resumo.disponivelBpi === false) return;
    estado.fonte = f;
    localStorage.setItem('vc_fonte', f);
    atualizarSeloBase();
  }

  function atualizarSeloBase() {
    const b = $('#btnBase');
    if (!b) return;
    const rota = (location.hash.replace(/^#\/?/, '') || 'inicio').split('?')[0];
    b.hidden = rota === 'inicio';
    b.querySelector('span').textContent = ROTULO_FONTE[estado.fonte];
    b.classList.toggle('real', estado.fonte === 'bpi');
  }

  // Grava filtros e base no endereço sem recarregar (permite compartilhar o link de uma busca).
  function sincronizarURL(rota, filtros) {
    const qs = new URLSearchParams();
    Object.keys(filtros).forEach((k) => { const v = filtros[k]; if (v !== '' && v !== null && v !== undefined && v !== false && !(k === 'pagina' && v === 1)) qs.set(k, v === true ? '1' : v); });
    qs.set('fonte', estado.fonte);
    history.replaceState(null, '', '#/' + rota + '?' + qs.toString());
    atualizarSeloBase();
  }

  // Busca global (Ctrl+K ou /).
  const ATALHOS_NAV = [
    { rotulo: 'Início', destino: '#/inicio', palavras: 'inicio home' },
    { rotulo: 'Investigações · fila de análise', destino: '#/investigacoes', palavras: 'investigacoes fila analise ocorrencias casos' },
    { rotulo: 'Recuperação de valor', destino: '#/investigacoes?aba=recuperacao', palavras: 'recuperacao recuperado dinheiro' },
    { rotulo: 'Pedidos', destino: '#/pedidos', palavras: 'pedidos compras' },
    { rotulo: 'Fornecedores · ranking', destino: '#/pedidos?aba=fornecedores', palavras: 'fornecedores ranking vendor' },
    { rotulo: 'Histórico verificável', destino: '#/historico', palavras: 'historico evidencias hash corrente' },
    { rotulo: 'Blockchain · rede de 4 nós', destino: '#/historico?aba=blockchain', palavras: 'blockchain rede nos blocos merkle' },
    { rotulo: 'Relatórios e desempenho', destino: '#/relatorios', palavras: 'relatorios metricas benchmark desempenho' },
  ];
  const semAcento = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function abrirBusca() {
    if ($('#paletaBusca')) return;
    fecharMenus();
    const f = document.createElement('div');
    f.className = 'modal-fundo';
    f.id = 'paletaBusca';
    f.innerHTML = `<div class="paleta" role="dialog" aria-modal="true" aria-label="Busca global">
      <div class="paleta-campo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input id="paletaInput" role="combobox" aria-autocomplete="list" aria-controls="paletaRes" aria-expanded="true" placeholder="Busque pedido, fornecedor, tipo de problema, bloco ou hash…" autocomplete="off" aria-label="Termo de busca"><kbd>Esc</kbd></div>
      <div class="paleta-res" id="paletaRes" role="listbox" aria-label="Resultados da busca"></div>
      <div class="paleta-rodape"><span><kbd>↑</kbd><kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span>${esc(ROTULO_FONTE[estado.fonte])}</span></div>
    </div>`;
    document.body.appendChild(f);
    const input = $('#paletaInput');
    let itens = [];
    let ativo = 0;
    const fechar = () => fecharModal(f);
    f.addEventListener('click', (e) => { if (e.target === f) fechar(); });

    function desenhar(grupos, avisar) {
      itens = [];
      const html = grupos.filter((g) => g.itens.length).map((g) => `<div class="paleta-grupo">${esc(g.titulo)}</div>` + g.itens.map((it) => {
        const i = itens.push(it) - 1;
        return `<button class="paleta-item" id="opcaoBusca${i}" data-i="${i}" role="option" aria-selected="false"><span class="pi-ic" aria-hidden="true">${it.icone}</span><span class="pi-txt"><b>${esc(it.titulo)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span></button>`;
      }).join('')).join('');
      $('#paletaRes').innerHTML = html || '<div class="vazio" style="padding:22px">Nada encontrado.</div>';
      ativo = 0;
      marcar();
      $$('.paleta-item', f).forEach((b) => b.addEventListener('click', () => abrir(itens[Number(b.dataset.i)])));
      if (avisar) anunciar(!itens.length ? 'Nenhum resultado encontrado na busca.' : itens.length === 1 ? '1 resultado encontrado na busca.' : `${fmtN(itens.length)} resultados encontrados na busca.`);
    }
    function marcar() {
      $$('.paleta-item', f).forEach((b, i) => {
        const selecionado = i === ativo;
        b.classList.toggle('ativo', selecionado);
        b.setAttribute('aria-selected', String(selecionado));
        if (selecionado) { input.setAttribute('aria-activedescendant', b.id); b.scrollIntoView({ block: 'nearest' }); }
      });
      if (!itens.length) input.removeAttribute('aria-activedescendant');
    }
    function abrir(it) {
      if (!it) return;
      fechar();
      it.acao();
    }
    const nav = (texto) => {
      const t = semAcento(texto);
      return ATALHOS_NAV.filter((a) => !t || semAcento(a.rotulo + ' ' + a.palavras).indexOf(t) !== -1).map((a) => ({ icone: '↪', titulo: a.rotulo, sub: 'Ir para a página', acao: () => { location.hash = a.destino; } }));
    };
    const buscar = debounce(async (texto) => {
      const navs = nav(texto);
      if (texto.trim().length < 2) { desenhar([{ titulo: 'Páginas', itens: navs }], true); return; }
      let r;
      try { r = await api(comFonte('/api/busca?q=' + encodeURIComponent(texto.trim()))); } catch (e) { return; }
      if (input.value !== texto) return;
      desenhar([
        { titulo: 'Pedidos', itens: r.pedidos.map((p) => ({ icone: '📦', titulo: p.id, sub: `${p.fornecedor} · ${p.status === 'suspeita' ? 'com suspeita' : p.status === 'nao_auditado' ? 'não auditado' : 'conforme'}${p.divergenciaCentavos ? ' · ' + fmtDinheiro(p.divergenciaCentavos) : ''}`, acao: () => detalhePedido(p.id) })) },
        { titulo: 'Fornecedores', itens: r.fornecedores.map((x) => ({ icone: '🚚', titulo: x.nome, sub: x.id, acao: () => { location.hash = '#/pedidos?aba=fornecedores&id=' + encodeURIComponent(x.id); } })) },
        { titulo: 'Ocorrências', itens: r.ocorrencias.map((o) => ({ icone: '⚠️', titulo: `${o.rotulo} · ${o.pedidoId}`, sub: `${fmtDinheiro(o.valorCentavos)} · ${ROTULO_ESTADO[o.estado]}`, acao: () => detalheOcorrencia(o.id) })) },
        { titulo: 'Blockchain', itens: r.blocos.map((b) => ({ icone: '⛓️', titulo: b.tipo === 'bloco' ? `Bloco ${fmtN(b.altura)}` : `Transação do pedido ${b.pedidoId}`, sub: `${b.hash.slice(0, 24)}… · bloco ${fmtN(b.altura)}`, acao: () => { location.hash = '#/historico?aba=blockchain&altura=' + b.altura; } })) },
        { titulo: 'Páginas', itens: navs },
      ], true);
    }, 160);
    input.addEventListener('input', () => buscar(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); ativo = Math.min(itens.length - 1, ativo + 1); marcar(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); ativo = Math.max(0, ativo - 1); marcar(); }
      else if (e.key === 'Enter') { e.preventDefault(); abrir(itens[ativo]); }
      else if (e.key === 'Escape') { e.preventDefault(); fechar(); }
    });
    desenhar([{ titulo: 'Páginas', itens: nav('') }]);
    prenderFoco(f, input);
  }

  document.addEventListener('keydown', (e) => {
    if (!atalhosTecladoAtivos || tour.ativo) return;
    const tag = (e.target.tagName || '').toLowerCase();
    const digitando = tag === 'input' || tag === 'textarea' || tag === 'select';
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirBusca(); }
    else if (e.key === '/' && !digitando && !$('.gaveta')) { e.preventDefault(); abrirBusca(); }
  });

  // ---------------------------------------------------------------- INÍCIO
  const SETA = '<svg class="card-seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';

  function paginaInicio() {
    vista.innerHTML = `
      <svg class="inicio-onda" viewBox="0 0 1399 470" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
        <defs>
          <linearGradient id="ondaTraco" x1="0" x2="1"><stop offset="0" stop-color="#8b5cf6" stop-opacity="0"/><stop offset=".35" stop-color="#9b6cf0" stop-opacity=".85"/><stop offset="1" stop-color="#7c4dff" stop-opacity=".55"/></linearGradient>
          <linearGradient id="ondaFundo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b45c2" stop-opacity=".30"/><stop offset="1" stop-color="#2a2140" stop-opacity="0"/></linearGradient>
          <filter id="ondaBrilho" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
        </defs>
        <path d="M 715 412 C 900 392, 1010 330, 1110 262 S 1300 150, 1399 132 L 1399 470 L 715 470 Z" fill="url(#ondaFundo)"/>
        <path d="M 715 412 C 900 392, 1010 330, 1110 262 S 1300 150, 1399 132" fill="none" stroke="url(#ondaTraco)" stroke-width="6" filter="url(#ondaBrilho)" opacity=".6"/>
        <path d="M 715 412 C 900 392, 1010 330, 1110 262 S 1300 150, 1399 132" fill="none" stroke="url(#ondaTraco)" stroke-width="1.6"/>
      </svg>
      <svg class="robo-tracos" viewBox="0 0 48 58" aria-hidden="true"><g stroke="#cdc6dc" stroke-width="2.6" stroke-linecap="round"><path d="M29 6 L37 22"/><path d="M6 24 L24 34"/><path d="M3 51 L20 50"/></g></svg>
      <img class="robo" src="/assets/robo.png" alt="Assistente robô do ME ValueChain acenando">

      <section class="hero">
        <h1 tabindex="-1"><span class="ola">Olá! <span class="mao" aria-hidden="true">👋</span></span><span class="boas">Bem-vindo ao ME ValueChain</span></h1>
        <p>A central de inteligência que protege o valor das suas negociações.</p>
      </section>

      <section class="cards" aria-label="Atalhos">
        <a class="card-acao destaque" href="#/investigacoes">
          <span class="card-icone"><img src="/assets/icons/menu_investigacoes.png" alt=""></span>
          <span class="card-texto"><strong>Investigar divergências</strong><span>Encontre perdas e inconsistências <br>nas negociações</span></span>${SETA}
        </a>
        <a class="card-acao" href="#/historico">
          <span class="card-icone"><img src="/assets/icons/menu_historico.png" alt=""></span>
          <span class="card-texto"><strong>Consultar evidências</strong><span>Acesse o histórico verificável <br>da operação</span></span>${SETA}
        </a>
        <a class="card-acao" href="#/investigacoes?aba=recuperacao">
          <span class="card-icone"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#e8dcff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3 4v4.5h4.5"/><path d="M12 7.5V12l2.5 2.5"/></svg></span>
          <span class="card-texto"><strong>Acompanhar recuperação</strong><span>Veja os valores contestados <br>e recuperados</span></span>${SETA}
        </a>
      </section>

      <section class="banner" aria-label="Fluxo da negociação ao valor recuperado">
        <div class="banner-texto">
          <div class="linha"></div>
          <h2>Da negociação ao<br>valor recuperado</h2>
          <p>Rastreie compras, valide divergências e recupere valores.</p>
          <button class="btn-contorno" id="btnComoFunciona">Ver como funciona <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>
        </div>
        <div class="fluxo-area">
          <svg class="fluxo-svg" viewBox="0 0 1331 320" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="fluxoTraco" x1="0" x2="1"><stop offset="0" stop-color="#7c4dff" stop-opacity="0"/><stop offset=".12" stop-color="#8b5cf6" stop-opacity=".8"/><stop offset=".7" stop-color="#b085ff"/><stop offset="1" stop-color="#7c4dff" stop-opacity=".1"/></linearGradient>
              <filter id="fluxoBrilho" x="-10%" y="-100%" width="120%" height="300%"><feGaussianBlur stdDeviation="4"/></filter>
            </defs>
            <g fill="none" stroke="#8f86a6" stroke-opacity=".28" stroke-width="1.2" stroke-dasharray="3 6">
              <path d="M 560 98 C 650 70, 760 72, 860 120"/>
              <path d="M 1010 92 C 1080 40, 1200 30, 1331 110"/>
              <path d="M 650 300 C 730 270, 820 250, 900 236"/>
            </g>
            <path d="M 423 182 C 470 186, 505 180, 543 172 C 620 156, 660 150, 750 150 C 840 150, 880 140, 959 134 C 1060 126, 1110 150, 1186 140 C 1250 132, 1290 112, 1331 100" fill="none" stroke="url(#fluxoTraco)" stroke-width="7" filter="url(#fluxoBrilho)" opacity=".75"/>
            <path d="M 423 182 C 470 186, 505 180, 543 172 C 620 156, 660 150, 750 150 C 840 150, 880 140, 959 134 C 1060 126, 1110 150, 1186 140 C 1250 132, 1290 112, 1331 100" fill="none" stroke="url(#fluxoTraco)" stroke-width="2"/>
          </svg>
          <a class="no-fluxo" href="#/etapa/pedido" style="left:40.8%;top:169px"><span class="caixa" style="width:76px;height:76px"><img src="/assets/icons/fluxo_pedido.png" alt=""></span><span class="rotulo">Pedido</span></a>
          <a class="no-fluxo" href="#/etapa/faturamento" style="left:56.35%;top:148px"><span class="caixa" style="width:80px;height:80px"><img src="/assets/icons/fluxo_faturamento.png" alt=""></span><span class="rotulo">Faturamento</span></a>
          <a class="no-fluxo ativo" href="#/etapa/validacao" style="left:72.05%;top:132px"><span class="caixa" style="width:92px;height:92px;border-radius:20px"><img src="/assets/icons/fluxo_validacao.png" alt=""></span><span class="rotulo" style="margin-top:23px">Validação</span></a>
          <a class="no-fluxo" href="#/etapa/recuperacao" style="left:89.1%;top:132px"><span class="caixa" style="width:88px;height:88px;border-radius:18px"><img src="/assets/icons/fluxo_recuperacao.png" alt=""></span><span class="rotulo">Recuperação<br>de valor</span></a>
        </div>
      </section>`;
    $('#btnComoFunciona').addEventListener('click', () => iniciarTour(PASSOS_TOUR));
    numerosInicio();
  }

  // ---------------------------------------------------------------- TOUR GUIADO
  // Passa pelas telas reais, destaca cada área e explica como usar.
  // Cada passo: rota (opcional), alvo (seletor CSS, opcional), titulo, texto, antes() opcional.
  let pedidoExemploTour = null;
  async function pedidoSuspeitoTour() {
    if (pedidoExemploTour) return pedidoExemploTour;
    try {
      const d = await api(comFonte('/api/pedidos?status=suspeita&porPagina=5', 'sintetico'));
      pedidoExemploTour = d.itens[0] ? d.itens[0].id : null;
    } catch (e) { pedidoExemploTour = null; }
    return pedidoExemploTour;
  }

  const PASSOS_TOUR = [
    { rota: 'inicio', titulo: 'Bem-vindo ao tour 👋', texto: 'Em 2 minutos você vai entender <b>para que serve</b> a plataforma e <b>como usar</b> cada tela. Use <b>Próximo</b> (ou a seta → do teclado) para avançar. Pode sair quando quiser.' },
    { rota: 'inicio', alvo: '.hero', titulo: 'Para que serve', texto: 'Uma empresa negocia preço, desconto e frete com o fornecedor. Depois chegam notas fiscais que <b>nem sempre batem</b> com o combinado. O ME ValueChain <b>confere todas as compras sozinho</b> e aponta onde a empresa pode estar pagando a mais.' },
    { rota: 'inicio', alvo: '.fluxo-area', titulo: 'O caminho de toda compra', texto: '<b>Pedido</b> (o combinado) → <b>Faturamento</b> (o cobrado) → <b>Validação</b> (um analista decide se é erro) → <b>Recuperação</b> (o dinheiro volta). Clicando em cada ícone você abre uma página explicando a etapa.' },
    { rota: 'inicio', alvo: '.nav', titulo: 'O menu', texto: 'Estas são as telas de trabalho. Vamos passar pelas principais, na ordem em que um analista usaria.' },
    { rota: 'pedidos', alvo: '.grade-kpi', titulo: '1. Pedidos: tudo o que foi comprado', texto: 'O sistema já conferiu todas as compras. Aqui você vê quantas estão <b>conformes</b> (tudo certo) e quantas têm <b>suspeita</b> de cobrança errada.' },
    { rota: 'pedidos', alvo: '.filtros', titulo: 'Encontrar uma compra', texto: 'Digite o número do pedido (ex.: <b>P000033</b>) ou o nome do fornecedor. Também dá para filtrar só as compras com suspeita ou ordenar pela <b>maior diferença</b>.' },
    { rota: 'pedidos', alvo: '.gaveta .tabela-wrap', titulo: 'Combinado × cobrado', antes: async () => { const id = await pedidoSuspeitoTour(); if (id) await detalhePedido(id); }, texto: 'Ao <b>clicar numa linha</b> da tabela, abre este painel. A primeira linha é o que diz o <b>contrato</b>; as de baixo são as <b>notas fiscais</b>. O que está <b style="color:#ffa3a3">em vermelho</b> não bate com o combinado.' },
    { rota: 'pedidos', alvo: '.gaveta .evidencia', titulo: 'A explicação do problema', antes: async () => { if (!$('.gaveta')) { const id = await pedidoSuspeitoTour(); if (id) await detalhePedido(id); } }, texto: 'O sistema explica <b>em português</b> o que encontrou e qual é o impacto financeiro. Isso ainda é uma <b>suspeita</b>: quem decide se é erro é uma pessoa, na tela de Investigações.' },
    { rota: 'pedidos?aba=fornecedores', alvo: '#tabelaForn', titulo: 'Fornecedores: quem mais erra', texto: 'Na aba <b>Fornecedores</b>, o ranking mostra quem concentra mais valor cobrado diferente do combinado e o problema mais comum de cada um. Clique numa linha para abrir a <b>ficha</b> do fornecedor, útil para renegociar ou contestar.' },
    { rota: 'investigacoes', alvo: '.grade-kpi', titulo: '2. Investigações: a fila de trabalho', texto: 'Cada problema encontrado entra numa <b>fila</b>, por ordem de chegada. Aqui você vê quantos existem, quantos esperam análise e quanto dinheiro está em jogo.' },
    { rota: 'investigacoes', alvo: '#btnProxima', titulo: 'Como trabalhar a fila', texto: 'Clique em <b>“Começar análise da fila”</b>. Abre o primeiro caso com a evidência; você escolhe o <b>motivo</b> (teclas <b>1</b> a <b>9</b>) e aperta <b>Enter</b>: o próximo caso já abre sozinho.<br>• Motivos 1–4: <b>é erro</b> (confirma);<br>• Motivos 5–9: <b>não é erro</b> (descarta);<br>• <b>→</b> pula · <b>Esc</b> sai.' },
    { rota: 'investigacoes', alvo: '[data-ordem="impacto"]', titulo: 'Priorizar o que vale mais', texto: 'Quer começar pelos casos mais caros? Clique em <b>“Maior impacto”</b>. A tabela é reordenada pelo valor, sem bagunçar a fila.' },
    { rota: 'investigacoes', alvo: '#tabelaOc', titulo: 'Todos os casos', texto: 'Também dá para clicar em <b>qualquer linha</b> para analisar um caso específico, ou <b>marcar várias</b> e decidir em lote com um motivo. A coluna <b>Situação</b> mostra o estado atual de cada caso: pendente, em análise, erro confirmado, descartado ou resolvido.' },
    { rota: 'investigacoes?aba=recuperacao', alvo: '.grade-kpi', titulo: '3. Recuperação: o dinheiro de volta', texto: 'Depois de confirmar um erro, a empresa cobra o fornecedor. Aqui ficam separados: o valor <b>apontado</b>, o <b>confirmado</b> e o <b>recuperado</b>, para ninguém confundir suspeita com perda.' },
    { rota: 'investigacoes?aba=recuperacao', alvo: '.painel:last-of-type', titulo: 'Registrar quanto voltou', texto: 'Os erros confirmados aparecem nesta lista. Clique em <b>“Registrar recuperação”</b> e informe quanto o fornecedor devolveu.' },
    { rota: 'historico', alvo: '.grade-kpi', titulo: '4. Histórico Verificável: prova de que ninguém mexeu', texto: 'Toda compra, nota, pagamento e decisão do analista fica gravada numa corrente em que <b>cada registro depende do anterior</b>. Se alguém alterar algo do passado, a corrente “quebra”.' },
    { rota: 'historico', alvo: '#btnAdulterar', titulo: 'Teste você mesmo', texto: 'Clique em <b>“Simular alteração”</b>: o sistema adultera um registro de propósito e mostra em vermelho onde foi. Depois clique em <b>“Restaurar”</b>. É a melhor demonstração para uma apresentação.' },
    { rota: 'historico?aba=blockchain', alvo: '.rede-nos', titulo: 'Blockchain: 4 participantes conferindo', texto: 'Na aba <b>Blockchain</b>, a empresa compradora, os fornecedores, a auditoria e o Mercado Eletrônico guardam <b>cada um a sua cópia</b>. Um bloco só entra com <b>3 de 4 votos</b> e assinatura digital. Lá tem o botão <b>“Iniciar demonstração guiada”</b>, que faz o passo a passo completo com você.' },
    { rota: 'historico?aba=blockchain', alvo: '#btnFraude', titulo: 'Tentar uma fraude', texto: 'Simule um participante tentando registrar um pagamento falso: os outros nós <b>recusam o bloco</b> e mostram o motivo de cada voto.' },
    { rota: 'relatorios', alvo: '.grade-kpi', titulo: '5. Relatórios: o sistema funciona?', texto: 'Na base simulada nós escondemos erros de propósito e guardamos o gabarito. Aqui você vê <b>quantos o sistema achou</b> (precisão e recall) e quão rápido ele roda com 100, 1.000, 5.000 e 10.000 compras.' },
    { rota: 'relatorios', alvo: '.pagina-cab .acoes', titulo: 'Testar com outros tamanhos', texto: 'Troque o tamanho da base (100 a 10.000 compras) ou clique em <b>“Executar benchmark”</b> para medir de novo. Em todas as telas também dá para alternar entre a base <b>simulada</b> e a <b>real (BPI 2019)</b>.' },
    { rota: 'inicio', titulo: 'Pronto! 🎉', fim: true, rotuloFim: 'Ir para Investigações', destino: '#/investigacoes', texto: 'Resumo do uso no dia a dia:<br><b>1.</b> Abra <b>Investigações</b> e analise a próxima da fila;<br><b>2.</b> confirme ou descarte;<br><b>3.</b> registre o valor recuperado.<br><br>Você pode rever este tour quando quiser em <b>“Ver como funciona”</b> ou no menu do seu avatar.' },
  ];

  const tour = { ativo: false, i: 0, el: null, passos: [], aoFim: null };

  function esperarElemento(seletor, limiteMs) {
    return new Promise((resolve) => {
      const inicio = Date.now();
      (function checar() {
        const el = $(seletor);
        if (el && el.getBoundingClientRect().width > 0) return resolve(el);
        if (Date.now() - inicio > limiteMs) return resolve(null);
        setTimeout(checar, 80);
      })();
    });
  }

  function montarTour() {
    if ($('#tourCamada')) return;
    const camada = document.createElement('div');
    camada.id = 'tourCamada';
    camada.innerHTML = `<div class="tour-bloqueio"></div><div class="tour-foco" hidden></div>
      <div class="tour-cartao" role="dialog" aria-modal="true" aria-labelledby="tourTitulo">
        <div class="tour-progresso"><i></i></div>
        <div class="tour-topo"><span class="tour-contador"></span><button class="tour-sair" aria-label="Sair do tour">Sair ✕</button></div>
        <h3 id="tourTitulo"></h3><div class="tour-texto"></div>
        <div class="tour-botoes"><button class="btn" data-tour="voltar">‹ Anterior</button><button class="btn primario" data-tour="avancar">Próximo ›</button></div>
      </div>`;
    document.body.appendChild(camada);
    prenderFoco(camada, $('[data-tour="avancar"]', camada));
    $('.tour-sair', camada).addEventListener('click', encerrarTour);
    $('[data-tour="voltar"]', camada).addEventListener('click', () => irPasso(tour.i - 1));
    $('[data-tour="avancar"]', camada).addEventListener('click', async (e) => {
      const p = tour.passos[tour.i];
      const botao = e.currentTarget;
      if (botao.disabled) return;
      if (p.acao) {
        botao.disabled = true;
        botao.textContent = 'Executando…';
        try { await p.acao(); } catch (err) { toast(err.message, 'erro'); }
        botao.disabled = false;
        if (!tour.ativo) return;
      }
      if (p.fim) { const destino = p.destino; encerrarTour(); if (destino) location.hash = destino; } else irPasso(tour.i + 1);
    });
  }

  function posicionarTour() {
    if (!tour.ativo) return;
    const foco = $('.tour-foco'), cartao = $('.tour-cartao');
    if (!foco || !cartao) return;
    const z = escalaUI();
    const vw = window.innerWidth / z, vh = window.innerHeight / z, m = 10;
    const cw = cartao.offsetWidth, ch = cartao.offsetHeight;
    const el = tour.el;
    if (!el || !document.body.contains(el)) {
      foco.hidden = true;
      cartao.style.left = Math.max(12, (vw - cw) / 2) + 'px';
      cartao.style.top = Math.max(12, (vh - ch) / 2) + 'px';
      return;
    }
    const b = el.getBoundingClientRect();
    const r = { top: b.top / z, left: b.left / z, width: b.width / z, height: b.height / z };
    const top = Math.max(4, r.top - m), left = Math.max(4, r.left - m);
    const w = Math.min(vw - left - 4, r.width + m * 2), h = Math.min(vh - top - 4, r.height + m * 2);
    foco.hidden = false;
    Object.assign(foco.style, { top: top + 'px', left: left + 'px', width: w + 'px', height: h + 'px' });
    // Cartão: abaixo, acima, ao lado ou dentro do destaque (nessa ordem).
    let ct, cl;
    if (top + h + 14 + ch < vh) { ct = top + h + 14; cl = left; }
    else if (top - 14 - ch > 0) { ct = top - 14 - ch; cl = left; }
    else if (left + w + 14 + cw < vw) { ct = top; cl = left + w + 14; }
    else if (left - 14 - cw > 0) { ct = top; cl = left - 14 - cw; }
    else { ct = vh - ch - 16; cl = vw - cw - 16; }
    cartao.style.left = Math.min(Math.max(12, cl), vw - cw - 12) + 'px';
    cartao.style.top = Math.min(Math.max(12, ct), vh - ch - 12) + 'px';
  }

  async function irPasso(i) {
    if (i < 0 || i >= tour.passos.length) return;
    tour.i = i;
    const p = tour.passos[i];
    const cartao = $('.tour-cartao');
    cartao.classList.add('carregando-passo');
    const rotaAtual = location.hash.replace(/^#\/?/, '') || 'inicio';
    const mesmaRota = p.rota && (p.rota.indexOf('?') !== -1 ? new URLSearchParams(p.rota.split('?')[1]).toString().split('&').every((par) => rotaAtual.indexOf(par) !== -1) && rotaAtual.split('?')[0] === p.rota.split('?')[0] : rotaAtual.split('?')[0] === p.rota);
    if (p.rota && !mesmaRota) {
      location.hash = '#/' + p.rota;
      await new Promise((r) => setTimeout(r, 120));
    } else if (!p.alvo || p.alvo.indexOf('.gaveta') !== 0) {
      fecharGaveta();
    }
    if (p.rota && p.rota !== 'inicio') await esperarElemento('.pagina-cab', 4000);
    if (p.antes) await p.antes();
    if (tour.i !== i) return; // usuário avançou enquanto carregava
    tour.el = p.alvo ? await esperarElemento(p.alvo, 4000) : null;
    if (tour.el) {
      tour.el.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 60));
    } else {
      window.scrollTo(0, 0);
    }
    $('.tour-contador').textContent = `Passo ${i + 1} de ${tour.passos.length}`;
    $('#tourTitulo').textContent = p.titulo;
    $('.tour-texto').innerHTML = p.texto; // textos fixos do próprio código
    $('.tour-progresso i').style.width = ((i + 1) / tour.passos.length) * 100 + '%';
    $('[data-tour="voltar"]').disabled = i === 0;
    $('[data-tour="avancar"]').textContent = p.fim ? (p.rotuloFim || 'Concluir') : p.acao ? (p.rotuloAcao || 'Fazer agora ›') : i === 0 ? 'Começar ›' : 'Próximo ›';
    $('[data-tour="avancar"]').classList.toggle('acao-tour', !!p.acao);
    cartao.classList.remove('carregando-passo');
    posicionarTour();
    $('[data-tour="avancar"]').focus({ preventScroll: true });
  }

  function iniciarTour(passos, aoFim) {
    tour.passos = Array.isArray(passos) ? passos : PASSOS_TOUR;
    tour.aoFim = typeof aoFim === 'function' ? aoFim : null;
    if (tour.passos === PASSOS_TOUR) localStorage.setItem('vc_tour_visto', '1');
    fecharMenus();
    fecharGaveta();
    $$('.modal-fundo').forEach(fecharModal);
    montarTour();
    tour.ativo = true;
    document.body.classList.add('tour-ligado');
    irPasso(0);
  }

  function encerrarTour() {
    if (tour.ativo && tour.aoFim) { const f = tour.aoFim; tour.aoFim = null; f(); }
    tour.ativo = false;
    tour.el = null;
    document.body.classList.remove('tour-ligado');
    fecharGaveta();
    const c = $('#tourCamada');
    if (c) { if (c._liberarFoco) c._liberarFoco(); c.remove(); }
  }

  window.addEventListener('resize', posicionarTour);
  window.addEventListener('scroll', posicionarTour, true);
  document.addEventListener('keydown', (e) => {
    if (!atalhosTecladoAtivos || !tour.ativo) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); $('[data-tour="avancar"]').click(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); irPasso(tour.i - 1); }
    if (e.key === 'Escape') encerrarTour();
  }, true);

  // Selos com números reais nos cards (sem mudar o desenho da referência).
  async function numerosInicio() {
    let r;
    try { r = await api(comFonte('/api/resumo')); } catch (e) { return; }
    const cards = $$('.card-acao');
    if (cards.length < 3) return;
    const selos = [
      r.filaPendentes ? `${fmtN(r.filaPendentes)} na fila` : 'Fila em dia ✓',
      `${fmtN(r.blockchain.blocos)} blocos`,
      r.recuperadoCentavos ? `${fmtCompacto(r.recuperadoCentavos)} recuperado` : `${fmtN(r.porEstado.confirmada)} para recuperar`,
    ];
    cards.forEach((c, i) => { const s = document.createElement('span'); s.className = 'selo-card'; s.textContent = selos[i]; c.appendChild(s); });
  }

  // ---------------------------------------------------------------- INVESTIGAÇÕES
  const OPCOES_POR_PAGINA = [10, 15, 25, 50, 100];
  const filtrosOc = { busca: '', categoria: '', estado: '', ordem: 'fila', pagina: 1, porPagina: 15, valorMin: '', valorMax: '', periodoInicio: '', periodoFim: '', minhas: false, selecionadas: new Set() };

  // Filtros que ficam atrás de "Mais filtros": a contagem mostra que há filtro ativo mesmo com o bloco fechado.
  function filtrosAvancadosAtivos() {
    return [filtrosOc.categoria, filtrosOc.valorMin || filtrosOc.valorMax, filtrosOc.periodoInicio || filtrosOc.periodoFim, filtrosOc.minhas].filter(Boolean).length;
  }
  function atualizarIndicadoresFiltros() {
    const n = filtrosAvancadosAtivos();
    const cont = $('#contagemFiltros');
    if (cont) { cont.firstChild.nodeValue = n; cont.hidden = !n; }
    const limpar = $('#fLimpar');
    if (limpar) limpar.hidden = !(n || filtrosOc.busca || filtrosOc.estado);
  }

  async function paginaInvestigacoes(params) {
    if (params && params.get('aba') === 'recuperacao') return paginaRecuperacao(params);
    if (params) ['busca', 'categoria', 'estado', 'ordem', 'valorMin', 'valorMax', 'periodoInicio', 'periodoFim'].forEach((k) => { if (params.get(k) !== null) filtrosOc[k] = params.get(k); });
    if (params && params.get('porPagina') !== null) { const pp = Number(params.get('porPagina')); filtrosOc.porPagina = OPCOES_POR_PAGINA.indexOf(pp) !== -1 ? pp : 15; }
    if (params && params.get('minhas') !== null) filtrosOc.minhas = params.get('minhas') === '1';
    if (params && params.get('pagina')) filtrosOc.pagina = Math.max(1, Number(params.get('pagina')) || 1);
    carregando();
    try {
      const resumo = await api(comFonte('/api/resumo'));
      estado.resumo = resumo;
      const cats = Object.keys(resumo.porCategoria).map((k) => Object.assign({ chave: k }, resumo.porCategoria[k])).sort((a, b) => b.qtd - a.qtd);
      vista.innerHTML = cabecalho('Investigações', 'Divergências entre o negociado e o faturado, numa fila por ordem de chegada. Nenhuma divergência é tratada automaticamente como fraude ou prejuízo comprovado.',
        abasInvestigacoes('fila') + seletorFonte() + `<a class="btn" href="${comFonte('/api/exportar/ocorrencias.csv')}">Exportar CSV</a><button class="btn" id="btnDesfazer" title="Desfazer última decisão: volta a sua decisão mais recente (confirmar ou descartar) para em análise. Decisões em lote não se desfazem." aria-label="Desfazer última decisão">Desfazer</button><button class="btn primario" id="btnProxima" title="Abre o próximo caso e segue para o seguinte a cada decisão">Começar análise da fila</button>`) + `
        <div class="grade-kpi">
          ${kpi('Pedidos auditados', fmtN(resumo.pedidos), fmtN(resumo.conformes) + ' conformes · ' + fmtN(resumo.suspeitos) + ' com suspeita')}
          ${kpi('Ocorrências', fmtN(resumo.ocorrencias), fmtN(resumo.filaPendentes) + ' aguardando análise', true)}
          ${kpi(estado.fonte === 'bpi' ? 'Exposição sinalizada' : 'Divergência sinalizada', fmtCompacto(resumo.sinalizadoCentavos), resumo.volumeNegociadoCentavos ? fmtPct(resumo.sinalizadoCentavos / resumo.volumeNegociadoCentavos, 2) + ' do volume ' + (estado.fonte === 'bpi' ? 'dos itens' : 'negociado') : '')}
          ${kpi('Erros confirmados', fmtN(resumo.porEstado.confirmada + resumo.porEstado.resolvida), fmtCompacto(resumo.confirmadoCentavos) + ' após análise humana')}
        </div>
        <div class="painel painel-fila">
          <h3>Ocorrências</h3><p class="desc">A priorização por maior valor não altera a ordem da fila.</p>
          <div class="filtros">
            <input class="campo campo-busca" id="fBusca" type="search" aria-label="Buscar ocorrências" placeholder="Buscar pedido, fornecedor ou tipo" value="${esc(filtrosOc.busca)}">
            <select class="campo" id="fEstado" aria-label="Filtrar por situação"><option value="">Todas as situações</option>${Object.keys(ROTULO_ESTADO).map((e) => `<option value="${e}" ${filtrosOc.estado === e ? 'selected' : ''}>${ROTULO_ESTADO[e]}</option>`).join('')}</select>
            <div class="segmentado" role="group" aria-label="Ordenar ocorrências"><button data-ordem="fila" class="${filtrosOc.ordem === 'fila' ? 'ativo' : ''}" aria-pressed="${filtrosOc.ordem === 'fila'}">Ordem da fila</button><button data-ordem="impacto" class="${filtrosOc.ordem === 'impacto' ? 'ativo' : ''}" aria-pressed="${filtrosOc.ordem === 'impacto'}">Maior impacto</button></div>
            <button class="btn-texto" id="fLimpar" type="button" hidden>Limpar filtros</button>
          </div>
          <details class="filtros-mais" id="filtrosMais" ${filtrosAvancadosAtivos() ? 'open' : ''}>
            <summary>Mais filtros <span class="contagem-filtros" id="contagemFiltros" ${filtrosAvancadosAtivos() ? '' : 'hidden'}>${filtrosAvancadosAtivos()}<span class="sr-only"> filtro(s) ativo(s)</span></span></summary>
            <div class="filtros-mais-corpo">
              <select class="campo" id="fCategoria" aria-label="Filtrar por tipo de ocorrência"><option value="">Todos os tipos</option>${cats.map((c) => `<option value="${esc(c.chave)}" ${filtrosOc.categoria === c.chave ? 'selected' : ''}>${esc(c.rotulo)}</option>`).join('')}</select>
              <fieldset class="grupo-campos"><legend>Valor</legend>
                <input class="campo campo-valor" id="fMin" type="number" min="0" step="0.01" placeholder="R$ mín." value="${esc(filtrosOc.valorMin)}" aria-label="Valor mínimo">
                <input class="campo campo-valor" id="fMax" type="number" min="0" step="0.01" placeholder="R$ máx." value="${esc(filtrosOc.valorMax)}" aria-label="Valor máximo">
              </fieldset>
              <fieldset class="grupo-campos"><legend>Detectada entre</legend>
                <input class="campo" id="fDe" type="date" value="${esc(filtrosOc.periodoInicio)}" aria-label="Detectada a partir de">
                <span class="ate" aria-hidden="true">até</span>
                <input class="campo" id="fAte" type="date" value="${esc(filtrosOc.periodoFim)}" aria-label="Detectada até">
              </fieldset>
              <button class="btn ${filtrosOc.minhas ? 'primario' : ''}" id="fMinhas" type="button" aria-pressed="${filtrosOc.minhas}" title="Somente os casos em que você é o responsável">Só as minhas</button>
            </div>
          </details>
          <p class="msg-erro" id="msgPeriodo" role="alert" hidden></p>
          <div id="barraLote"></div>
          <div id="tabelaOc"></div>
        </div>
        <div class="duas-col" style="margin-bottom:22px">
          <div class="painel"><h3>Ocorrências por tipo</h3><p class="desc">Quantidade de ocorrências por regra de auditoria.</p>
            ${graficoBarras(cats.map((c) => ({ nome: c.rotulo, valor: c.qtd, texto: fmtN(c.qtd), dica: `${c.rotulo}: ${fmtN(c.qtd)} ocorrência(s) · ${fmtDinheiro(c.valorCentavos)}` })))}
          </div>
          <div class="painel"><h3>Situação da análise</h3><p class="desc">Caminho de cada caso: aguardando → em análise → erro confirmado ou descartado → valor recuperado.</p>
            ${graficoBarras(Object.keys(ROTULO_ESTADO).map((e) => ({ nome: ROTULO_ESTADO[e], valor: resumo.porEstado[e], texto: fmtN(resumo.porEstado[e]) })))}
            <div id="proximaFila" class="proxima-fila"></div>
          </div>
        </div>
        ${notaFonte()}`;

      ligarSeletorFonte(() => { filtrosOc.pagina = 1; filtrosOc.categoria = ''; filtrosOc.selecionadas.clear(); paginaInvestigacoes(); });
      ligarAbasInvestigacoes();
      $('#btnProxima').addEventListener('click', async () => {
        try {
          const r = await api(comFonte('/api/ocorrencias/proxima'), { corpo: {} });
          atualizarSino();
          tabelaOcorrencias();
          detalheOcorrencia(r.ocorrencia.id, null, { continuo: true, contagem: 0 });
        } catch (e) { toast(e.message, e.message.indexOf('Fila vazia') === 0 ? 'ok' : 'erro'); }
      });
      // Desfazer: o servidor tira a última decisão do topo da pilha do usuário e volta o caso ao estado anterior.
      $('#btnDesfazer').addEventListener('click', async () => {
        try {
          const r = await api(comFonte('/api/ocorrencias/desfazer'), { corpo: {} });
          toast(`Decisão desfeita: o pedido ${r.ocorrencia.pedidoId} voltou para "${ROTULO_ESTADO[r.ocorrencia.estado]}".${r.aviso ? ' ' + r.aviso : ''}`, 'ok');
          atualizarSino();
          paginaInvestigacoes();
        } catch (e) { toast(e.message, 'erro'); }
      });
      $('#fBusca').addEventListener('input', debounce((e) => { filtrosOc.busca = e.target.value; filtrosOc.pagina = 1; tabelaOcorrencias(true); }, 250));
      $('#fCategoria').addEventListener('change', (e) => { filtrosOc.categoria = e.target.value; filtrosOc.pagina = 1; tabelaOcorrencias(true); });
      $('#fMinhas').addEventListener('click', (e) => { filtrosOc.minhas = !filtrosOc.minhas; e.currentTarget.classList.toggle('primario', filtrosOc.minhas); e.currentTarget.setAttribute('aria-pressed', filtrosOc.minhas); filtrosOc.pagina = 1; tabelaOcorrencias(true); });
      ['fMin', 'fMax'].forEach((idc) => $('#' + idc).addEventListener('input', debounce((e) => { filtrosOc[idc === 'fMin' ? 'valorMin' : 'valorMax'] = e.target.value; filtrosOc.pagina = 1; tabelaOcorrencias(true); }, 350)));
      $('#fEstado').addEventListener('change', (e) => { filtrosOc.estado = e.target.value; filtrosOc.pagina = 1; tabelaOcorrencias(true); });
      // Período: só é aplicado quando válido (início não pode ser depois do fim); caso contrário, avisa e mantém a lista atual.
      ['fDe', 'fAte'].forEach((idc) => $('#' + idc).addEventListener('change', () => {
        const ini = $('#fDe').value, fim = $('#fAte').value;
        const msg = $('#msgPeriodo');
        const invalido = Boolean(ini && fim && ini > fim);
        ['fDe', 'fAte'].forEach((c) => {
          const campo = $('#' + c);
          campo.setAttribute('aria-invalid', String(invalido));
          if (invalido) campo.setAttribute('aria-describedby', 'msgPeriodo'); else campo.removeAttribute('aria-describedby');
        });
        if (invalido) { msg.textContent = 'Período inválido: a data inicial é posterior à data final.'; msg.hidden = false; return; }
        msg.hidden = true;
        filtrosOc.periodoInicio = ini; filtrosOc.periodoFim = fim; filtrosOc.pagina = 1; tabelaOcorrencias(true);
      }));
      $('#fLimpar').addEventListener('click', () => {
        Object.assign(filtrosOc, { busca: '', categoria: '', estado: '', valorMin: '', valorMax: '', periodoInicio: '', periodoFim: '', minhas: false, pagina: 1 });
        filtrosOc.selecionadas.clear();
        anunciar('Filtros removidos.');
        paginaInvestigacoes();
      });
      $$('[data-ordem]').forEach((b) => b.addEventListener('click', () => {
        filtrosOc.ordem = b.dataset.ordem; filtrosOc.pagina = 1;
        $$('[data-ordem]').forEach((x) => { const ativo = x === b; x.classList.toggle('ativo', ativo); x.setAttribute('aria-pressed', String(ativo)); });
        tabelaOcorrencias(true);
      }));
      await tabelaOcorrencias();
      if (params && params.get('id')) detalheOcorrencia(params.get('id'));
    } catch (e) { falha(e); }
  }

  async function desenharBarraLote() {
    const alvo = $('#barraLote');
    if (!alvo) return;
    const n = filtrosOc.selecionadas.size;
    if (!n) { alvo.innerHTML = ''; return; }
    const m = await carregarMotivos();
    alvo.innerHTML = `<div class="barra-lote" role="region" aria-label="Ações em lote"><b>${fmtN(n)} selecionada(s)</b>
      <select class="campo" id="loteMotivo" aria-label="Decisão e motivo">
        <option value="">Escolha a decisão e o motivo…</option>
        <optgroup label="Confirmar erro">${Object.keys(m.confirmada).map((k) => `<option value="confirmada:${k}">${esc(m.confirmada[k])}</option>`).join('')}</optgroup>
        <optgroup label="Descartar">${Object.keys(m.descartada).map((k) => `<option value="descartada:${k}">${esc(m.descartada[k])}</option>`).join('')}</optgroup>
      </select>
      <button class="btn primario" id="loteAplicar">Aplicar às selecionadas</button>
      <button class="btn" id="loteLimpar">Limpar seleção</button></div>`;
    $('#loteLimpar').addEventListener('click', () => { filtrosOc.selecionadas.clear(); tabelaOcorrencias(); });
    $('#loteAplicar').addEventListener('click', async (e) => {
      const v = $('#loteMotivo').value;
      if (!v) { toast('Escolha a decisão e o motivo.', 'erro'); return; }
      const [para, motivo] = v.split(':');
      const ids = Array.from(filtrosOc.selecionadas);
      e.target.disabled = true;
      try {
        // Confirmar exige passar por "em análise"; quem já está em análise apenas ignora esse passo.
        if (para === 'confirmada') await api(comFonte('/api/ocorrencias/lote'), { corpo: { ids, estado: 'em_analise' } }).catch(() => null);
        const r = await api(comFonte('/api/ocorrencias/lote'), { corpo: { ids, estado: para, motivo } });
        toast(`${fmtN(r.ok)} caso(s) ${para === 'confirmada' ? 'confirmados' : 'descartados'}${r.falhas.length ? ` · ${r.falhas.length} não puderam mudar (${r.falhas[0].erro})` : ''}.`, r.falhas.length ? 'erro' : 'ok');
        filtrosOc.selecionadas.clear();
        atualizarSino();
        paginaInvestigacoes();
      } catch (err) { toast(err.message, 'erro'); e.target.disabled = false; }
    });
  }

  async function tabelaOcorrencias(anunciarResultados) {
    const alvo = $('#tabelaOc');
    if (!alvo) return;
    atualizarIndicadoresFiltros();
    const qs = new URLSearchParams({ busca: filtrosOc.busca, categoria: filtrosOc.categoria, estado: filtrosOc.estado, ordem: filtrosOc.ordem, pagina: filtrosOc.pagina, porPagina: filtrosOc.porPagina, valorMin: filtrosOc.valorMin, valorMax: filtrosOc.valorMax, periodoInicio: filtrosOc.periodoInicio, periodoFim: filtrosOc.periodoFim, minhas: filtrosOc.minhas ? '1' : '' });
    sincronizarURL('investigacoes', { busca: filtrosOc.busca, categoria: filtrosOc.categoria, estado: filtrosOc.estado, ordem: filtrosOc.ordem === 'fila' ? '' : filtrosOc.ordem, valorMin: filtrosOc.valorMin, valorMax: filtrosOc.valorMax, periodoInicio: filtrosOc.periodoInicio, periodoFim: filtrosOc.periodoFim, minhas: filtrosOc.minhas, porPagina: filtrosOc.porPagina === 15 ? '' : filtrosOc.porPagina, pagina: filtrosOc.pagina });
    const d = await api(comFonte('/api/ocorrencias?' + qs));
    if (anunciarResultados) anunciar(d.total === 1 ? '1 ocorrência encontrada.' : `${fmtN(d.total)} ocorrências encontradas.`);
    const prox = $('#proximaFila');
    if (prox) {
      prox.innerHTML = d.proxima
        ? `<div class="alerta info">Próximo caso da fila: <b>${esc(d.proxima.rotulo)}</b> no pedido <b>${esc(d.proxima.pedidoId)}</b> · ${fmtDinheiro(d.proxima.valorCentavos)}</div>`
        : '<div class="alerta ok">Fila vazia: todas as ocorrências já foram encaminhadas.</div>';
    }
    const notaFaixa = (filtrosOc.valorMin || filtrosOc.valorMax) ? `<p class="nota-fonte sem-topo">Faixa de valor resolvida por uma <b>árvore binária de busca</b> (altura ${fmtN(d.alturaArvore)}), sem percorrer todas as ocorrências.</p>` : '';
    if (!d.itens.length) { alvo.innerHTML = notaFaixa + '<div class="vazio">Nenhuma ocorrência com esses filtros.</div>'; return; }
    alvo.innerHTML = notaFaixa + `<div class="tabela-wrap"><table>
      <thead><tr><th class="col-sel"><input type="checkbox" id="selPagina" aria-label="Selecionar todos desta página"></th><th>Fila</th><th>Pedido</th><th>Tipo</th><th class="num">${estado.fonte === 'bpi' ? 'Exposição' : 'Valor'}</th><th>Situação</th><th>Detectada</th><th>Responsável</th><th>Evidência</th></tr></thead>
      <tbody>${d.itens.map((o) => `<tr class="${filtrosOc.selecionadas.has(o.id) ? 'selecionada' : ''}">
        <td class="col-sel"><input type="checkbox" data-sel="${esc(o.id)}" ${filtrosOc.selecionadas.has(o.id) ? 'checked' : ''} ${o.estado === 'resolvida' ? 'disabled' : ''} aria-label="Selecionar ${esc(o.pedidoId)}"></td>
        <td class="num">${o.posicaoFila ? '#' + fmtN(o.posicaoFila) : '—'}</td>
        <td class="mono"><button class="tabela-acao" data-oc="${esc(o.id)}" aria-label="Abrir ocorrência do pedido ${esc(o.pedidoId)}">${esc(o.pedidoId)}</button></td>
        <td>${selo('cat', o.rotulo)}</td>
        <td class="num">${fmtDinheiro(o.valorCentavos)}</td>
        <td>${seloEstado(o.estado)}</td>
        <td>${fmtData(o.detectadaEm)}</td>
        <td>${esc(nomeCurto(o.responsavel))}</td>
        <td class="col-evidencia" title="${esc(o.evidencia)}">${esc(o.evidencia)}</td>
      </tr>`).join('')}</tbody></table></div>` + paginacao(d, (p) => { filtrosOc.pagina = p; tabelaOcorrencias(true); }, { opcoes: OPCOES_POR_PAGINA, aoMudar: (n) => { filtrosOc.porPagina = n; filtrosOc.pagina = 1; tabelaOcorrencias(true); } });
    $$('[data-sel]', alvo).forEach((cb) => {
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => { if (cb.checked) filtrosOc.selecionadas.add(cb.dataset.sel); else filtrosOc.selecionadas.delete(cb.dataset.sel); cb.closest('tr').classList.toggle('selecionada', cb.checked); desenharBarraLote(); });
    });
    $('#selPagina', alvo).addEventListener('change', (e) => { $$('[data-sel]:not(:disabled)', alvo).forEach((cb) => { cb.checked = e.target.checked; cb.dispatchEvent(new Event('change')); }); });
    desenharBarraLote();
    $$('[data-oc]', alvo).forEach((botao) => botao.addEventListener('click', () => detalheOcorrencia(botao.dataset.oc)));
  }

  // ---------- motivos padronizados e decisão (gaveta) ----------
  let motivosCache = null;
  async function carregarMotivos() {
    if (!motivosCache) motivosCache = await api('/api/motivos');
    return motivosCache;
  }
  const nomeCurto = (email) => (email ? String(email).split('@')[0] : '—');

  // Remove o atalho de teclado da gaveta anterior, se houver.
  let teclasGaveta = null;
  function soltarTeclasGaveta() { if (teclasGaveta) { document.removeEventListener('keydown', teclasGaveta); teclasGaveta = null; } }

  function atualizarFundo() {
    const h = location.hash;
    if (h.indexOf('#/investigacoes') === 0) {
      if (h.indexOf('aba=recuperacao') !== -1) paginaRecuperacao(); else tabelaOcorrencias();
    } else if (h.indexOf('#/recuperacao') === 0) paginaRecuperacao();
  }

  // opcoes.continuo: ao decidir, abre automaticamente o próximo caso da fila.
  async function detalheOcorrencia(id, aoAtualizar, opcoes) {
    opcoes = opcoes || {};
    let o, motivos;
    try { [o, motivos] = await Promise.all([api(comFonte('/api/ocorrencias/' + encodeURIComponent(id))), carregarMotivos()]); } catch (e) { toast(e.message, 'erro'); return; }
    const decidindo = o.estado === 'pendente' || o.estado === 'em_analise';
    const chips = [];
    if (decidindo) {
      Object.keys(motivos.confirmada).forEach((k) => chips.push({ estado: 'confirmada', motivo: k, rotulo: motivos.confirmada[k] }));
      Object.keys(motivos.descartada).forEach((k) => chips.push({ estado: 'descartada', motivo: k, rotulo: motivos.descartada[k] }));
    } else if (o.estado === 'confirmada') {
      Object.keys(motivos.resolvida).forEach((k) => chips.push({ estado: 'resolvida', motivo: k, rotulo: motivos.resolvida[k] }));
    }
    const chip = (c, i) => `<button type="button" class="chip-motivo ${c.estado}" data-chip="${i}" aria-pressed="false"><kbd>${i + 1}</kbd>${esc(c.rotulo)}</button>`;
    const grupo = (titulo, est) => {
      const lista = chips.map((c, i) => [c, i]).filter(([c]) => c.estado === est);
      return lista.length ? `<div class="grupo-motivo"><div class="grupo-titulo ${est}">${titulo}</div><div class="chips">${lista.map(([c, i]) => chip(c, i)).join('')}</div></div>` : '';
    };
    // O selo do nível só aparece quando diz algo diferente da situação (evita "Erro confirmado" duas vezes).
    const rotuloNivel = o.nivel === 'erro_confirmado' ? 'Erro confirmado' : o.nivel === 'descartada' ? 'Descartada' : 'Inconsistência suspeita';
    const cabContinuo = opcoes.continuo ? `<div class="modo-continuo">⚡ <b>Análise contínua</b> · ${fmtN(opcoes.contagem || 0)} decidida(s) nesta sessão<br><span>Atalhos: <kbd>1</kbd>–<kbd>${chips.length || 9}</kbd> escolhe o motivo · <kbd>Enter</kbd> aplica · <kbd>→</kbd> pula · <kbd>Esc</kbd> sai</span></div>` : '';
    const g = abrirGaveta(`${cabContinuo}
      <div style="color:var(--texto-2);font-size:14px">Ocorrência</div>
      <h2>${esc(o.rotulo)}</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 18px">${seloEstado(o.estado)} ${rotuloNivel !== ROTULO_ESTADO[o.estado] ? selo(o.nivel, rotuloNivel) : ''}${o.rotuloMotivo ? selo('cat', o.rotuloMotivo) : ''}</div>
      <dl class="lista-def">
        <dt>Pedido</dt><dd><a href="#" data-ver-pedido="${esc(o.pedidoId)}" class="mono">${esc(o.pedidoId)}</a></dd>
        <dt>Fornecedor</dt><dd><a href="#/pedidos?aba=fornecedores&id=${encodeURIComponent(o.fornecedorId)}" class="mono">${esc(o.fornecedorId)}</a></dd>
        <dt>${estado.fonte === 'bpi' ? 'Exposição (anonimizada)' : 'Valor da divergência'}</dt><dd><b>${fmtDinheiro(o.valorCentavos)}</b></dd>
        <dt>Detectada em</dt><dd>${fmtData(o.detectadaEm)}</dd>
        <dt>Responsável</dt><dd>${esc(nomeCurto(o.responsavel))}</dd>
        ${o.valorRecuperadoCentavos ? `<dt>Valor recuperado</dt><dd>${fmtDinheiro(o.valorRecuperadoCentavos)}</dd>` : ''}
      </dl>
      <h4>Evidência</h4><div class="evidencia">${esc(o.evidencia)}</div>
      ${decidindo ? `<h4>Sua decisão</h4>
        ${grupo('É erro do fornecedor: confirmar', 'confirmada')}
        ${grupo('Não é um erro confirmado: descartar', 'descartada')}` : ''}
      ${o.estado === 'confirmada' ? `<h4>Registrar recuperação</h4>
        <label class="rotulo-campo" for="valorRec">Valor recuperado (simulado)</label><input class="campo" id="valorRec" type="number" min="0" step="0.01" value="${(o.valorCentavos / 100).toFixed(2)}">
        ${grupo('Como o valor voltou', 'resolvida')}` : ''}
      ${o.estado === 'confirmada' || o.estado === 'resolvida' ? `<div class="acoes" style="margin-top:10px"><a class="btn" href="/contestacao.html?id=${encodeURIComponent(o.id)}&fonte=${estado.fonte}" target="_blank" rel="noopener">📄 Gerar contestação ao fornecedor</a></div>` : ''}
      ${chips.length || o.estado !== 'resolvida' ? `<textarea class="campo" id="notaOc" rows="2" placeholder="Nota (opcional, fica registrada no histórico verificável)" style="width:100%;height:auto;padding:10px 12px;margin-top:12px"></textarea>` : ''}
      <div class="acoes" style="margin-top:12px">
        ${chips.length ? '<button class="btn primario" id="btnAplicar" disabled>Escolha um motivo</button>' : ''}
        ${o.estado === 'em_analise' ? '<button class="btn" id="btnPular" title="Devolve à fila (vai para o fim)">Pular → </button>' : ''}
        ${o.estado === 'pendente' && opcoes.continuo ? '<button class="btn" id="btnPular">Pular →</button>' : ''}
        ${o.estado === 'confirmada' || o.estado === 'descartada' ? '<button class="btn pequeno" id="btnReabrir">Reabrir análise</button>' : ''}
      </div>
      ${o.estado === 'resolvida' ? '<div class="alerta ok" style="margin-top:18px">Ocorrência resolvida. Nenhuma ação pendente.</div>' : ''}
      <h4>Trilha de decisões</h4>
      ${o.historicoEstados.length ? `<ul class="linha-tempo">${o.historicoEstados.map((h) => `<li><b>${esc(ROTULO_ESTADO[h.de])} → ${esc(ROTULO_ESTADO[h.para])}</b>${h.motivo ? ' · ' + esc((motivos[h.para] || {})[h.motivo] || h.motivo) : ''}<br><span style="color:var(--texto-2)">${esc(fmtDataHora(h.data))} · ${esc(nomeCurto(h.usuario))}${h.nota ? ' · “' + esc(h.nota) + '”' : ''}</span></li>`).join('')}</ul>` : '<div class="vazio" style="padding:10px;text-align:left">Ainda não analisada.</div>'}
    `);

    let escolhido = null;
    function escolher(i) {
      if (!chips[i]) return;
      escolhido = chips[i];
      $$('[data-chip]', g).forEach((b) => { const sel = Number(b.dataset.chip) === i; b.classList.toggle('ativo', sel); b.setAttribute('aria-pressed', sel); });
      const ba = $('#btnAplicar', g);
      ba.disabled = false;
      ba.textContent = (escolhido.estado === 'confirmada' ? 'Confirmar erro' : escolhido.estado === 'descartada' ? 'Descartar' : 'Registrar recuperação') + ' ⏎';
      ba.className = 'btn ' + (escolhido.estado === 'confirmada' ? 'perigo-cheio' : escolhido.estado === 'descartada' ? 'primario' : 'sucesso-cheio');
    }
    $$('[data-chip]', g).forEach((b) => b.addEventListener('click', () => escolher(Number(b.dataset.chip))));

    async function transicao(para, extra) {
      return api(comFonte('/api/ocorrencias/' + encodeURIComponent(o.id) + '/estado'), { corpo: Object.assign({ estado: para, nota: $('#notaOc', g) ? $('#notaOc', g).value : '' }, extra || {}) });
    }
    async function seguir(msg, decidiu) {
      toast(msg, 'ok');
      atualizarSino();
      if (opcoes.continuo) {
        try {
          const r = await api(comFonte('/api/ocorrencias/proxima'), { corpo: {} });
          detalheOcorrencia(r.ocorrencia.id, aoAtualizar, { continuo: true, contagem: (opcoes.contagem || 0) + (decidiu === false ? 0 : 1) });
        } catch (e) { fecharGaveta(); toast('Fila vazia: não há mais casos pendentes. 🎉', 'ok'); }
        atualizarFundo();
        return;
      }
      fecharGaveta();
      if (aoAtualizar) aoAtualizar(); else atualizarFundo();
    }
    let ocupado = false;
    async function aplicar() {
      if (!escolhido || ocupado) return;
      ocupado = true;
      try {
        if (escolhido.estado === 'confirmada' && o.estado === 'pendente') await transicao('em_analise');
        const extra = { motivo: escolhido.motivo };
        if (escolhido.estado === 'resolvida') extra.valorRecuperadoCentavos = Math.round(Number($('#valorRec', g).value) * 100);
        await transicao(escolhido.estado, extra);
        await seguir(escolhido.estado === 'confirmada' ? 'Erro confirmado: ' + escolhido.rotulo + '.' : escolhido.estado === 'descartada' ? 'Descartada: ' + escolhido.rotulo + '.' : 'Recuperação registrada.');
      } catch (e) { toast(e.message, 'erro'); ocupado = false; }
    }
    async function pular() {
      if (ocupado) return;
      ocupado = true;
      try {
        if (o.estado === 'em_analise') await transicao('pendente', { nota: 'Pulada na análise (volta ao fim da fila).' });
        await seguir('Caso devolvido ao fim da fila.', false);
      } catch (e) { toast(e.message, 'erro'); ocupado = false; }
    }
    if ($('#btnAplicar', g)) $('#btnAplicar', g).addEventListener('click', aplicar);
    if ($('#btnPular', g)) $('#btnPular', g).addEventListener('click', pular);
    if ($('#btnReabrir', g)) $('#btnReabrir', g).addEventListener('click', async () => { try { await transicao('em_analise'); detalheOcorrencia(o.id, aoAtualizar); atualizarFundo(); } catch (e) { toast(e.message, 'erro'); } });
    $('[data-ver-pedido]', g).addEventListener('click', (e) => { e.preventDefault(); soltarTeclasGaveta(); detalhePedido(o.pedidoId); });

    // Atalhos de teclado (ignorados enquanto se digita a nota ou o valor).
    soltarTeclasGaveta();
    teclasGaveta = (e) => {
      if (!document.body.contains(g) || tour.ativo) return soltarTeclasGaveta();
      if (!atalhosTecladoAtivos) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'textarea' || tag === 'input' || tag === 'select') return;
      if (/^[1-9]$/.test(e.key)) { e.preventDefault(); escolher(Number(e.key) - 1); }
      else if (e.key === 'Enter' && escolhido) { e.preventDefault(); aplicar(); }
      else if (e.key === 'ArrowRight' && $('#btnPular', g)) { e.preventDefault(); pular(); }
    };
    document.addEventListener('keydown', teclasGaveta);
  }

  // ---------------------------------------------------------------- PEDIDOS
  const filtrosPed = { busca: '', status: '', categoria: '', ordem: '', pagina: 1 };

  async function paginaPedidos(params) {
    if (params && params.get('aba') === 'fornecedores') return paginaFornecedores(params);
    if (params) ['busca', 'status', 'categoria'].forEach((k) => { if (params.get(k) !== null) filtrosPed[k] = params.get(k); });
    if (params && params.get('pagina')) filtrosPed.pagina = Math.max(1, Number(params.get('pagina')) || 1);
    if (params && params.get('ordem')) filtrosPed.ordem = params.get('ordem');
    carregando();
    try {
      const resumo = await api(comFonte('/api/resumo'));
      estado.resumo = resumo;
      const cats = Object.keys(resumo.porCategoria).map((k) => ({ chave: k, rotulo: resumo.porCategoria[k].rotulo }));
      vista.innerHTML = cabecalho('Pedidos', estado.fonte === 'bpi' ? 'Itens de pedido do log real BPI 2019, com seus eventos de compra, recebimento, faturamento e compensação.' : 'Pedidos de compra com o comparativo entre condições negociadas e valores faturados.', abasPedidos('pedidos') + seletorFonte()) + `
        <div class="grade-kpi">
          ${kpi(estado.fonte === 'bpi' ? 'Itens de pedido' : 'Pedidos', fmtN(resumo.pedidos), estado.fonte === 'bpi' ? 'amostra reproduzível (semente 2019)' : 'base sintética · semente fixa')}
          ${kpi('Conformes', fmtN(resumo.conformes), fmtPct(resumo.conformes / resumo.pedidos) + ' da base')}
          ${kpi('Com inconsistência suspeita', fmtN(resumo.suspeitos), fmtPct(resumo.suspeitos / resumo.pedidos) + ' da base', true)}
          ${estado.fonte === 'bpi'
            ? kpi('Valor dos itens', fmtCompacto(resumo.volumeNegociadoCentavos), 'EUR anonimizado')
            : kpi('Negociado × faturado', fmtCompacto(resumo.volumeNegociadoCentavos), 'faturado: ' + fmtCompacto(resumo.volumeFaturadoCentavos))}
        </div>
        <div class="painel">
          <div class="filtros">
            <input class="campo" id="pBusca" type="search" aria-label="Buscar pedidos" placeholder="Número do pedido ou nome do fornecedor" value="${esc(filtrosPed.busca)}" style="flex:1;min-width:240px">
            <select class="campo" id="pStatus" aria-label="Filtrar pedidos por situação"><option value="">Todas as situações</option><option value="conforme" ${filtrosPed.status === 'conforme' ? 'selected' : ''}>Conforme</option><option value="suspeita" ${filtrosPed.status === 'suspeita' ? 'selected' : ''}>Inconsistência suspeita</option></select>
            <select class="campo" id="pCategoria" aria-label="Filtrar pedidos por tipo"><option value="">Qualquer tipo</option>${cats.map((c) => `<option value="${esc(c.chave)}" ${filtrosPed.categoria === c.chave ? 'selected' : ''}>${esc(c.rotulo)}</option>`).join('')}</select>
            <select class="campo" id="pOrdem" aria-label="Ordenar pedidos"><option value="">Ordem de registro</option><option value="divergencia" ${filtrosPed.ordem === 'divergencia' ? 'selected' : ''}>Maior divergência</option></select>
          </div>
          <div id="tabelaPed"></div>
        </div>${notaFonte()}`;
      ligarSeletorFonte(() => { filtrosPed.pagina = 1; filtrosPed.categoria = ''; paginaPedidos(); });
      ligarAbasPedidos();
      $('#pBusca').addEventListener('input', debounce((e) => { filtrosPed.busca = e.target.value; filtrosPed.pagina = 1; tabelaPedidos(true); }, 250));
      $('#pStatus').addEventListener('change', (e) => { filtrosPed.status = e.target.value; filtrosPed.pagina = 1; tabelaPedidos(true); });
      $('#pCategoria').addEventListener('change', (e) => { filtrosPed.categoria = e.target.value; filtrosPed.pagina = 1; tabelaPedidos(true); });
      $('#pOrdem').addEventListener('change', (e) => { filtrosPed.ordem = e.target.value; filtrosPed.pagina = 1; tabelaPedidos(true); });
      await tabelaPedidos();
      if (params && params.get('id')) detalhePedido(params.get('id'));
    } catch (e) { falha(e); }
  }

  async function tabelaPedidos(anunciarResultados) {
    const alvo = $('#tabelaPed');
    if (!alvo) return;
    const qs = new URLSearchParams({ busca: filtrosPed.busca, status: filtrosPed.status, categoria: filtrosPed.categoria, ordem: filtrosPed.ordem, pagina: filtrosPed.pagina, porPagina: 15 });
    sincronizarURL('pedidos', { busca: filtrosPed.busca, status: filtrosPed.status, categoria: filtrosPed.categoria, ordem: filtrosPed.ordem, pagina: filtrosPed.pagina });
    const d = await api(comFonte('/api/pedidos?' + qs));
    if (anunciarResultados) anunciar(d.total === 1 ? '1 pedido encontrado.' : `${fmtN(d.total)} pedidos encontrados.`);
    if (!d.itens.length) { alvo.innerHTML = '<div class="vazio">Nenhum pedido encontrado.</div>'; return; }
    const bpi = estado.fonte === 'bpi';
    alvo.innerHTML = `<div class="tabela-wrap"><table>
      <thead><tr><th>Pedido</th><th>Data</th><th>Fornecedor</th><th>${bpi ? 'Área de gasto' : 'Categoria'}</th>${bpi ? '<th class="num">Eventos</th><th class="num">Valor do item</th>' : '<th class="num">Qtd.</th><th class="num">Negociado</th><th class="num">Faturado</th>'}<th class="num">${bpi ? 'Exposição' : 'Divergência'}</th><th>Situação</th></tr></thead>
      <tbody>${d.itens.map((p) => `<tr>
        <td class="mono"><button class="tabela-acao" data-ped="${esc(p.id)}" aria-label="Abrir detalhes do pedido ${esc(p.id)}">${esc(p.id)}</button></td><td>${fmtData(p.data)}</td><td>${esc(p.fornecedor)}</td><td>${esc(p.categoria)}</td>
        ${bpi ? `<td class="num">${fmtN(p.eventos)}</td><td class="num">${fmtDinheiro(p.esperadoCentavos)}</td>` : `<td class="num">${fmtN(p.quantidade)}</td><td class="num">${fmtDinheiro(p.esperadoCentavos)}</td><td class="num">${fmtDinheiro(p.faturadoCentavos)}</td>`}
        <td class="num" style="color:${p.divergenciaCentavos > 0 ? '#f0c977' : 'var(--texto-3)'}">${p.divergenciaCentavos > 0 ? fmtDinheiro(p.divergenciaCentavos) : '—'}</td>
        <td>${selo(p.status, ROTULO_STATUS[p.status])}</td></tr>`).join('')}</tbody></table></div>` + paginacao(d, (pg) => { filtrosPed.pagina = pg; tabelaPedidos(true); });
    $$('[data-ped]', alvo).forEach((botao) => botao.addEventListener('click', () => detalhePedido(botao.dataset.ped)));
  }

  function blocoIntegridade(integ) {
    return integ.valido
      ? `<div class="alerta ok">✓ Nenhum registro deste pedido foi alterado: ${fmtN(integ.verificados)} registro(s) conferidos <span style="color:var(--texto-3)">(verificação recursiva, SHA-256)</span>.</div>`
      : `<div class="alerta erro"><b>Alteração detectada.</b> ${esc(integ.mensagem)}</div>`;
  }

  function linhaTempoEventos(eventos, integ) {
    return `<ul class="linha-tempo">${eventos.map((e) => `<li class="${!integ.valido && integ.indice === e.indice ? 'falha' : ''}"><b>${esc(rotuloEvento(e.tipo))}</b> · ${esc(fmtData(e.data))} <span class="mono" style="color:var(--texto-3)">#${e.indice}</span><br><span class="hash mono">${esc(e.hash.slice(0, 32))}…</span></li>`).join('')}</ul>`;
  }

  async function detalhePedido(id) {
    let d;
    try { d = await api(comFonte('/api/pedidos/' + encodeURIComponent(id))); } catch (e) { toast(e.message, 'erro'); return; }
    const l = d.linha;
    let corpo;
    if (d.caso) {
      const c = d.caso;
      corpo = `<dl class="lista-def">
        <dt>Documento / item</dt><dd class="mono">${esc(c.documento)} / ${esc(c.item)}</dd>
        <dt>Fornecedor</dt><dd>${esc(c.fornecedorNome)} <span class="mono" style="color:var(--texto-3)">${esc(c.fornecedorId)}</span></dd>
        <dt>Empresa compradora</dt><dd class="mono">${esc(c.compradorId)}</dd>
        <dt>Área / subárea</dt><dd>${esc(c.areaGasto)} / ${esc(c.subAreaGasto)}</dd>
        <dt>Tipo de documento</dt><dd>${esc(c.tipoDocumento)}</dd>
        <dt>Categoria do item</dt><dd>${esc(c.categoriaItem)}</dd>
        <dt>Valor do item</dt><dd>${fmtDinheiro(c.valorCentavos)} <span style="color:var(--texto-3)">(anonimizado)</span></dd>
      </dl>
      <h4>Eventos do processo (${fmtN(c.eventos.length)})</h4>
      <div class="tabela-wrap"><table><thead><tr><th>Data</th><th>Atividade</th><th>Usuário</th><th class="num">Valor acumulado*</th></tr></thead>
      <tbody>${c.eventos.map((e) => `<tr><td>${esc(fmtDataHora(e.data))}</td><td>${esc(e.atividade)}</td><td class="mono">${esc(e.usuario)}</td><td class="num">${fmtDinheiro(e.valorCentavos)}</td></tr>`).join('')}</tbody></table></div>`;
    } else {
      const p = d.pedido, v = d.vigente;
      corpo = `<dl class="lista-def">
        <dt>Fornecedor</dt><dd><a href="#/pedidos?aba=fornecedores&id=${encodeURIComponent(d.fornecedor.id)}">${esc(d.fornecedor.nome)}</a> · ${esc(d.fornecedor.uf)}</dd>
        <dt>Comprador</dt><dd>${esc(d.comprador.nome)}</dd>
        <dt>Produto</dt><dd>${esc(d.produto.nome)}</dd>
        <dt>Contrato / versão</dt><dd class="mono">${esc(d.contrato.id)} v${v.versao} <span style="color:var(--texto-3)">(vigente desde ${fmtData(v.inicio)}; ${d.contrato.versoes.length} versão(ões))</span></dd>
        <dt>Data do pedido</dt><dd>${fmtData(p.dataPedido)}</dd>
        <dt>Quantidade pedida</dt><dd>${fmtN(p.quantidade)} un.</dd>
      </dl>
      <h4>Negociado × faturado</h4>
      <div class="tabela-wrap"><table><thead><tr><th>Documento</th><th class="num">Qtd.</th><th class="num">Preço unit.</th><th class="num">Desconto</th><th class="num">Frete</th><th class="num">Total</th></tr></thead><tbody>
        <tr style="background:rgba(163,110,234,.06)"><td><b>Contrato (v${v.versao})</b></td><td class="num">${fmtN(p.quantidade)}</td><td class="num">${fmtDinheiro(v.precoUnit)}</td><td class="num">${v.descontoPct}%</td><td class="num">${fmtDinheiro(v.freteCentavos)}</td><td class="num"><b>${fmtDinheiro(l.esperadoCentavos)}</b></td></tr>
        ${p.faturas.map((f) => `<tr><td class="mono">${esc(f.id)}${f.reprocessado ? ' <span class="selo descartada">reprocessado (ignorado)</span>' : ''}</td><td class="num" style="${f.quantidade > p.quantidade ? 'color:#ffa3a3' : ''}">${fmtN(f.quantidade)}</td><td class="num" style="${f.precoUnit > v.precoUnit ? 'color:#ffa3a3' : ''}">${fmtDinheiro(f.precoUnit)}</td><td class="num" style="${f.descontoPct < v.descontoPct ? 'color:#ffa3a3' : ''}">${f.descontoPct}%</td><td class="num">${fmtDinheiro(f.freteCentavos)}</td><td class="num">${fmtDinheiro(f.total)}</td></tr>`).join('')}
      </tbody></table></div>
      <h4>Recebimentos e pagamentos</h4>
      <div class="tabela-wrap"><table><thead><tr><th>Registro</th><th>Data</th><th>Referência</th><th class="num">Qtd. / valor</th></tr></thead><tbody>
        ${p.recebimentos.map((r) => `<tr><td class="mono">${esc(r.id)} · recebimento</td><td>${fmtData(r.data)}</td><td>—</td><td class="num">${fmtN(r.quantidade)} un.</td></tr>`).join('')}
        ${p.pagamentos.map((g) => `<tr><td class="mono">${esc(g.id)} · pagamento</td><td>${fmtData(g.data)}</td><td class="mono">${esc(g.faturaId)}</td><td class="num">${fmtDinheiro(g.valor)}</td></tr>`).join('')}
      </tbody></table></div>
      ${p.excecoes.length ? `<div class="alerta info" style="margin-top:12px">Exceção autorizada: ${p.excecoes.map((e) => esc(e.tipo.replace('_', ' ')) + ' de ' + fmtDinheiro(e.valorCentavos) + ' (' + esc(e.autorizacao) + ')').join('; ')}.</div>` : ''}`;
    }
    const g = abrirGaveta(`
      <div style="color:var(--texto-2);font-size:14px">${d.caso ? 'Item de pedido · BPI 2019' : 'Pedido de compra · sintético'}</div>
      <h2 class="mono" style="font-size:24px">${esc(l.id)}</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 18px">${selo(l.status, ROTULO_STATUS[l.status])}${l.divergenciaCentavos ? selo('cat', (d.caso ? 'Exposição ' : 'Divergência ') + fmtDinheiro(l.divergenciaCentavos)) : ''}</div>
      ${corpo}
      <h4>Ocorrências (${d.ocorrencias.length})</h4>
      ${d.ocorrencias.length ? d.ocorrencias.map((o) => `<div class="evidencia" style="margin-bottom:10px;cursor:pointer" data-oc="${esc(o.id)}" tabindex="0" role="button" aria-label="Abrir ocorrência ${esc(o.rotulo)} do pedido ${esc(l.id)}"><b>${esc(o.rotulo)}</b> · ${fmtDinheiro(o.valorCentavos)} · ${seloEstado(o.estado)}<br>${esc(o.evidencia)}</div>`).join('') : '<div class="alerta ok">Nenhuma divergência encontrada: operação conforme.</div>'}
      <h4>Histórico verificável do pedido</h4>
      ${blocoIntegridade(d.integridade)}
      ${linhaTempoEventos(d.integridade.eventos, d.integridade)}
    `);
    $$('[data-oc]', g).forEach((el) => {
      el.addEventListener('click', () => detalheOcorrencia(el.dataset.oc));
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); detalheOcorrencia(el.dataset.oc); } });
    });
  }

  // ---------------------------------------------------------------- FORNECEDORES (aba de Pedidos)
  const filtrosForn = { busca: '', ordem: 'valor', pagina: 1, somenteComDivergencia: true };

  function abasPedidos(ativa) {
    return `<div class="segmentado" role="tablist" aria-label="Visão">
      <button data-abaped="pedidos" class="${ativa === 'pedidos' ? 'ativo' : ''}" role="tab" aria-selected="${ativa === 'pedidos'}" tabindex="${ativa === 'pedidos' ? '0' : '-1'}">Pedidos</button>
      <button data-abaped="fornecedores" class="${ativa === 'fornecedores' ? 'ativo' : ''}" role="tab" aria-selected="${ativa === 'fornecedores'}" tabindex="${ativa === 'fornecedores' ? '0' : '-1'}">Fornecedores</button>
    </div>`;
  }
  function ligarAbasPedidos() {
    ligarGrupoAbas('[data-abaped]', (b) => { location.hash = b.dataset.abaped === 'fornecedores' ? '#/pedidos?aba=fornecedores' : '#/pedidos'; });
  }

  async function paginaFornecedores(params) {
    if (params) ['busca', 'ordem'].forEach((k) => { if (params.get(k) !== null) filtrosForn[k] = params.get(k); });
    if (params && params.get('todos') !== null) filtrosForn.somenteComDivergencia = params.get('todos') !== '1';
    carregando();
    try {
      const r = await api(comFonte('/api/fornecedores?porPagina=1'));
      const res = r.resumo;
      vista.innerHTML = cabecalho('Fornecedores', 'Quem mais cobra diferente do combinado. Use para priorizar contestações, renegociar contratos ou revisar o cadastro de quem erra com frequência.', abasPedidos('fornecedores') + seletorFonte()) + `
        <div class="grade-kpi">
          ${kpi('Fornecedores', fmtN(res.fornecedores), estado.fonte === 'bpi' ? 'na amostra real' : 'na base simulada')}
          ${kpi('Com divergência', fmtN(res.comDivergencia), fmtPct(res.comDivergencia / (res.fornecedores || 1)) + ' dos fornecedores', true)}
          ${kpi(estado.fonte === 'bpi' ? 'Exposição em aberto' : 'Valor em jogo', fmtCompacto(res.valorCentavos), 'suspeitas e erros não descartados')}
          ${kpi('Concentração', fmtPct(res.concentracaoTop10), 'do valor está nos 10 primeiros')}
        </div>
        <div class="painel">
          <div class="filtros">
            <input class="campo" id="fbBusca" type="search" aria-label="Buscar fornecedores" placeholder="Buscar fornecedor (nome ou código)" value="${esc(filtrosForn.busca)}" style="flex:1;min-width:240px">
            <select class="campo" id="fbOrdem" aria-label="Ordenar por">
              <option value="valor" ${filtrosForn.ordem === 'valor' ? 'selected' : ''}>Maior valor em jogo</option>
              <option value="taxa" ${filtrosForn.ordem === 'taxa' ? 'selected' : ''}>Maior % de pedidos com problema</option>
              <option value="ocorrencias" ${filtrosForn.ordem === 'ocorrencias' ? 'selected' : ''}>Mais ocorrências</option>
              <option value="volume" ${filtrosForn.ordem === 'volume' ? 'selected' : ''}>Maior volume comprado</option>
            </select>
            <button class="btn ${filtrosForn.somenteComDivergencia ? 'primario' : ''}" id="fbSo" aria-pressed="${filtrosForn.somenteComDivergencia}">Só com divergência</button>
          </div>
          <div id="tabelaForn"></div>
        </div>${notaFonte()}`;
      ligarAbasPedidos();
      ligarSeletorFonte(() => { filtrosForn.pagina = 1; paginaFornecedores(); });
      $('#fbBusca').addEventListener('input', debounce((e) => { filtrosForn.busca = e.target.value; filtrosForn.pagina = 1; tabelaFornecedores(true); }, 250));
      $('#fbOrdem').addEventListener('change', (e) => { filtrosForn.ordem = e.target.value; filtrosForn.pagina = 1; tabelaFornecedores(true); });
      $('#fbSo').addEventListener('click', (e) => { filtrosForn.somenteComDivergencia = !filtrosForn.somenteComDivergencia; e.currentTarget.classList.toggle('primario', filtrosForn.somenteComDivergencia); e.currentTarget.setAttribute('aria-pressed', String(filtrosForn.somenteComDivergencia)); filtrosForn.pagina = 1; tabelaFornecedores(true); });
      await tabelaFornecedores();
      if (params && params.get('id')) detalheFornecedor(params.get('id'));
    } catch (e) { falha(e); }
  }

  async function tabelaFornecedores(anunciarResultados) {
    const alvo = $('#tabelaForn');
    if (!alvo) return;
    const qs = new URLSearchParams({ busca: filtrosForn.busca, ordem: filtrosForn.ordem, pagina: filtrosForn.pagina, porPagina: 15, somenteComDivergencia: filtrosForn.somenteComDivergencia ? '1' : '' });
    sincronizarURL('pedidos', { aba: 'fornecedores', busca: filtrosForn.busca, ordem: filtrosForn.ordem === 'valor' ? '' : filtrosForn.ordem, todos: !filtrosForn.somenteComDivergencia, pagina: filtrosForn.pagina });
    const d = await api(comFonte('/api/fornecedores?' + qs));
    if (anunciarResultados) anunciar(d.total === 1 ? '1 fornecedor encontrado.' : `${fmtN(d.total)} fornecedores encontrados.`);
    if (!d.itens.length) { alvo.innerHTML = '<div class="vazio">Nenhum fornecedor encontrado.</div>'; return; }
    const inicio = (d.pagina - 1) * d.porPagina;
    const maxValor = Math.max.apply(null, d.itens.map((a) => a.valorCentavos)) || 1;
    alvo.innerHTML = `<div class="tabela-wrap"><table>
      <thead><tr><th class="num">#</th><th>Fornecedor</th><th class="num">Pedidos</th><th class="num">Com problema</th><th class="num">Ocorrências</th><th>${estado.fonte === 'bpi' ? 'Exposição' : 'Valor em jogo'}</th><th>Problema mais comum</th><th class="num">Confirmados</th></tr></thead>
      <tbody>${d.itens.map((a, i) => `<tr>
        <td class="num">${fmtN(inicio + i + 1)}</td>
        <td><button class="tabela-acao" data-forn="${esc(a.id)}" aria-label="Abrir ficha do fornecedor ${esc(a.nome)}"><b>${esc(a.nome)}</b></button><br><span class="mono" style="color:var(--texto-3)">${esc(a.id)}${a.uf ? ' · ' + esc(a.uf) : ''}</span></td>
        <td class="num">${fmtN(a.pedidos)}</td>
        <td class="num">${fmtPct(a.taxa)}</td>
        <td class="num">${fmtN(a.ocorrencias)}</td>
        <td style="min-width:190px"><div class="mini-barra"><i style="width:${Math.max(1, a.valorCentavos / maxValor * 100)}%"></i></div><span class="mono-valor">${fmtDinheiro(a.valorCentavos)}</span></td>
        <td>${a.tipoPrincipal ? selo('cat', a.tipoPrincipal) : '—'}</td>
        <td class="num">${fmtN(a.confirmadas)}</td>
      </tr>`).join('')}</tbody></table></div>` + paginacao(d, (p) => { filtrosForn.pagina = p; tabelaFornecedores(true); });
    $$('[data-forn]', alvo).forEach((botao) => botao.addEventListener('click', () => detalheFornecedor(botao.dataset.forn)));
  }

  async function detalheFornecedor(id) {
    let d;
    try { d = await api(comFonte('/api/fornecedores/' + encodeURIComponent(id))); } catch (e) { toast(e.message, 'erro'); return; }
    const a = d.fornecedor;
    const cats = Object.keys(a.porCategoria).map((k) => ({ nome: k, valor: a.porCategoria[k], texto: fmtN(a.porCategoria[k]) })).sort((x, y) => y.valor - x.valor);
    const g = abrirGaveta(`
      <div class="fornecedor-exportacao">
        <button class="btn primario pequeno" id="btnExportarFornecedor" type="button" aria-expanded="false" aria-controls="opcoesExportacao">Baixar ficha em CSV</button>
        <div class="exportacao-fornecedor" id="opcoesExportacao" hidden>
          <fieldset>
            <legend>Escolha uma ou mais seções da ficha</legend>
            <label><input type="checkbox" name="exportSecao" value="resumo" checked><span><b>Dados gerais e indicadores</b><small>Identificação, pedidos, valores e resultados da análise</small></span></label>
            <label><input type="checkbox" name="exportSecao" value="ocorrencias" checked><span><b>Histórico de ocorrências</b><small>Pedido relacionado, tipo, situação e valor</small></span></label>
            <label><input type="checkbox" name="exportSecao" value="pedidos" checked><span><b>Histórico de pedidos</b><small>Data, categoria, valores e divergência</small></span></label>
          </fieldset>
          <div class="acoes"><button class="btn primario pequeno" id="btnBaixarFornecedor" type="button">Baixar</button></div>
        </div>
      </div>
      <div style="color:var(--texto-2);font-size:14px">Ficha do fornecedor</div>
      <h2>${esc(a.nome)}</h2>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 18px"><span class="selo cat mono">${esc(a.id)}</span>${a.uf ? selo('cat', a.uf) : ''}${a.ocorrencias ? selo('suspeita', fmtN(a.ocorrencias) + ' ocorrência(s)') : selo('conforme', 'Sem divergências')}</div>
      <div class="grade-kpi" style="grid-template-columns:repeat(2,1fr)">
        ${kpi('Pedidos', fmtN(a.pedidos), fmtPct(a.taxa) + ' com problema')}
        ${kpi(estado.fonte === 'bpi' ? 'Exposição' : 'Valor em jogo', fmtDinheiro(a.valorCentavos), 'volume: ' + fmtCompacto(a.volumeCentavos), true)}
        ${kpi('Erros confirmados', fmtN(a.confirmadas), 'após análise')}
        ${kpi('Recuperado', fmtDinheiro(a.recuperadoCentavos), 'simulado')}
      </div>
      ${cats.length ? `<h4>Tipos de problema</h4>${graficoBarras(cats)}` : ''}
      <h4>Ocorrências (${fmtN(d.ocorrencias.length)}), da maior para a menor</h4>
      ${d.ocorrencias.length ? `<div class="tabela-wrap"><table><thead><tr><th>Pedido</th><th>Tipo</th><th class="num">Valor</th><th>Situação</th></tr></thead><tbody>${d.ocorrencias.slice(0, 30).map((o) => `<tr><td class="mono"><button class="tabela-acao" data-oc="${esc(o.id)}" aria-label="Abrir ocorrência ${esc(o.rotulo)} do pedido ${esc(o.pedidoId)}">${esc(o.pedidoId)}</button></td><td>${selo('cat', o.rotulo)}</td><td class="num">${fmtDinheiro(o.valorCentavos)}</td><td>${seloEstado(o.estado)}</td></tr>`).join('')}</tbody></table></div>${d.ocorrencias.length > 30 ? `<p class="nota-fonte">Mostrando 30 de ${fmtN(d.ocorrencias.length)}. Veja todas em Investigações, buscando por <b>${esc(a.id)}</b>.</p>` : ''}` : '<div class="alerta ok">Nenhuma divergência encontrada para este fornecedor.</div>'}
      <h4>Pedidos com maior diferença</h4>
      <div class="tabela-wrap"><table><thead><tr><th>Pedido</th><th>Data</th><th class="num">${estado.fonte === 'bpi' ? 'Valor do item' : 'Negociado'}</th><th class="num">${estado.fonte === 'bpi' ? 'Exposição' : 'Divergência'}</th></tr></thead><tbody>${d.pedidos.slice(0, 10).map((p) => `<tr><td class="mono"><button class="tabela-acao" data-ped="${esc(p.id)}" aria-label="Abrir detalhes do pedido ${esc(p.id)}">${esc(p.id)}</button></td><td>${fmtData(p.data)}</td><td class="num">${fmtDinheiro(p.esperadoCentavos)}</td><td class="num">${p.divergenciaCentavos ? fmtDinheiro(p.divergenciaCentavos) : '—'}</td></tr>`).join('')}</tbody></table></div>
      <div class="acoes" style="margin-top:16px"><a class="btn" href="#/investigacoes?busca=${encodeURIComponent(a.id)}">Ver casos em Investigações</a></div>
    `);
    const botaoExportar = $('#btnExportarFornecedor', g);
    const opcoesExportacao = $('#opcoesExportacao', g);
    let timerFecharExportacao = null;
    function abrirOpcoesExportacao() {
      clearTimeout(timerFecharExportacao);
      opcoesExportacao.classList.remove('fechando');
      opcoesExportacao.hidden = false;
      botaoExportar.setAttribute('aria-expanded', 'true');
    }
    function fecharOpcoesExportacao() {
      clearTimeout(timerFecharExportacao);
      botaoExportar.setAttribute('aria-expanded', 'false');
      if (reduzirAnimacoes || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        opcoesExportacao.hidden = true;
        opcoesExportacao.classList.remove('fechando');
        return;
      }
      opcoesExportacao.classList.add('fechando');
      timerFecharExportacao = setTimeout(() => {
        opcoesExportacao.hidden = true;
        opcoesExportacao.classList.remove('fechando');
      }, 130);
    }
    botaoExportar.addEventListener('click', () => {
      if (opcoesExportacao.hidden || opcoesExportacao.classList.contains('fechando')) abrirOpcoesExportacao();
      else fecharOpcoesExportacao();
    });
    g.addEventListener('click', (e) => {
      if (opcoesExportacao.hidden || opcoesExportacao.classList.contains('fechando')) return;
      if (!e.target.closest('.fornecedor-exportacao')) fecharOpcoesExportacao();
    });
    $('#btnBaixarFornecedor', g).addEventListener('click', () => {
      const selecionadas = $$('[name="exportSecao"]:checked', g).map((campo) => campo.value);
      if (!selecionadas.length) { toast('Escolha ao menos uma seção para exportar.', 'erro'); return; }
      const multipla = selecionadas.length > 1;
      const parametros = new URLSearchParams({ fonte: estado.fonte });
      parametros.set(multipla ? 'secoes' : 'secao', multipla ? selecionadas.join(',') : selecionadas[0]);
      const link = document.createElement('a');
      link.href = `/api/fornecedores/${encodeURIComponent(a.id)}/exportar.${multipla ? 'zip' : 'csv'}?${parametros}`;
      link.download = '';
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast(multipla ? 'Download do arquivo ZIP iniciado.' : 'Download do arquivo CSV iniciado.', 'ok');
      fecharOpcoesExportacao();
    });
    $$('[data-oc]', g).forEach((botao) => botao.addEventListener('click', () => detalheOcorrencia(botao.dataset.oc)));
    $$('[data-ped]', g).forEach((botao) => botao.addEventListener('click', () => detalhePedido(botao.dataset.ped)));
  }

  // ---------------------------------------------------------------- HISTÓRICO
  let ultimaVerificacao = null;
  const pagHist = { offset: null };

  // ---------------------------------------------------------------- BLOCKCHAIN (aba do Histórico Verificável)
  const NOMES_NO = { 'no-comprador': 'Empresa compradora', 'no-fornecedores': 'Rede de fornecedores', 'no-auditoria': 'Auditoria independente', 'no-me': 'Mercado Eletrônico' };
  const ICONE_NO = { 'no-comprador': '🏢', 'no-fornecedores': '🚚', 'no-auditoria': '🔍', 'no-me': '🛰️' };
  const bcEstado = { altura: undefined, ultimaAcao: null };

  function abasHistorico(ativa) {
    return `<div class="segmentado" role="tablist" aria-label="Modo do histórico">
      <button data-aba="corrente" class="${ativa === 'corrente' ? 'ativo' : ''}" role="tab" aria-selected="${ativa === 'corrente'}" tabindex="${ativa === 'corrente' ? '0' : '-1'}">Corrente de hashes</button>
      <button data-aba="blockchain" class="${ativa === 'blockchain' ? 'ativo' : ''}" role="tab" aria-selected="${ativa === 'blockchain'}" tabindex="${ativa === 'blockchain' ? '0' : '-1'}">Blockchain · rede de 4 nós</button>
    </div>`;
  }
  function ligarAbasHistorico() {
    ligarGrupoAbas('[data-aba]', (b) => { location.hash = b.dataset.aba === 'blockchain' ? '#/historico?aba=blockchain' : '#/historico'; });
  }

  function cartaoNo(p, rel) {
    const ok = rel && rel.emConsenso;
    return `<div class="no-rede ${ok ? 'ok' : 'divergente'}" data-no="${esc(p.id)}">
      <div class="no-cab"><span class="no-ic">${ICONE_NO[p.id] || '⬢'}</span><div><b>${esc(p.nome)}</b><small>${esc(p.papel)}</small></div></div>
      <div class="no-dados"><span>Altura</span><b>${fmtN(p.altura)}</b><span>Topo</span><b class="mono">${esc((p.topo || '').slice(0, 12))}…</b></div>
      ${ok ? selo('valido', 'Em consenso') : selo('invalido', rel && !rel.valido ? 'Cópia adulterada' : 'Divergente')}
      ${rel && rel.falhas.length ? `<div class="no-falha">${esc(rel.falhas[0].motivo)} (bloco ${fmtN(rel.falhas[0].altura)})</div>` : ''}
      <div class="acoes" style="margin-top:10px">
        <button class="btn pequeno perigo" data-adulterar="${esc(p.id)}">Adulterar esta cópia</button>
        ${ok ? '' : `<button class="btn pequeno sucesso" data-ressinc="${esc(p.id)}">Ressincronizar</button>`}
      </div>
    </div>`;
  }

  async function paginaBlockchain() {
    carregando();
    let d;
    try { d = await api(comFonte('/api/blockchain')); } catch (e) { falha(e); return; }
    const v = d.verificacao;
    const rels = new Map(v.nos.map((n) => [n.no, n]));
    const alturaTopo = Math.max.apply(null, d.participantes.map((p) => p.altura));
    vista.innerHTML = cabecalho('Histórico Verificável', 'Blockchain permissionada: cada participante guarda a sua cópia do livro-razão, os blocos são assinados digitalmente e só entram com o voto de 3 dos 4 nós.', abasHistorico('blockchain') + seletorFonte()) + `
      <div class="grade-kpi">
        ${kpi('Estado da rede', v.valida ? 'Íntegra' : 'Nó divergente', v.valida ? `${d.participantes.length} nós com o mesmo topo` : 'divergentes: ' + v.divergentes.map((n) => NOMES_NO[n]).join(', '), !v.valida)}
        ${kpi('Blocos', fmtN(alturaTopo + 1), `até ${fmtN(d.tamanhoBloco)} transações por bloco`)}
        ${kpi('Transações assinadas', fmtN(d.transacoes), 'Ed25519 · cada uma com autor')}
        ${kpi('Consenso', `${d.quorum} de ${d.participantes.length}`, 'votos para aceitar um bloco')}
      </div>
      <div class="demo-bc"><div><b>🎬 Primeira vez aqui?</b> Faça a demonstração guiada: em 2 minutos você adultera uma cópia, vê a rede detectar, tenta uma fraude e prova que um pedido está registrado.</div><button class="btn primario" id="btnDemoBC">Iniciar demonstração guiada</button></div>
      ${bcEstado.ultimaAcao ? `<div class="alerta ${bcEstado.ultimaAcao.tipo}" id="alertaBC">${bcEstado.ultimaAcao.html}</div>` : ''}
      <div class="painel">
        <h3>A rede</h3><p class="desc">Quatro participantes com interesses diferentes validam os mesmos blocos. Para fraudar, seria preciso controlar a maioria e as chaves privadas deles.</p>
        <div class="rede-nos">${d.participantes.map((p) => cartaoNo(p, rels.get(p.id))).join('')}</div>
        <div class="filtros" style="margin-top:16px">
          <label class="rotulo-campo" for="modoAdult" style="margin:0">Modo da adulteração:</label>
          <select class="campo" id="modoAdult"><option value="conteudo">Só alterar o dado</option><option value="refazer">Alterar e refazer hashes e Merkle (atacante esperto)</option></select>
          <button class="btn primario" id="btnVerificarRede">Verificar rede</button>
          <select class="campo" id="noAuditoria">${d.participantes.map((p) => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}</select>
          <button class="btn" id="btnAuditoria">Auditar todas as assinaturas deste nó</button>
        </div>
      </div>
      <div class="duas-col" style="margin-bottom:22px">
        <div class="painel">
          <h3>Tentar incluir um bloco fraudulento</h3><p class="desc">Um participante tenta registrar um “pagamento extra de R$ 50.000,00 sem pedido”. Veja como os outros votam.</p>
          <div class="filtros"><select class="campo" id="tipoFraude">
            <option value="assinatura_falsa">Assinar o bloco com a chave de outro participante</option>
            <option value="fora_da_vez">Propor o bloco fora da sua vez</option>
            <option value="transacao_adulterada">Alterar a transação depois de assinada</option>
          </select><button class="btn perigo" id="btnFraude">Tentar fraude</button></div>
          <div id="resultadoFraude">${d.ultimasVotacoes.length ? '<div class="rotulo-campo" style="margin-bottom:8px">Última votação da rede:</div>' + tabelaVotos(d.ultimasVotacoes[0]) : ''}</div>
        </div>
        <div class="painel">
          <h3>Prova de inclusão (Merkle)</h3><p class="desc">Prove que um pedido está registrado num bloco usando só alguns hashes, sem baixar o bloco inteiro.</p>
          <div class="filtros"><input class="campo" id="idProva" placeholder="${estado.fonte === 'bpi' ? 'ex.: 4507000466_00010' : 'ex.: P000033'}" value="${estado.fonte === 'bpi' ? '' : 'P000033'}"><button class="btn" id="btnProva">Gerar e conferir prova</button></div>
          <div id="resultadoProva"></div>
        </div>
      </div>
      <div class="painel">
        <h3>Explorador de blocos</h3><p class="desc">O livro-razão de cada nó é uma <b>lista duplamente ligada</b>: dá para navegar para trás e para frente a partir de qualquer bloco.</p>
        <div id="explorador"></div>
      </div>
      <p class="nota-fonte">Rede permissionada simulada em um único servidor para fins didáticos: as assinaturas, a árvore de Merkle, a votação e a detecção são reais; a comunicação entre os nós é por chamada de função, não pela internet.</p>`;
    ligarAbasHistorico();
    ligarSeletorFonte(() => { bcEstado.altura = undefined; bcEstado.ultimaAcao = null; paginaBlockchain(); });

    const acao = async (fn) => { try { await fn(); } catch (e) { toast(e.message, 'erro'); } };
    $('#btnVerificarRede').addEventListener('click', () => acao(bcAcoes.verificar));
    $('#btnAuditoria').addEventListener('click', (e) => acao(async () => {
      e.target.disabled = true; e.target.textContent = 'Conferindo assinaturas…';
      await bcAcoes.auditar($('#noAuditoria').value);
    }));
    $$('[data-adulterar]').forEach((b) => b.addEventListener('click', () => acao(() => bcAcoes.adulterar(b.dataset.adulterar, $('#modoAdult').value))));
    $$('[data-ressinc]').forEach((b) => b.addEventListener('click', () => acao(() => bcAcoes.ressincronizar(b.dataset.ressinc))));
    $('#btnFraude').addEventListener('click', () => acao(() => bcAcoes.fraude($('#tipoFraude').value)));
    $('#btnProva').addEventListener('click', () => acao(() => bcAcoes.prova($('#idProva').value.trim())));
    $('#btnDemoBC').addEventListener('click', iniciarDemoBlockchain);
    await desenharExplorador();
  }

  // Ações da aba Blockchain: usadas pelos botões e pela demonstração guiada.
  const bcAcoes = {
    async verificar() {
      const r = await api(comFonte('/api/blockchain/verificar'), { corpo: {} });
      bcEstado.ultimaAcao = r.verificacao.valida
        ? { tipo: 'ok', html: `<b>Rede íntegra.</b> Os ${r.verificacao.nos.length} nós conferiram encadeamento, raízes de Merkle e assinaturas dos blocos em ${fmtN(r.verificacao.duracaoMs, 0)} ms e concordam no mesmo topo.` }
        : { tipo: 'erro', html: `<b>Divergência detectada.</b> ${r.verificacao.divergentes.map((n) => esc(NOMES_NO[n])).join(', ')} não confere com a maioria (${r.verificacao.consenso ? r.verificacao.consenso.nos.length : 0} de ${r.verificacao.nos.length} nós). A versão da maioria continua valendo; use “Ressincronizar”.` };
      await paginaBlockchain();
      return r.verificacao;
    },
    async auditar(no) {
      const r = await api(comFonte('/api/blockchain/verificar'), { corpo: { completa: true, no } });
      const a = r.auditoria;
      bcEstado.ultimaAcao = a.valido
        ? { tipo: 'ok', html: `<b>Auditoria completa de ${esc(NOMES_NO[a.no])}:</b> ${fmtN(a.assinaturasConferidas)} assinaturas digitais de transações conferidas, todas válidas (${fmtN(a.duracaoMs, 0)} ms).` }
        : { tipo: 'erro', html: `<b>Auditoria de ${esc(NOMES_NO[a.no])} falhou:</b> ${esc(a.falhas[0].motivo)} (bloco ${fmtN(a.falhas[0].altura)}).` };
      await paginaBlockchain();
    },
    async adulterar(no, modo) {
      const est = await api(comFonte('/api/blockchain'));
      const alturaTopo = Math.max.apply(null, est.participantes.map((p) => p.altura));
      const r = await api(comFonte('/api/blockchain/adulterar'), { corpo: { no, altura: Math.max(1, Math.floor(alturaTopo / 2)), modo } });
      bcEstado.ultimaAcao = { tipo: 'erro', html: `<b>Cópia de ${esc(NOMES_NO[r.no])} adulterada</b> no bloco ${fmtN(r.altura)} (transação ${esc(r.transacao)}, pedido ${esc(r.pedidoId)})${r.modo === 'refazer' ? ', com hashes e raiz de Merkle refeitos' : ''}. ${r.verificacao.valida ? '' : 'A rede detectou: ' + esc(r.verificacao.nos.find((n) => n.no === r.no).falhas[0].motivo) + '. Os outros nós mantêm a versão correta.'}` };
      atualizarSino();
      await paginaBlockchain();
      return r;
    },
    async ressincronizar(no) {
      const r = await api(comFonte('/api/blockchain/ressincronizar'), { corpo: { no } });
      bcEstado.ultimaAcao = { tipo: 'ok', html: `<b>${esc(NOMES_NO[r.no])} ressincronizado:</b> ${fmtN(r.copiados)} blocos copiados de ${esc(NOMES_NO[r.fonte])}, que está em consenso com a maioria.` };
      await paginaBlockchain();
      return r;
    },
    async fraude(tipo) {
      const r = await api(comFonte('/api/blockchain/malicioso'), { corpo: { tipo } });
      if ($('#tipoFraude')) $('#tipoFraude').value = tipo;
      $('#resultadoFraude').innerHTML = tabelaVotos(r);
      return r;
    },
    async prova(id) {
      if (!id) return null;
      if ($('#idProva')) $('#idProva').value = id;
      const r = await api(comFonte('/api/blockchain/prova?id=' + encodeURIComponent(id)));
      $('#resultadoProva').innerHTML = r.provas.map((p) => `
        <div class="alerta ${p.valida && p.assinaturaValida ? 'ok' : 'erro'}" style="margin-bottom:10px">${p.valida && p.assinaturaValida ? '✓' : '✗'} <b>${esc(p.transacao.tipo === 'decisao_analise' ? 'Decisão de análise' : 'Registro do pedido')}</b> no bloco <b>${fmtN(p.bloco.altura)}</b> (${fmtN(p.bloco.transacoes)} transações, validado por ${esc(NOMES_NO[p.bloco.validador])}). Prova com <b>${p.caminho.length}</b> hashes; assinatura de ${esc(NOMES_NO[p.transacao.autor])} ${p.assinaturaValida ? 'válida' : 'inválida'}.</div>
        <div class="caminho-merkle"><span class="passo-mk folha">transação<br><code>${esc(p.transacao.hash.slice(0, 10))}…</code></span>${p.caminho.map((c) => `<span class="seta-mk">→</span><span class="passo-mk">+ irmão à ${esc(c.lado)}<br><code>${esc(c.hash.slice(0, 10))}…</code></span>`).join('')}<span class="seta-mk">→</span><span class="passo-mk raiz">raiz de Merkle<br><code>${esc(p.bloco.raizMerkle.slice(0, 10))}…</code></span></div>`).join('');
      return r;
    },
  };

  // Demonstração guiada da blockchain: cada passo com "acao" executa a operação de verdade.
  async function idPedidoExemplo() {
    if (estado.fonte !== 'bpi') return 'P000033';
    const d = await api(comFonte('/api/pedidos?porPagina=1'));
    return d.itens[0] ? d.itens[0].id : '';
  }

  const PASSOS_DEMO_BC = [
    { titulo: 'Demonstração da blockchain 🎬', texto: 'Vamos fazer, <b>de verdade</b>, o que um fraudador tentaria e ver a rede se defender. Nos passos com botão <b>“Fazer agora”</b>, a ação é executada no sistema. No fim, tudo volta ao normal.' },
    { alvo: '.rede-nos', titulo: 'Quatro participantes, quatro cópias', texto: 'A <b>empresa compradora</b>, a <b>rede de fornecedores</b>, a <b>auditoria</b> e o <b>Mercado Eletrônico</b> guardam <b>cada um a sua cópia</b> de todos os pedidos e decisões. Eles têm interesses diferentes, por isso um vigia o outro. Repare que os quatro têm o mesmo <b>topo</b> (o código do último bloco).' },
    { alvo: '#btnVerificarRede', titulo: '1. Conferir a rede', rotuloAcao: 'Verificar agora ›', acao: () => bcAcoes.verificar(), texto: 'Primeiro, vamos pedir para cada participante conferir a sua cópia: o encadeamento dos blocos, a <b>árvore de Merkle</b> e as <b>assinaturas digitais</b>.' },
    { alvo: '#alertaBC', titulo: 'Tudo certo', texto: 'Os quatro conferiram e <b>concordam</b>: é a situação normal do dia a dia. Agora vamos ser o fraudador.' },
    { alvo: '[data-no="no-fornecedores"]', titulo: '2. A fraude: mexer na cópia de alguém', rotuloAcao: 'Adulterar agora ›', acao: () => bcAcoes.adulterar('no-fornecedores', 'refazer'), texto: 'Imagine alguém com acesso ao servidor da <b>rede de fornecedores</b> alterando um pedido antigo. E ele é esperto: <b>recalcula todos os hashes e a árvore de Merkle</b> para esconder a alteração.' },
    { alvo: '[data-no="no-fornecedores"]', titulo: 'A rede pegou na hora', texto: 'A cópia ficou <b style="color:#ffb0b0">vermelha</b>. O fraudador conseguiu refazer os hashes, mas <b>não tem a chave privada</b> do validador para <b>reassinar</b> os blocos. A assinatura não confere, e a alteração aparece.' },
    { alvo: '#alertaBC', titulo: 'A maioria continua valendo', texto: 'As outras <b>três cópias</b> continuam corretas e concordam entre si. Como um bloco só vale com <b>3 de 4</b>, a cópia adulterada fica isolada e <b>não muda a verdade</b> do sistema.' },
    { alvo: '[data-ressinc="no-fornecedores"]', titulo: '3. Consertar', rotuloAcao: 'Ressincronizar agora ›', acao: () => bcAcoes.ressincronizar('no-fornecedores'), texto: 'Para consertar, a cópia adulterada é <b>substituída pela versão da maioria</b>. Ninguém precisa “confiar” em um participante só.' },
    { alvo: '.rede-nos', titulo: 'De volta ao normal', texto: 'Os quatro participantes voltaram a ter <b>exatamente a mesma cópia</b>, todos <b>em consenso</b>.' },
    { alvo: '#btnFraude', titulo: '4. Outra fraude: inventar um pagamento', rotuloAcao: 'Tentar a fraude ›', acao: () => bcAcoes.fraude('assinatura_falsa'), texto: 'Agora um participante tenta <b>incluir um bloco novo</b> com um “pagamento extra de R$ 50.000,00 sem pedido”, assinando com a chave de <b>outro</b> participante.' },
    { alvo: '#resultadoFraude', titulo: 'Bloco recusado por todos', texto: 'Cada participante conferiu a assinatura e <b>votou contra</b>, com o motivo ao lado. Sem os 3 votos necessários, <b>nada foi gravado</b>.' },
    { alvo: '#btnProva', titulo: '5. Provar que um pedido está registrado', rotuloAcao: 'Gerar a prova ›', acao: async () => bcAcoes.prova(await idPedidoExemplo()), texto: 'Por fim, o contrário da fraude: provar para um fornecedor ou auditor que um pedido <b>está</b> na blockchain, sem entregar o bloco inteiro.' },
    { alvo: '#resultadoProva', titulo: 'A prova de Merkle', texto: 'Com uns <b>7 códigos</b> (em vez de 100 transações), qualquer um refaz o caminho até a <b>raiz de Merkle</b> do bloco e confere. A assinatura de quem registrou o pedido também é conferida.' },
    { alvo: '#explorador', titulo: 'Explorador de blocos', texto: 'Aqui dá para navegar pelos blocos, para trás e para frente (a cópia de cada nó é uma <b>lista duplamente ligada</b>). Cada bloco mostra quem validou, os votos, a raiz de Merkle e a assinatura.' },
    { titulo: 'Pronto! 🎉', fim: true, rotuloFim: 'Concluir', texto: 'Resumo para a apresentação:<br>• <b>4 cópias</b>, uma por participante;<br>• blocos <b>assinados</b>: sem a chave privada, não dá para refazer;<br>• só entra com <b>3 de 4 votos</b>;<br>• a cópia adulterada é <b>isolada e consertada</b>.<br><br>Os quatro nós rodam no mesmo servidor para fins didáticos; as assinaturas, votos e detecção são reais.' },
  ];

  function iniciarDemoBlockchain() {
    iniciarTour(PASSOS_DEMO_BC, async () => {
      // Garante que a rede termina limpa, mesmo se a demonstração for interrompida.
      try {
        const est = await api(comFonte('/api/blockchain'));
        for (const no of est.verificacao.divergentes) await api(comFonte('/api/blockchain/ressincronizar'), { corpo: { no } });
        if (est.verificacao.divergentes.length) await paginaBlockchain();
      } catch (e) { /* sem ação */ }
    });
  }

  function tabelaVotos(r) {
    const nomeTipo = { fora_da_vez: 'bloco proposto fora da vez', assinatura_falsa: 'assinatura com a chave errada', transacao_adulterada: 'transação alterada depois de assinada' };
    return `<div class="alerta ${r.aceito ? 'ok' : 'erro'}" style="margin-bottom:10px">${r.aceito ? `Bloco ${fmtN(r.altura)} aceito com ${r.aprovados} de ${r.votos.length} votos.` : `<b>Bloco recusado</b> (${r.aprovados} de ${r.votos.length} votos; eram necessários ${r.quorum})${r.tipo ? ': ' + esc(nomeTipo[r.tipo]) + ' por ' + esc(NOMES_NO[r.intruso]) : ''}. Nada foi gravado.`}</div>
      <div class="tabela-wrap"><table><thead><tr><th>Nó</th><th>Voto</th><th>Motivo</th></tr></thead><tbody>${r.votos.map((v) => `<tr><td>${ICONE_NO[v.no] || ''} ${esc(NOMES_NO[v.no])}</td><td>${v.aprovado ? selo('valido', 'Aprova') : selo('invalido', 'Recusa')}</td><td>${esc(v.motivo)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  async function desenharExplorador() {
    const alvo = $('#explorador');
    if (!alvo) return;
    const qs = bcEstado.altura === undefined ? '?quantidade=5' : '?quantidade=5&altura=' + bcEstado.altura;
    const d = await api(comFonte('/api/blockchain/blocos' + qs));
    const blocos = d.blocos;
    alvo.innerHTML = `<div class="bloco-cadeia">${blocos.slice().reverse().map((b) => `
      <div class="bloco bloco-bc ${bcEstado.destacar === b.altura ? 'destacado' : ''}">
        <b>Bloco ${fmtN(b.altura)}</b> ${b.altura === 0 ? selo('cat', 'gênese') : ''}<br>
        <span style="color:var(--texto-2)">${esc(fmtData(b.data))} · ${fmtN(b.transacoes)} ${b.transacoes === 1 ? 'transação' : 'transações'}</span>
        <div class="h">validador: ${ICONE_NO[b.validador] || ''} ${esc(NOMES_NO[b.validador])}</div>
        <div class="h">votos: ${b.votos.map((n) => ICONE_NO[n] || '').join(' ')} (${b.votos.length})</div>
        <div class="h">merkle: ${esc(b.raizMerkle.slice(0, 18))}…</div>
        <div class="h">ant.: ${esc(b.hashAnterior.slice(0, 18))}…</div>
        <div class="h" style="color:#cdb4ff">hash: ${esc(b.hash.slice(0, 18))}…</div>
        <div class="h">assinatura: ${esc(b.assinatura.slice(0, 18))}…</div>
      </div>`).join('')}</div>
      <div class="paginacao"><span>Mostrando os blocos ${fmtN(blocos[blocos.length - 1].altura)} a ${fmtN(blocos[0].altura)}</span>
      <span class="acoes"><button class="btn pequeno" id="bcGenese">« Gênese</button><button class="btn pequeno" id="bcTras" ${blocos[blocos.length - 1].altura === 0 ? 'disabled' : ''}>‹ Anteriores</button><button class="btn pequeno" id="bcFrente">Mais recentes ›</button><button class="btn pequeno" id="bcTopo">Topo »</button></span></div>`;
    const topoAtual = blocos[0].altura;
    $('#bcGenese').addEventListener('click', () => { bcEstado.altura = 4; desenharExplorador(); });
    $('#bcTras').addEventListener('click', () => { bcEstado.altura = Math.max(4, blocos[blocos.length - 1].altura - 1); desenharExplorador(); });
    $('#bcFrente').addEventListener('click', () => { bcEstado.altura = topoAtual + 5; desenharExplorador(); });
    $('#bcTopo').addEventListener('click', () => { bcEstado.altura = undefined; desenharExplorador(); });
  }

  async function paginaHistorico(params) {
    if (params && params.get('aba') === 'blockchain') {
      if (params.get('altura') !== null) { bcEstado.altura = Math.max(4, Number(params.get('altura')) + 2); bcEstado.destacar = Number(params.get('altura')); }
      return paginaBlockchain();
    }
    carregando();
    try {
      const resumo = await api(comFonte('/api/resumo'));
      estado.resumo = resumo;
      vista.innerHTML = cabecalho('Histórico Verificável', 'As evidências de cada operação, gravadas de um jeito que qualquer alteração no passado é detectada. (Por dentro: cada registro guarda o código SHA-256 do anterior, numa lista ligada.)', abasHistorico('corrente') + seletorFonte()) + `
        <div class="grade-kpi" id="kpiHist"></div>
        <div class="duas-col" style="margin-bottom:22px">
          <div class="painel">
            <h3>Verificação da cadeia</h3><p class="desc">Recalcula todos os hashes (percurso iterativo, O(k)) e confere os vínculos e a âncora.</p>
            <div id="resultadoVerif"></div>
            <div class="acoes"><button class="btn primario" id="btnVerificar">Verificar cadeia completa</button></div>
          </div>
          <div class="painel">
            <h3>Demonstração de alteração retroativa</h3><p class="desc">Altera um valor do registro escolhido, apenas em memória, para mostrar a detecção. Use “Restaurar” em seguida.</p>
            <div class="filtros">
              <input class="campo" id="idxAdult" type="number" min="0" value="1" style="min-width:110px;width:120px" aria-label="Índice do registro">
              <select class="campo" id="modoAdult">
                <option value="simples">Alterar o conteúdo</option>
                <option value="recalcular_registro">Alterar e recalcular o hash do registro</option>
                <option value="reescrever_cadeia">Reescrever toda a cadeia seguinte</option>
              </select>
            </div>
            <div class="acoes"><button class="btn perigo" id="btnAdulterar">Simular alteração</button><button class="btn" id="btnRestaurar">Restaurar</button></div>
          </div>
        </div>
        <div class="painel">
          <h3>Verificar um pedido</h3><p class="desc">Verificação <b>recursiva</b> da cadeia curta de eventos de um pedido (caso-base: fim da lista de eventos).</p>
          <div class="filtros"><input class="campo" id="pedHist" placeholder="${estado.fonte === 'bpi' ? 'ex.: 4507000466_00010' : 'ex.: P000001'}" style="min-width:260px"><button class="btn" id="btnVerPed">Verificar pedido</button></div>
          <div id="resPed"></div>
        </div>
        <div class="painel">
          <h3>Registros encadeados</h3><p class="desc">Cada bloco aponta para o hash do anterior. Ordem de ingestão dos eventos.</p>
          <div id="cadeia"></div>
        </div>${notaFonte()}`;
      ligarSeletorFonte(() => { pagHist.offset = null; ultimaVerificacao = null; paginaHistorico(); });
      ligarAbasHistorico();
      $('#btnVerificar').addEventListener('click', verificarCadeia);
      $('#btnAdulterar').addEventListener('click', async () => {
        try {
          const r = await api(comFonte('/api/historico/adulterar'), { corpo: { indice: Number($('#idxAdult').value), modo: $('#modoAdult').value } });
          toast(`Registro #${r.indice} (${rotuloEvento(r.tipo)}) alterado em memória${r.campo ? ': campo ' + r.campo + ' reduzido em 10%' : ''}. Verifique a cadeia.`, 'erro');
          pagHist.offset = Math.max(0, r.indice - 2);
          atualizarSino();
          await verificarCadeia();
        } catch (e) { toast(e.message, 'erro'); }
      });
      $('#btnRestaurar').addEventListener('click', async () => {
        const r = await api(comFonte('/api/historico/restaurar'), { corpo: {} });
        toast(r.restaurado ? 'Registro original restaurado.' : 'Não havia alteração ativa.', 'ok');
        atualizarSino();
        await verificarCadeia();
      });
      $('#btnVerPed').addEventListener('click', async () => {
        const id = $('#pedHist').value.trim();
        if (!id) return;
        const r = await api(comFonte('/api/historico/pedido?id=' + encodeURIComponent(id)));
        $('#resPed').innerHTML = r.eventos.length ? blocoIntegridade(r) + linhaTempoEventos(r.eventos, r) : '<div class="alerta aviso">Nenhum evento encontrado para esse pedido.</div>';
      });
      await desenharCadeia();
      renderVerificacao();
    } catch (e) { falha(e); }
  }

  async function verificarCadeia() {
    const b = $('#btnVerificar');
    if (b) b.disabled = true;
    try {
      ultimaVerificacao = await api(comFonte('/api/historico/verificar'), { corpo: {} });
      renderVerificacao();
      await desenharCadeia();
    } finally { if (b) b.disabled = false; }
  }

  function renderVerificacao() {
    const alvo = $('#resultadoVerif');
    if (!alvo) return;
    const v = ultimaVerificacao;
    if (!v) { alvo.innerHTML = '<div class="alerta info">Clique em verificar para recalcular a cadeia agora.</div>'; return; }
    alvo.innerHTML = v.valido
      ? `<div class="alerta ok"><b>Cadeia íntegra.</b> ${fmtN(v.verificados)} registros verificados em ${fmtN(v.duracaoMs, 1)} ms. Âncora confere.</div>`
      : `<div class="alerta erro"><b>Inconsistência detectada</b> em ${fmtN(v.verificados)} registros (${fmtN(v.duracaoMs, 1)} ms):<ul style="margin:8px 0 0;padding-left:18px">${v.falhas.slice(0, 5).map((f) => `<li>${esc(f.mensagem)}</li>`).join('')}</ul></div>`;
  }

  async function desenharCadeia() {
    const qs = pagHist.offset === null ? '?limite=12' : '?limite=12&offset=' + pagHist.offset;
    const d = await api(comFonte('/api/historico' + qs));
    pagHist.offset = d.offset;
    const falhos = new Set((ultimaVerificacao && !ultimaVerificacao.valido) ? ultimaVerificacao.falhas.map((f) => f.indice) : []);
    $('#kpiHist').innerHTML =
      kpi('Registros na cadeia', fmtN(d.total), 'lista ligada · SHA-256') +
      kpi('Âncora (hash final)', d.ancora ? d.ancora.hash.slice(0, 12) + '…' : '—', d.ancora ? 'registro #' + fmtN(d.ancora.indice) : '', true) +
      kpi('Situação', d.alterado ? 'Alteração simulada' : 'Sem alteração ativa', d.alterado ? 'restaure após a demonstração' : 'dados originais');
    $('#cadeia').innerHTML = `<div class="bloco-cadeia">${d.registros.map((r) => `
      <div class="bloco ${falhos.has(r.indice) ? 'falha' : ''}">
        <b>#${fmtN(r.indice)} · ${esc(rotuloEvento(r.tipo))}</b><br>
        <span style="color:var(--texto-2)">${esc(r.pedidoId)} · ${esc(fmtData(r.data))}</span>
        <div class="h">ant.: ${esc(r.hashAnterior.slice(0, 20))}…</div>
        <div class="h" style="color:#cdb4ff">hash: ${esc(r.hash.slice(0, 20))}…</div>
      </div>`).join('')}</div>
      <div class="paginacao"><span>Registros ${fmtN(d.offset)}–${fmtN(d.offset + d.registros.length - 1)} de ${fmtN(d.total)}</span>
      <span class="acoes"><button class="btn pequeno" data-h="0">« Início</button><button class="btn pequeno" data-h="${Math.max(0, d.offset - 12)}">‹ Anteriores</button><button class="btn pequeno" data-h="${Math.min(d.total - 1, d.offset + 12)}">Próximos ›</button><button class="btn pequeno" data-h="${Math.max(0, d.total - 12)}">Fim »</button></span></div>`;
    $$('[data-h]').forEach((b) => b.addEventListener('click', () => { pagHist.offset = Number(b.dataset.h); desenharCadeia(); }));
  }

  // ---------------------------------------------------------------- RECUPERAÇÃO
  async function paginaRecuperacao() {
    carregando();
    try {
      const d = await api(comFonte('/api/recuperacao'));
      const r = d.resumo;
      estado.resumo = r;
      const etapas = [
        { nome: 'Sinalizado (suspeitas ativas)', valor: r.sinalizadoCentavos },
        { nome: 'Confirmado pelo analista', valor: r.confirmadoCentavos },
        { nome: 'Recuperado (simulado)', valor: r.recuperadoCentavos },
      ];
      vista.innerHTML = cabecalho('Recuperação de valor', 'Acompanhe separadamente o que foi sinalizado, o que foi confirmado e o que foi efetivamente recuperado. Ações comerciais são simuladas.', abasInvestigacoes('recuperacao') + seletorFonte()) + `
        <div class="grade-kpi">
          ${kpi('Valor sinalizado', fmtCompacto(r.sinalizadoCentavos), fmtN(r.ocorrencias - r.porEstado.descartada) + ' ocorrência(s) não descartadas')}
          ${kpi('Erros confirmados', fmtCompacto(r.confirmadoCentavos), fmtN(r.porEstado.confirmada + r.porEstado.resolvida) + ' ocorrência(s)', true)}
          ${kpi('Valor recuperado', fmtCompacto(r.recuperadoCentavos), fmtN(r.porEstado.resolvida) + ' resolvida(s)')}
          ${kpi('Taxa de recuperação', r.confirmadoCentavos ? fmtPct(r.recuperadoCentavos / r.confirmadoCentavos) : '—', 'recuperado ÷ confirmado')}
        </div>
        <div class="painel"><h3>Do sinalizado ao recuperado</h3><p class="desc">Cada etapa depende de decisão humana registrada no histórico verificável.</p>
          ${graficoBarras(etapas.map((e) => ({ nome: e.nome, valor: e.valor, texto: fmtDinheiro(e.valor) })))}
        </div>
        <div class="painel"><h3>Erros confirmados e resolvidos</h3><p class="desc">Ordenados por impacto financeiro. Para confirmar novos erros, analise ocorrências em Investigações.</p>
          ${d.itens.length ? `<div class="tabela-wrap"><table><thead><tr><th>Pedido</th><th>Tipo</th><th class="num">Valor</th><th class="num">Recuperado</th><th>Situação</th><th></th></tr></thead><tbody>
            ${d.itens.map((o) => `<tr><td class="mono">${esc(o.pedidoId)}</td><td>${selo('cat', o.rotulo)}</td><td class="num">${fmtDinheiro(o.valorCentavos)}</td><td class="num">${fmtDinheiro(o.valorRecuperadoCentavos)}</td><td>${seloEstado(o.estado)}</td><td><span class="acoes" style="flex-wrap:nowrap"><button class="btn pequeno" data-oc="${esc(o.id)}">${o.estado === 'confirmada' ? 'Registrar recuperação' : 'Detalhes'}</button><a class="btn pequeno" href="/contestacao.html?id=${encodeURIComponent(o.id)}&fonte=${estado.fonte}" target="_blank" rel="noopener" title="Gerar contestação ao fornecedor">📄 Contestação</a></span></td></tr>`).join('')}
          </tbody></table></div>` : '<div class="alerta info">Nenhum erro confirmado ainda. <a href="#/investigacoes">Analise a fila de ocorrências</a> para confirmar ou descartar suspeitas.</div>'}
        </div>${notaFonte()}`;
      ligarSeletorFonte(paginaRecuperacao);
      ligarAbasInvestigacoes();
      sincronizarURL('investigacoes', { aba: 'recuperacao' });
      $$('[data-oc]').forEach((b) => b.addEventListener('click', () => detalheOcorrencia(b.dataset.oc, paginaRecuperacao)));
    } catch (e) { falha(e); }
  }

  // ---------------------------------------------------------------- RELATÓRIOS
  async function paginaRelatorios() {
    carregando();
    try {
      const d = await api('/api/relatorios');
      const s = d.sintetico, m = s.metricas, rs = s.resumo;
      const b = d.benchmark;
      const nomes = {};
      Object.keys(rs.porCategoria).forEach((k) => { nomes[k] = rs.porCategoria[k].rotulo; });
      let html = cabecalho('Relatórios', 'Indicadores calculados a partir dos dados processados, validação contra o gabarito e medições reais de desempenho.',
        `<div class="segmentado" role="group" aria-label="Tamanho da base sintética">${[100, 1000, 5000, 10000].map((n) => `<button data-n="${n}" class="${rs.pedidos === n ? 'ativo' : ''}">${fmtN(n)}</button>`).join('')}</div>
         <a class="btn" href="/api/exportar/ocorrencias.csv?fonte=sintetico">Exportar CSV</a>
         <button class="btn primario" id="btnBench" ${d.benchmarkRodando ? 'disabled' : ''}>Executar benchmark</button>`);

      html += `<div class="grade-kpi">
        ${kpi('Precisão', fmtPct(m.precisao, 2), fmtN(m.vp) + ' acertos · ' + fmtN(m.fp) + ' alarmes falsos', true)}
        ${kpi('Recall (sensibilidade)', fmtPct(m.recall, 2), fmtN(m.fn) + ' erro(s) não encontrado(s)')}
        ${kpi('F1-score', fmtN(m.f1, 4), 'base sintética de ' + fmtN(rs.pedidos) + ' pedidos')}
        ${kpi('Erro monetário absoluto', fmtDinheiro(m.erroMonetarioAbsolutoCentavos, 'sintetico'), 'detectado ' + fmtCompacto(m.valorDetectadoVPCentavos, 'sintetico') + ' · gabarito ' + fmtCompacto(m.valorGabaritoCentavos, 'sintetico'))}
      </div>
      <div class="painel"><h3>Validação por tipo de divergência</h3><p class="desc">Comparação dos pares (pedido, tipo) detectados com o gabarito independente (semente ${esc(s.gabarito.semente)}). Exceções legítimas inseridas — entregas parciais, eventos reprocessados, fretes autorizados e arredondamentos — não devem ser sinalizadas.</p>
        <div class="tabela-wrap"><table><thead><tr><th>Tipo</th><th class="num" title="Verdadeiros positivos">Acertos</th><th class="num" title="Falsos positivos">Alarmes falsos</th><th class="num" title="Falsos negativos">Não encontrados</th><th class="num">Precisão</th><th class="num">Recall</th><th class="num">Valor detectado</th></tr></thead><tbody>
        ${Object.keys(m.porCategoria).map((k) => { const c = m.porCategoria[k]; const p = c.vp + c.fp ? c.vp / (c.vp + c.fp) : 1; const rc = c.vp + c.fn ? c.vp / (c.vp + c.fn) : 1; return `<tr><td>${esc(nomes[k] || k)}</td><td class="num">${fmtN(c.vp)}</td><td class="num">${fmtN(c.fp)}</td><td class="num">${fmtN(c.fn)}</td><td class="num">${fmtPct(p)}</td><td class="num">${fmtPct(rc)}</td><td class="num">${rs.porCategoria[k] ? fmtDinheiro(rs.porCategoria[k].valorCentavos, 'sintetico') : '—'}</td></tr>`; }).join('')}
        </tbody></table></div>
        <p class="nota-fonte">Também foram ignorados ${fmtN(rs.reprocessadosIgnorados)} evento(s) de fatura reprocessados (mesmo identificador), controlados com Set. Resultado obtido em cenário controlado, em que as regras do auditor conhecem os tipos de erro simulados; não representa a precisão esperada em operações reais.</p>
      </div>`;

      const meses = (rs.porMes && rs.porMes.meses) || [];
      html += `<div class="painel"><h3>Ocorrências por mês</h3><p class="desc">Ocorrências por mês de detecção (base sintética). Meses sem ocorrência aparecem com zero.</p>
        ${graficoColunas(meses.map((x) => ({ nome: rotuloMesCurto(x.mes), valor: x.qtd, texto: fmtN(x.qtd), dica: `${rotuloMes(x.mes)}: ${fmtN(x.qtd)} ocorrência(s) · ${fmtDinheiro(x.valorCentavos, 'sintetico')}` })))}
        ${rs.porMes && rs.porMes.semData ? `<p class="nota-fonte">${fmtN(rs.porMes.semData)} ocorrência(s) sem data de detecção válida ficaram fora deste gráfico.</p>` : ''}</div>`;

      const motivosLista = Object.keys(rs.porMotivo || {}).map((k) => rs.porMotivo[k]).sort((x, y) => y.qtd - x.qtd);
      html += `<div class="painel"><h3>Por que os casos foram decididos</h3><p class="desc">Motivos escolhidos pelos analistas ao confirmar ou descartar (base sintética). Ajuda a corrigir a origem dos erros e a afinar as regras de auditoria.</p>
        ${motivosLista.length ? graficoBarras(motivosLista.map((m) => ({ nome: m.rotulo, valor: m.qtd, texto: fmtN(m.qtd) + ' · ' + (m.decisao === 'descartada' ? 'descarte' : 'erro'), classe: m.decisao === 'descartada' ? 's2' : '', dica: `${m.rotulo}: ${fmtN(m.qtd)} caso(s), ${fmtDinheiro(m.valorCentavos, 'sintetico')}` })))
          + '<div class="legenda" style="margin:12px 0 0"><span><i style="background:var(--roxo)"></i>Erro confirmado</span><span><i style="background:var(--serie-2)"></i>Descartado</span></div>'
          : '<div class="alerta info" style="margin:0">Nenhuma decisão registrada ainda. Use “Começar análise da fila” em Investigações.</div>'}</div>`;

      if (b) {
        const max = b.resultados[b.resultados.length - 1];
        html += `<div class="painel"><h3>Desempenho por volume</h3><p class="desc">Executado em ${esc(fmtDataHora(b.executadoEm))} · Node ${esc(b.ambiente.node)} · ${esc(b.ambiente.cpu)} · mediana de ${b.repeticoes} repetições.</p>
          <div class="tabela-wrap"><table><thead><tr><th class="num">Pedidos</th><th class="num">Geração</th><th class="num">Índices (Map)</th><th class="num">Auditoria</th><th class="num">Histórico (hash)</th><th class="num">Verificação</th><th class="num">Blockchain</th><th class="num">Memória</th><th class="num">Ocorrências</th><th class="num">F1</th><th>Alteração detectada</th><th>Rede detectou nó adulterado</th></tr></thead><tbody>
          ${b.resultados.map((r) => `<tr><td class="num">${fmtN(r.n)}</td><td class="num">${fmtN(r.geracaoMs, 1)} ms</td><td class="num">${fmtN(r.indiceMs, 2)} ms</td><td class="num">${fmtN(r.auditoriaMs, 1)} ms</td><td class="num">${fmtN(r.historicoMs, 1)} ms</td><td class="num">${fmtN(r.verificacaoMs, 1)} ms</td><td class="num">${r.blockchainMs !== undefined ? fmtN(r.blockchainMs, 0) + ' ms · ' + fmtN(r.blocos) + ' blocos' : '—'}</td><td class="num">${fmtN(r.memoriaMB, 1)} MB</td><td class="num">${fmtN(r.ocorrencias)}</td><td class="num">${fmtN(r.f1, 4)}</td><td>${r.adulteracaoDetectada ? selo('valido', 'sim') : selo('invalido', 'não')}</td><td>${r.blockchainDetectou === undefined ? '—' : r.blockchainDetectou && r.blocoFraudulentoRecusado ? selo('valido', 'sim') : selo('invalido', 'não')}</td></tr>`).join('')}
          </tbody></table></div></div>
          <div class="duas-col" style="margin-bottom:22px">
            <div class="painel"><h3>Busca: Array × Map</h3><p class="desc">${fmtN(max.consultas)} consultas de contrato por id em cada base. Tempo total (ms).</p>
              <div class="legenda"><span><i style="background:var(--serie-2)"></i>Array (sequencial, O(m))</span><span><i style="background:var(--roxo)"></i>Map (hash, O(1) médio)</span></div>
              <div class="barras">${b.resultados.map((r) => { const mx = Math.max.apply(null, b.resultados.map((x) => x.buscaArrayMs)); return `
                <div class="barra-linha" data-dica="${fmtN(r.n)} pedidos — Array: ${fmtN(r.buscaArrayMs, 2)} ms · Map: ${fmtN(r.buscaMapMs, 2)} ms"><span class="nome">${fmtN(r.n)} pedidos · Array</span><span class="barra-trilho"><i class="s2" style="width:${Math.max(0.4, r.buscaArrayMs / mx * 100)}%"></i></span><span class="valor">${fmtN(r.buscaArrayMs, 2)} ms</span></div>
                <div class="barra-linha" data-dica="${fmtN(r.n)} pedidos — Map: ${fmtN(r.buscaMapMs, 2)} ms"><span class="nome">${fmtN(r.n)} pedidos · Map</span><span class="barra-trilho"><i style="width:${Math.max(0.4, r.buscaMapMs / mx * 100)}%"></i></span><span class="valor">${fmtN(r.buscaMapMs, 2)} ms</span></div>`; }).join('')}</div>
              <p class="nota-fonte">Busca de ${fmtN(max.contratos)} contratos. O Map inclui ${fmtN(max.indiceMs, 2)} ms de construção do índice na maior base.</p>
            </div>
            <div class="painel"><h3>Fila própria × Array.shift</h3><p class="desc">Enfileirar e depois retirar ${fmtN(max.filaItens)} itens (10 × o tamanho da maior base).</p>
              ${graficoBarras([{ nome: 'Fila com funções (O(1))', valor: max.filaMs, texto: fmtN(max.filaMs, 2) + ' ms' }].concat(max.filaClasseMs !== undefined ? [{ nome: 'Fila com class (O(1))', valor: max.filaClasseMs, texto: fmtN(max.filaClasseMs, 2) + ' ms' }] : [], [{ nome: 'Array + shift (O(n))', valor: max.arrayShiftMs, texto: fmtN(max.arrayShiftMs, 2) + ' ms', classe: 's2' }]))}
              <p class="nota-fonte">Em volumes pequenos as diferenças ficam perto do ruído de medição; os números exibidos são as medições obtidas, sem ajuste.</p>
            </div>
          </div>
          ${max.arvoreFaixaMs !== undefined ? `<div class="painel"><h3>Busca por faixa: árvore binária × filter</h3><p class="desc">Tempo médio por consulta de faixa de valor, com um valor por pedido. Altura da árvore na maior base: ${fmtN(max.arvoreAltura)} (mínimo possível: ${Math.ceil(Math.log2(max.arvoreItens + 1))}).</p>
            ${graficoBarras([].concat.apply([], b.resultados.map((r) => [{ nome: fmtN(r.n) + ' · árvore', valor: r.arvoreFaixaMs, texto: fmtN(r.arvoreFaixaMs, 4) + ' ms' }, { nome: fmtN(r.n) + ' · filter', valor: r.arrayFaixaMs, texto: fmtN(r.arrayFaixaMs, 4) + ' ms', classe: 's2' }])))}
          </div>` : ''}`;
      } else {
        html += '<div class="alerta info">Nenhum benchmark registrado ainda. Clique em “Executar benchmark” (100, 1.000, 5.000 e 10.000 pedidos).</div>';
      }

      if (d.bpi && d.bpi.diagnostico) {
        const g = d.bpi.diagnostico, rb = d.bpi.resumo;
        const regras = Object.keys(g.regras).map((k) => ({ k, q: g.regras[k] })).sort((a, b2) => b2.q - a.q);
        const rotulosBpi = { alteracao_preco_posterior: 'Alteração posterior de preço', alteracao_quantidade_posterior: 'Alteração posterior de quantidade', faturamento_acima_recebido: 'Faturado acima do recebido', fatura_antes_recebimento: 'Fatura antes do recebimento', pagamento_multiplo: 'Compensação múltipla de fatura', fatura_cancelada: 'Fatura cancelada/estornada', data_inconsistente: 'Data de evento inconsistente' };
        html += `<div class="painel"><h3>Diagnóstico exploratório — BPI Challenge 2019 (base completa)</h3>
          <p class="desc">${esc(g.arquivo)} · ${fmtN(g.casos)} casos · ${fmtN(g.eventos)} eventos · ${fmtN(g.fornecedores)} fornecedores · ${fmtN(g.empresas)} empresas · eventos de ${fmtData(g.dataMin)} a ${fmtData(g.dataMax)}. Amostra analisada: ${fmtN(g.amostra.tamanho)} casos (${fmtN(g.amostra.eventos)} eventos), ${esc(g.amostra.metodo)}, semente ${esc(g.amostra.semente)}.</p>
          <div class="duas-col">
            <div><h4 style="margin:0 0 10px;font-weight:500">Casos por regra (base completa)</h4>${graficoBarras(regras.map((r2) => ({ nome: rotulosBpi[r2.k] || r2.k, valor: r2.q, texto: fmtN(r2.q) + ' · ' + fmtPct(r2.q / g.casos), dica: `${rotulosBpi[r2.k] || r2.k}: ${fmtN(r2.q)} de ${fmtN(g.casos)} casos` })))}
              <p class="nota-fonte">${fmtN(g.casosComOcorrencia)} casos (${fmtPct(g.casosComOcorrencia / g.casos)}) com ao menos uma inconsistência observável. Na amostra: ${fmtN(rb.suspeitos)} de ${fmtN(rb.pedidos)}.</p></div>
            <div><h4 style="margin:0 0 10px;font-weight:500">Atividades mais frequentes</h4>${graficoBarras(g.atividades.slice(0, 10).map((a) => ({ nome: a.atividade, valor: a.qtd, texto: fmtN(a.qtd) })))}</div>
          </div>
          <p class="nota-fonte">Valores monetários do log foram anonimizados pelos organizadores e não representam prejuízos reais. Regras do log real identificam padrões que merecem análise; não confirmam erro.</p>
        </div>`;
      } else {
        html += '<div class="alerta aviso">Amostra real BPI 2019 ainda não importada. Rode <code>npm run importar-bpi</code> após baixar o arquivo XES.</div>';
      }
      vista.innerHTML = html;

      $$('[data-n]').forEach((bt) => bt.addEventListener('click', async () => {
        if (bt.classList.contains('ativo')) return;
        bt.disabled = true;
        try {
          await api('/api/base', { corpo: { n: Number(bt.dataset.n) } });
          toast('Base sintética recarregada com ' + fmtN(Number(bt.dataset.n)) + ' pedidos.', 'ok');
          atualizarSino();
          paginaRelatorios();
        } catch (e) { toast(e.message, 'erro'); bt.disabled = false; }
      }));
      $('#btnBench').addEventListener('click', async (e) => {
        e.target.disabled = true;
        e.target.textContent = 'Executando… (pode levar ~1 min)';
        try { await api('/api/relatorios/benchmark', { corpo: {} }); toast('Benchmark concluído.', 'ok'); paginaRelatorios(); } catch (err) { toast(err.message, 'erro'); e.target.disabled = false; e.target.textContent = 'Executar benchmark'; }
      });
    } catch (e) { falha(e); }
  }

  function paginaConfiguracoes() {
    const opcoesTema = [
      { valor: 'escuro', nome: 'Escuro', descricao: 'A aparência original do ME ValueChain.' },
      { valor: 'claro', nome: 'Claro', descricao: 'Fundo claro para ambientes bem iluminados.' },
      { valor: 'alto-contraste', nome: 'Alto contraste', descricao: 'Preto, branco e amarelo, com bordas fortes.' },
    ];
    const opcoesTamanho = [
      { valor: 'normal', nome: 'Normal', amostra: 'Aa' },
      { valor: 'grande', nome: 'Grande', amostra: 'Aa' },
      { valor: 'maior', nome: 'Maior', amostra: 'Aa' },
    ];
    const nomeTema = () => opcoesTema.find((o) => o.valor === tema).nome;
    const chave = (id, rotulo, descricao, ligado) => `<label class="config-chave" for="${id}">
        <span class="config-chave-texto"><strong>${rotulo}</strong><small>${descricao}</small></span>
        <input type="checkbox" role="switch" id="${id}" ${ligado ? 'checked' : ''}><span class="interruptor" aria-hidden="true"></span>
      </label>`;

    vista.innerHTML = cabecalho('Configurações', 'Deixe a plataforma do jeito mais confortável para você. As escolhas ficam salvas neste navegador.',
      '<button class="btn" id="btnRestaurarConfig">Restaurar o padrão</button>') + `
      <div class="config-grade">
        <section class="painel config-bloco config-largo" aria-labelledby="temaTitulo">
          <h2 id="temaTitulo"><span aria-hidden="true">🎨</span> Tema</h2>
          <p class="desc">Escolha as cores da interface.</p>
          <fieldset class="config-temas">
            <legend class="sr-only">Tema da plataforma</legend>
            ${opcoesTema.map((o) => `<label class="config-tema">
              <input type="radio" name="tema" value="${o.valor}" ${tema === o.valor ? 'checked' : ''}>
              <span class="previa previa-${o.valor}" aria-hidden="true"><i class="pv-lateral"></i><i class="pv-titulo"></i><i class="pv-linha"></i><i class="pv-linha curta"></i><i class="pv-botao"></i></span>
              <span class="config-tema-nome"><strong>${o.nome}</strong><small>${o.descricao}</small></span>
            </label>`).join('')}
          </fieldset>
        </section>
        <section class="painel config-bloco" aria-labelledby="textoTitulo">
          <h2 id="textoTitulo"><span aria-hidden="true">🔠</span> Tamanho do texto</h2>
          <p class="desc">Amplia textos, botões e espaços da plataforma inteira.</p>
          <fieldset class="config-tamanhos">
            <legend class="sr-only">Tamanho do texto</legend>
            ${opcoesTamanho.map((o, i) => `<label class="config-tamanho">
              <input type="radio" name="tamanhoTexto" value="${o.valor}" ${tamanhoTexto === o.valor ? 'checked' : ''}>
              <span class="amostra" style="font-size:${16 + i * 5}px" aria-hidden="true">${o.amostra}</span><span>${o.nome}</span>
            </label>`).join('')}
          </fieldset>
          <p class="config-exemplo"><b>Exemplo:</b> a fatura NF000033-1 cobrou <b>R$ 221,52</b> a mais do que o contrato permite.</p>
        </section>
        <section class="painel config-bloco" aria-labelledby="usoTitulo">
          <h2 id="usoTitulo"><span aria-hidden="true">⚙️</span> Movimento e teclado</h2>
          <p class="desc">Preferências de uso.</p>
          ${chave('reduzirAnimacoes', 'Reduzir animações', 'Desliga transições e efeitos. A preferência do sistema também é respeitada.', reduzirAnimacoes)}
          ${chave('atalhosTeclado', 'Atalhos de teclado', 'Ctrl+K e / para buscar, teclas 1–9 e Enter na análise, setas no tour. Esc e Tab funcionam sempre.', atalhosTecladoAtivos)}
        </section>
      </div>
      <p class="config-resumo" id="configResumo"></p>`;

    function resumir() {
      const tam = opcoesTamanho.find((o) => o.valor === tamanhoTexto).nome.toLowerCase();
      $('#configResumo').textContent = `Agora: tema ${nomeTema().toLowerCase()} · texto ${tam} · animações ${reduzirAnimacoes ? 'reduzidas' : 'normais'} · atalhos ${atalhosTecladoAtivos ? 'ligados' : 'desligados'}.`;
    }
    resumir();

    $$('input[name="tema"]', vista).forEach((input) => input.addEventListener('change', () => {
      if (!input.checked || !temasDisponiveis.includes(input.value)) return;
      aplicarTema(input.value);
      resumir();
      anunciar(`Tema ${nomeTema()} aplicado.`);
    }));
    $$('input[name="tamanhoTexto"]', vista).forEach((input) => input.addEventListener('change', () => {
      if (!input.checked) return;
      aplicarTamanhoTexto(input.value);
      resumir();
      anunciar(`Tamanho do texto: ${opcoesTamanho.find((o) => o.valor === tamanhoTexto).nome}.`);
    }));
    $('#reduzirAnimacoes').addEventListener('change', (event) => {
      aplicarReducaoAnimacoes(event.currentTarget.checked);
      resumir();
      anunciar(reduzirAnimacoes ? 'Animações reduzidas.' : 'Animações normais.');
    });
    $('#atalhosTeclado').addEventListener('change', (event) => {
      aplicarAtalhosTeclado(event.currentTarget.checked);
      resumir();
      anunciar(atalhosTecladoAtivos ? 'Atalhos de teclado ligados.' : 'Atalhos de teclado desligados.');
    });
    $('#btnRestaurarConfig').addEventListener('click', () => {
      aplicarTema('escuro'); aplicarTamanhoTexto('normal'); aplicarReducaoAnimacoes(false); aplicarAtalhosTeclado(true);
      paginaConfiguracoes();
      toast('Configurações restauradas para o padrão.', 'ok');
    });
  }

  // ---------------------------------------------------------------- ETAPAS DO FLUXO (páginas explicativas)
  const ETAPAS = [
    { chave: 'pedido', nome: 'Pedido', icone: 'fluxo_pedido.png' },
    { chave: 'faturamento', nome: 'Faturamento', icone: 'fluxo_faturamento.png' },
    { chave: 'validacao', nome: 'Validação', icone: 'fluxo_validacao.png' },
    { chave: 'recuperacao', nome: 'Recuperação de valor', icone: 'fluxo_recuperacao.png' },
  ];

  function blocoTexto(titulo, html) {
    return `<div class="painel"><h3>${esc(titulo)}</h3><div class="texto-etapa">${html}</div></div>`;
  }

  function comparativoExemplo(ex) {
    if (!ex) return '<div class="vazio">Sem exemplo disponível.</div>';
    if (ex.caso) {
      const c = ex.caso;
      return `<p>Item <b class="mono">${esc(c.id)}</b> · ${esc(c.fornecedorNome)} · ${esc(c.categoriaItem)}</p>
        <div class="tabela-wrap"><table><thead><tr><th>Data</th><th>Evento</th><th class="num">Valor acumulado*</th></tr></thead><tbody>
        ${c.eventos.slice(0, 10).map((e) => `<tr><td>${esc(fmtDataHora(e.data))}</td><td>${esc(e.atividade)}</td><td class="num">${fmtDinheiro(e.valorCentavos)}</td></tr>`).join('')}
        </tbody></table></div>`;
    }
    const p = ex.pedido, v = ex.vigente, f = p.faturas[0];
    const linha = (rot, a, b) => `<tr><td>${rot}</td><td class="num">${a}</td><td class="num" style="${a !== b ? 'color:#ffa3a3;font-weight:600' : ''}">${b}</td></tr>`;
    return `<p>Pedido <b class="mono">${esc(p.id)}</b> · ${esc(ex.fornecedor.nome)} · ${esc(ex.produto.nome)}</p>
      <div class="tabela-wrap"><table><thead><tr><th></th><th class="num">Combinado no contrato</th><th class="num">Cobrado na nota ${esc(f.id)}</th></tr></thead><tbody>
      ${linha('Quantidade', fmtN(p.quantidade), fmtN(f.quantidade))}
      ${linha('Preço unitário', fmtDinheiro(v.precoUnit), fmtDinheiro(f.precoUnit))}
      ${linha('Desconto', v.descontoPct + '%', f.descontoPct + '%')}
      ${linha('Frete', fmtDinheiro(v.freteCentavos), fmtDinheiro(f.freteCentavos))}
      ${linha('<b>Total</b>', fmtDinheiro(ex.linha.esperadoCentavos), fmtDinheiro(ex.linha.faturadoCentavos))}
      </tbody></table></div>`;
  }

  async function paginaEtapa(params, chave) {
    const idx = Math.max(0, ETAPAS.findIndex((e) => e.chave === chave));
    const etapa = ETAPAS[idx];
    carregando();
    let d;
    try { d = await api(comFonte('/api/etapas')); } catch (e) { falha(e); return; }
    const r = d.resumo, bpi = estado.fonte === 'bpi';
    estado.resumo = r;
    const oc = d.exemplo && d.exemplo.ocorrencias[0];

    let conteudo = '';
    if (etapa.chave === 'pedido') {
      conteudo = `
        <div class="grade-kpi">
          ${kpi(bpi ? 'Itens de pedido' : 'Pedidos de compra', fmtN(d.pedido.pedidos), bpi ? 'amostra real BPI 2019' : 'base simulada', true)}
          ${bpi ? kpi('Eventos registrados', fmtN(d.pedido.eventos), 'criação, recebimento, fatura, pagamento…') : kpi('Contratos negociados', fmtN(d.pedido.contratos), fmtN(d.pedido.contratosComReajuste) + ' com reajuste autorizado')}
          ${kpi('Fornecedores', fmtN(d.pedido.fornecedores), bpi ? fmtN(d.pedido.compradores) + ' empresas compradoras' : fmtN(d.pedido.compradores) + ' unidades compradoras')}
          ${kpi(bpi ? 'Valor dos itens' : 'Valor negociado', fmtCompacto(r.volumeNegociadoCentavos), bpi ? 'EUR anonimizado' : fmtN(d.pedido.unidades) + ' unidades compradas')}
        </div>
        <div class="duas-col" style="margin-bottom:22px">
          ${blocoTexto('O que acontece nesta etapa', `
            <p>Tudo começa na <b>negociação</b>: comprador e fornecedor fecham um contrato com <b>preço, desconto e frete</b>. Depois a empresa emite <b>pedidos</b> usando esse contrato.</p>
            <p>O ME ValueChain guarda o que foi combinado, inclusive as <b>versões</b> do contrato (por exemplo, um reajuste autorizado em julho). É contra esse combinado que tudo será conferido depois.</p>
            <p class="destaque-etapa">Pergunta que esta etapa responde: <b>“O que exatamente foi combinado para esta compra?”</b></p>`)}
          ${blocoTexto('Como o sistema faz', `
            <ul>
              <li>Cada contrato, fornecedor e pedido é um <b>objeto</b>; as listas ficam em <b>arrays</b>.</li>
              <li>Contratos e pedidos são indexados num <b>Map</b>: achar o contrato de um pedido é instantâneo, em vez de percorrer a lista inteira.</li>
              <li>A versão do contrato válida na data do pedido é encontrada por <b>busca binária recursiva</b>.</li>
              <li>Na empresa real, esses dados viriam do sistema de compras (ERP / plataforma do Mercado Eletrônico).</li>
            </ul>`)}
        </div>
        ${blocoTexto(bpi ? 'Exemplo da base real' : 'Exemplo: o que foi combinado em um pedido', comparativoExemplo(d.exemplo))}`;
    } else if (etapa.chave === 'faturamento') {
      conteudo = `
        <div class="grade-kpi">
          ${kpi('Notas / faturas', fmtN(d.faturamento.faturas), 'registradas na base', true)}
          ${kpi('Recebimentos', fmtN(d.faturamento.recebimentos), 'entregas conferidas no almoxarifado')}
          ${kpi('Pagamentos', fmtN(d.faturamento.pagamentos), bpi ? 'compensações de fatura' : 'quitações de fatura')}
          ${bpi ? kpi('Valor dos itens', fmtCompacto(r.volumeFaturadoCentavos), 'EUR anonimizado') : kpi('Cobrado a mais', fmtCompacto(r.volumeFaturadoCentavos - r.volumeNegociadoCentavos), 'faturado ' + fmtCompacto(r.volumeFaturadoCentavos) + ' × combinado ' + fmtCompacto(r.volumeNegociadoCentavos))}
        </div>
        <div class="duas-col" style="margin-bottom:22px">
          ${blocoTexto('O que acontece nesta etapa', `
            <p>O fornecedor <b>entrega</b> a mercadoria, emite a <b>nota fiscal</b> e a empresa <b>paga</b>. É aqui que os problemas aparecem: preço diferente, desconto esquecido, frete cobrado, quantidade a mais, nota repetida.</p>
            <p>O sistema compara, item por item, <b>combinado × entregue × cobrado × pago</b>. Tudo em centavos inteiros, para não haver erro de arredondamento.</p>
            <p class="destaque-etapa">Pergunta que esta etapa responde: <b>“O que foi cobrado e pago bate com o combinado?”</b></p>`)}
          ${blocoTexto('Cuidados para não acusar errado', `
            <ul>
              ${bpi ? '' : `<li><b>${fmtN(d.faturamento.reprocessados)}</b> notas chegaram duplicadas por falha de sistema (mesmo número). Um <b>Set</b> reconhece e ignora: não é cobrança em dobro.</li>
              <li><b>${fmtN(d.faturamento.entregasParciais)}</b> pedidos foram entregues em partes, com duas notas corretas: <b>não</b> são marcados como duplicidade.</li>
              <li><b>${fmtN(d.faturamento.excecoesAutorizadas)}</b> pedidos têm frete extra <b>autorizado</b>: também não são marcados.</li>`}
              <li>Diferenças de até 5 centavos (arredondamento) são toleradas.</li>
              <li>Reajustes de preço só são aceitos se a nova versão do contrato já valia na data do pedido.</li>
            </ul>`)}
        </div>
        ${blocoTexto('Exemplo: combinado × cobrado', comparativoExemplo(d.exemplo) + (oc ? `<div class="evidencia" style="margin-top:14px"><b>${esc(oc.rotulo)}:</b> ${esc(oc.evidencia)}</div>` : ''))}`;
    } else if (etapa.chave === 'validacao') {
      const cats = Object.keys(r.porCategoria).map((k) => r.porCategoria[k]).sort((a, b) => b.qtd - a.qtd);
      conteudo = `
        <div class="grade-kpi">
          ${kpi('Compras conferidas', fmtN(r.pedidos), fmtN(r.conformes) + ' sem nenhum problema')}
          ${kpi('Suspeitas encontradas', fmtN(r.ocorrencias), fmtN(r.suspeitos) + ' pedidos envolvidos', true)}
          ${kpi('Aguardando análise', fmtN(r.filaPendentes), 'na fila, por ordem de chegada')}
          ${kpi('Erros confirmados', fmtN(r.porEstado.confirmada + r.porEstado.resolvida), fmtN(r.porEstado.descartada) + ' descartadas pelo analista')}
        </div>
        <div class="duas-col" style="margin-bottom:22px">
          ${blocoTexto('O que acontece nesta etapa', `
            <p>Cada diferença encontrada vira uma <b>suspeita</b>, nunca uma acusação. Ela entra numa <b>fila</b> e um analista humano decide:</p>
            <ul>
              <li><b>Confirmar o erro</b>: o fornecedor cobrou errado de fato;</li>
              <li><b>Descartar</b>: havia explicação válida (ex.: aumento combinado por e-mail).</li>
            </ul>
            <p>Toda decisão fica registrada no <b>histórico verificável</b>, com quem decidiu e quando, e não pode ser apagada escondido.</p>
            <p class="destaque-etapa">Pergunta que esta etapa responde: <b>“Isso é erro mesmo ou tem explicação?”</b></p>`)}
          ${blocoTexto('Tipos de problema encontrados agora', graficoBarras(cats.map((c) => ({ nome: c.rotulo, valor: c.qtd, texto: fmtN(c.qtd), dica: `${c.rotulo}: ${fmtN(c.qtd)} · ${fmtDinheiro(c.valorCentavos)}` }))))}
        </div>
        ${blocoTexto('Como o sistema faz', `<ul>
          <li>A <b>fila</b> foi programada do zero (sem usar classes): quem entra primeiro é analisado primeiro, e inserir/retirar é instantâneo, mesmo com milhares de itens.</li>
          <li>Também existe a visão <b>“maior impacto”</b>, que ordena pelo valor, para o analista priorizar sem bagunçar a fila.</li>
          <li>Cada evento vai para uma <b>lista ligada</b> em que cada registro guarda o código (hash SHA-256) do anterior: alterar algo no passado quebra a corrente e é detectado.</li>
        </ul>`)}`;
    } else {
      const taxa = r.confirmadoCentavos ? r.recuperadoCentavos / r.confirmadoCentavos : 0;
      conteudo = `
        <div class="grade-kpi">
          ${kpi('1. Apontado pelo sistema', fmtCompacto(r.sinalizadoCentavos), bpi ? 'exposição (EUR anonimizado)' : fmtPct(r.sinalizadoCentavos / (r.volumeNegociadoCentavos || 1), 2) + ' do valor negociado')}
          ${kpi('2. Confirmado como erro', fmtCompacto(r.confirmadoCentavos), 'após análise humana', true)}
          ${kpi('3. Recuperado', fmtCompacto(r.recuperadoCentavos), r.confirmadoCentavos ? fmtPct(taxa) + ' do confirmado' : 'ainda nada confirmado')}
          ${kpi('Casos resolvidos', fmtN(r.porEstado.resolvida), fmtN(r.porEstado.confirmada) + ' confirmados aguardando')}
        </div>
        <div class="duas-col" style="margin-bottom:22px">
          ${blocoTexto('O que acontece nesta etapa', `
            <p>Com o erro confirmado, a empresa <b>cobra o fornecedor</b>: solicita estorno, desconto em notas futuras ou reembolso do valor pago indevidamente. Quando o dinheiro volta, o analista registra o <b>valor recuperado</b>.</p>
            <p>O sistema mostra os três números separadamente: o valor <b>apontado</b> não significa perda comprovada, e o valor <b>confirmado</b> não representa dinheiro já devolvido.</p>
            <p class="destaque-etapa">Pergunta que esta etapa responde: <b>“Quanto valor foi efetivamente recuperado pela empresa?”</b></p>`)}
          ${blocoTexto('Do apontado ao recuperado', graficoBarras([
            { nome: 'Apontado', valor: r.sinalizadoCentavos, texto: fmtCompacto(r.sinalizadoCentavos) },
            { nome: 'Confirmado', valor: r.confirmadoCentavos, texto: fmtCompacto(r.confirmadoCentavos) },
            { nome: 'Recuperado', valor: r.recuperadoCentavos, texto: fmtCompacto(r.recuperadoCentavos) },
          ]) + '<p class="nota-fonte">No protótipo, a cobrança ao fornecedor é simulada: o analista informa o valor recebido.</p>')}
        </div>`;
    }

    const anterior = ETAPAS[idx - 1], proxima = ETAPAS[idx + 1];
    const destino = { pedido: ['#/pedidos', 'Ver todos os pedidos'], faturamento: ['#/pedidos?ordem=divergencia', 'Ver pedidos com maior diferença'], validacao: ['#/investigacoes', 'Ir para a fila de investigações'], recuperacao: ['#/investigacoes?aba=recuperacao', 'Acompanhar recuperação'] }[etapa.chave];
    vista.innerHTML = `
      <div class="etapas-trilha" role="tablist" aria-label="Etapas do fluxo">
        ${ETAPAS.map((e, i) => `<a href="#/etapa/${e.chave}" class="etapa-passo ${i === idx ? 'ativo' : ''} ${i < idx ? 'feito' : ''}" role="tab" aria-selected="${i === idx}">
          <span class="caixa"><img src="/assets/icons/${e.icone}" alt=""></span><span><small>Etapa ${i + 1}</small>${esc(e.nome)}</span></a>`).join('<span class="etapa-liga"></span>')}
      </div>
      ${cabecalho('Etapa ' + (idx + 1) + ' · ' + etapa.nome, {
        pedido: 'Onde nasce o combinado: contratos, versões e pedidos de compra.',
        faturamento: 'Onde o combinado é comparado com o que foi entregue, cobrado e pago.',
        validacao: 'Onde as diferenças viram suspeitas e um analista decide se são erros.',
        recuperacao: 'Onde o erro confirmado vira dinheiro de volta para a empresa.',
      }[etapa.chave], seletorFonte())}
      ${conteudo}
      <div class="etapa-nav">
        ${anterior ? `<a class="btn" href="#/etapa/${anterior.chave}">‹ ${esc(anterior.nome)}</a>` : '<a class="btn" href="#/inicio">‹ Início</a>'}
        <a class="btn primario" href="${destino[0]}">${esc(destino[1])}</a>
        ${proxima ? `<a class="btn" href="#/etapa/${proxima.chave}">${esc(proxima.nome)} ›</a>` : '<a class="btn" href="#/relatorios">Relatórios ›</a>'}
      </div>
      ${notaFonte()}`;
    ligarSeletorFonte(() => paginaEtapa(params, chave));
  }

  // ---------------------------------------------------------------- glossário
  // Os termos ficam em public/js/glossario.js (window.GLOSSARIO); aqui só desenhamos a página e a busca.
  function paginaGlossario() {
    const grupos = window.GLOSSARIO || [];
    const total = grupos.reduce((soma, g) => soma + g.termos.length, 0);
    const semAcento = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    vista.innerHTML = cabecalho('Glossário', 'O que significa cada termo usado na plataforma, em linguagem simples.') + `
      <div class="filtros">
        <input class="campo" id="gBusca" type="search" aria-label="Buscar no glossário" placeholder="Buscar termo (ex.: hash, ocorrência, quórum)" style="flex:1;min-width:220px">
      </div>
      <div id="gLista"></div>`;

    function desenhar(filtro) {
      const f = semAcento(filtro || '');
      const bate = (t) => !f || semAcento(t.termo + ' ' + t.definicao).includes(f);
      const visiveis = grupos.map((g) => ({ grupo: g.grupo, termos: g.termos.filter(bate) })).filter((g) => g.termos.length);
      const qtd = visiveis.reduce((soma, g) => soma + g.termos.length, 0);
      $('#gLista').innerHTML = !qtd
        ? '<div class="vazio">Nenhum termo encontrado.</div>'
        : visiveis.map((g) => `<section class="painel" aria-label="${esc(g.grupo)}">
            <h2 style="margin-top:0">${esc(g.grupo)}</h2>
            <dl style="margin:0">${g.termos.map((t) => `
              <dt style="font-weight:600;margin-top:14px">${esc(t.termo)}</dt>
              <dd style="margin:4px 0 0;color:var(--texto-2)">${esc(t.definicao)}${t.onde ? ` <span style="color:var(--texto-3)">· Onde ver: ${esc(t.onde)}</span>` : ''}</dd>`).join('')}
            </dl>
          </section>`).join('');
      return qtd;
    }
    desenhar('');
    $('#gBusca').addEventListener('input', debounce((e) => {
      const qtd = desenhar(e.target.value);
      anunciar(qtd === 0 ? 'Nenhum termo encontrado.' : qtd === total ? `${total} termos.` : `${qtd} termo(s) encontrado(s).`);
    }, 250));
  }

  // ---------------------------------------------------------------- roteador
  const ROTAS = {
    inicio: paginaInicio,
    investigacoes: paginaInvestigacoes,
    pedidos: paginaPedidos,
    historico: paginaHistorico,
    recuperacao: paginaRecuperacao,
    relatorios: paginaRelatorios,
    configuracoes: paginaConfiguracoes,
    glossario: paginaGlossario,
    etapa: paginaEtapa,
  };

  let navegacaoAtual = 0;
  async function rotear() {
    const idNavegacao = ++navegacaoAtual;
    const hash = location.hash.replace(/^#\/?/, '') || 'inicio';
    const [caminho, qs] = hash.split('?');
    const fonteURL = new URLSearchParams(qs || '').get('fonte');
    if (fonteURL && fonteURL !== estado.fonte) definirFonte(fonteURL);
    const [nome, sub] = caminho.split('/');
    const rota = ROTAS[nome] ? nome : 'inicio';
    fecharGaveta();
    fecharMenus();
    $('#sidebar').classList.remove('aberta');
    $('#btnMenu').setAttribute('aria-expanded', 'false');
    $('#btnMenu').setAttribute('aria-label', 'Abrir menu principal');
    $$('.nav a').forEach((a) => {
      const ativo = a.dataset.rota === rota || (rota === 'etapa' && a.dataset.rota === 'inicio') || (rota === 'recuperacao' && a.dataset.rota === 'investigacoes');
      a.classList.toggle('ativo', ativo);
      if (ativo) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const tituloRota = $(`.nav a[data-rota="${rota}"]`);
    document.title = (rota === 'inicio' || rota === 'etapa' ? '' : tituloRota ? tituloRota.textContent.trim() + ' — ' : rota === 'configuracoes' ? 'Configurações — ' : rota === 'glossario' ? 'Glossário — ' : 'Recuperação — ') + 'ME ValueChain';
    window.scrollTo(0, 0);
    atualizarSeloBase();
    await ROTAS[rota](new URLSearchParams(qs || ''), sub);
    if (idNavegacao !== navegacaoAtual || tour.ativo) return;
    const titulo = $('#vista h1');
    if (titulo) anunciar(`Página ${rota === 'inicio' ? 'Início' : titulo.textContent.trim().replace(/\s+/g, ' ')} carregada.`);
  }

  async function iniciar() {
    try {
      const me = await api('/api/me');
      estado.usuario = me.usuario;
      $('#btnAvatar').textContent = me.usuario.sigla;
      const r = await api('/api/resumo?fonte=sintetico');
      estado.resumo = r;
      if (!r.disponivelBpi && estado.fonte === 'bpi') estado.fonte = 'sintetico';
    } catch (e) { return; }
    atualizarSino();
    window.addEventListener('hashchange', rotear);
    rotear();
    if (!localStorage.getItem('vc_tour_visto')) setTimeout(() => iniciarTour(PASSOS_TOUR), 900);
  }
  iniciar();
})();
