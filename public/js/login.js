// Tela de login e cadastro.
(function () {
  const $ = (id) => document.getElementById(id);

  async function enviar(url, corpo) {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), credentials: 'same-origin' });
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(dados.erro || 'Não foi possível concluir. Tente novamente.');
    return dados;
  }

  function alternar(mostrarCadastro) {
    $('formEntrar').hidden = mostrarCadastro;
    $('formCadastro').hidden = !mostrarCadastro;
    (mostrarCadastro ? $('cNome') : $('email')).focus();
  }

  document.querySelectorAll('[data-alternar]').forEach((b) => b.addEventListener('click', () => {
    const campo = $(b.dataset.alternar);
    const mostrar = campo.type === 'password';
    campo.type = mostrar ? 'text' : 'password';
    b.textContent = mostrar ? 'Ocultar' : 'Mostrar';
  }));
  $('irCadastro').addEventListener('click', () => alternar(true));
  $('irEntrar').addEventListener('click', () => alternar(false));

  $('formEntrar').addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button[type=submit]');
    $('erroEntrar').textContent = '';
    if (!$('email').value || !$('senha').value) { $('erroEntrar').textContent = 'Preencha e-mail e senha.'; return; }
    botao.disabled = true; botao.textContent = 'Entrando...';
    try {
      await enviar('/api/login', { email: $('email').value, senha: $('senha').value });
      location.href = '/';
    } catch (err) {
      $('erroEntrar').textContent = err.message;
      botao.disabled = false; botao.textContent = 'Entrar';
    }
  });

  $('formCadastro').addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button[type=submit]');
    $('erroCadastro').textContent = '';
    botao.disabled = true;
    try {
      await enviar('/api/cadastro', { nome: $('cNome').value, email: $('cEmail').value, senha: $('cSenha').value });
      await enviar('/api/login', { email: $('cEmail').value, senha: $('cSenha').value });
      location.href = '/';
    } catch (err) {
      $('erroCadastro').textContent = err.message;
      botao.disabled = false;
    }
  });
  $('preencherDemo').addEventListener('click', () => {
    alternar(false);
    $('email').value = 'auditor@valuechain.local';
    $('senha').value = 'ValueChain@2026';
    $('erroEntrar').textContent = '';
    $('formEntrar').querySelector('button[type=submit]').focus();
  });
  $('email').focus();
})();
