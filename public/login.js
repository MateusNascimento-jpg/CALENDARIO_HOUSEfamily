// ====== Login do Bueno's Dias ======
// Rotas (depois do # na URL, funcionam em hospedagem estática):
//   #/entrar        escolher quem é você
//   #/entrar/<id>   PIN de 4 dígitos dessa pessoa (e o e-mail, só no 1º acesso do aparelho)
//   #/esqueci       pedir o link de redefinição por e-mail
//   #/redefinir     criar PIN novo (o link do e-mail volta para cá)
//   #/sair          encerra a sessão
//   #/ (ou vazio)   calendário, só com sessão
// Contas: Supabase Auth, uma por pessoa. Usa do dados.js: db, PESSOAS, pessoasProntas.

// O Supabase exige senha de 6+ caracteres; o sufixo completa o PIN de 4.
// Ele está no código público, então não deixa o PIN mais forte: quem protege é o limite de tentativas do Supabase.
const SUFIXO_PIN = '-bd';
const SESSAO = 'bd-sessao';                         // id da pessoa logada neste aparelho
const EMAILS = 'bd-emails';                         // { idDaPessoa: email } salvos neste aparelho

const emailsSalvos = () => JSON.parse(localStorage.getItem(EMAILS) || '{}');
const guardarEmail = (pessoaId, email) =>
  localStorage.setItem(EMAILS, JSON.stringify({ ...emailsSalvos(), [pessoaId]: email }));

// Os links do e-mail voltam como /?redefinir&code=... ou /?confirmado&code=...; lido antes do Supabase limpar a URL
const parametros = new URLSearchParams(location.search);
const veioDoEmail = !parametros.has('code') ? null : parametros.has('confirmado') ? 'confirmado' : 'redefinir';
// Link vencido ou já usado volta com error_code no lugar de code
let recado = parametros.has('error_code') || location.hash.includes('error_code=')
  ? 'Este link venceu ou já foi usado. Toque no seu nome para continuar.' : ''; // aparece em "Quem é você?"
let temSessao = false;                              // há sessão do Supabase neste aparelho?

const auth = {
  // Devolve null se entrou, ou a mensagem de erro para mostrar
  async entrar(pessoa, pin, email) {
    const { data, error } = await db.auth.signInWithPassword({ email, password: pin + SUFIXO_PIN });
    if (error?.status === 429) return 'Muitas tentativas. Espere alguns minutos e tente de novo.';
    if (error) return 'E-mail ou PIN incorreto. Tente de novo.';
    if (data.user.id !== pessoa.user_id) {          // a conta existe, mas não é desta pessoa
      await db.auth.signOut();
      return `Esse e-mail não é da conta de ${pessoa.nome}.`;
    }
    temSessao = true;
    return null;
  },
  pedirRedefinicao: (email) => db.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/?redefinir` }),
  // Cria a conta; ela só vê a agenda depois de confirmar o e-mail E se o e-mail estiver nos convites
  cadastrar: (email, pin) => db.auth.signUp({
    email,
    password: pin + SUFIXO_PIN,
    options: { emailRedirectTo: `${location.origin}/?confirmado` },
  }),
  async salvarPinNovo(pin) {
    const { data, error } = await db.auth.updateUser({ password: pin + SUFIXO_PIN });
    if (error) throw error;
    return data.user;
  },
};

// ====== Elementos ======
const telaLogin = document.getElementById('login');
const telaApp = document.getElementById('app');
const card = document.getElementById('login-card');
const video = document.getElementById('login-video');
const passos = document.querySelectorAll('.login-step');

// ====== Caixinhas do PIN ======
// Cada .pin tem um <input> real por cima de 4 caixas desenhadas.
function prepararPin(input) {
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').slice(0, 4); // só números, no máximo 4
    desenharPin(input);
    if (input.value.length === 4) input.dispatchEvent(new CustomEvent('completo'));
  });
  input.addEventListener('focus', () => desenharPin(input));
}

function desenharPin(input) {
  const caixas = input.parentElement.querySelectorAll('.pin-box');
  caixas.forEach((caixa, i) => {
    caixa.classList.toggle('filled', i < input.value.length);
    caixa.classList.toggle('current', i === Math.min(input.value.length, 3));
  });
}

function limparPin(input) {
  input.value = '';
  desenharPin(input);
}

function tremer(input) {
  const pin = input.parentElement;
  pin.classList.remove('shake');
  void pin.offsetWidth; // reinicia a animação
  pin.classList.add('shake');
}

function mensagem(el, texto, erro = false) {
  el.textContent = texto;
  el.classList.toggle('error', erro);
}

document.querySelectorAll('.pin-input').forEach(prepararPin);

// ====== Passo 1: quem é você? ======
const lista = document.getElementById('login-people');
const quemMsg = document.getElementById('quem-msg');

function desenharPessoas() {
  if (PESSOAS.length === 0) lista.textContent = 'Ainda não há pessoas cadastradas.';
  for (const p of PESSOAS) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'login-person';
    botao.setAttribute('aria-label', `Entrar como ${p.nome}`);
    const avatar = document.createElement('span');
    avatar.className = 'login-avatar';
    preencherAvatar(avatar, p);
    const nome = document.createElement('span');
    nome.textContent = p.nome;
    botao.append(avatar, nome);
    botao.addEventListener('click', () => {
      recado = '';                                  // já foi lido
      location.hash = `#/entrar/${p.id}`;
    });
    lista.append(botao);
  }
}

// ====== Passo 2: e-mail (1ª vez) e PIN ======
const formPin = document.getElementById('form-pin');
const pinInput = document.getElementById('pin-input');
const pinMsg = document.getElementById('pin-msg');
const pinEmail = document.getElementById('pin-email');
const pinEmailRotulo = document.getElementById('pin-email-rotulo');
const trocarEmail = document.getElementById('trocar-email');
let pessoaAtual = null;

function mostrarCampoEmail(mostrar) {
  pinEmail.hidden = !mostrar;
  pinEmailRotulo.hidden = !mostrar;
  trocarEmail.hidden = mostrar;
}

trocarEmail.addEventListener('click', () => {
  pinEmail.value = '';
  mostrarCampoEmail(true);
  pinEmail.focus();
});

pinInput.addEventListener('completo', () => formPin.requestSubmit());

formPin.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = pinEmail.value.trim();
  if (!email || !pinEmail.checkValidity()) {
    mensagem(pinMsg, 'Digite seu e-mail, como nome@gmail.com.', true);
    mostrarCampoEmail(true);
    return pinEmail.focus();
  }
  if (pinInput.value.length !== 4) {
    mensagem(pinMsg, 'Digite os 4 números do seu PIN.', true);
    tremer(pinInput);
    return pinInput.focus();
  }
  const botao = formPin.querySelector('.login-btn');
  botao.disabled = true;
  mensagem(pinMsg, 'Conferindo...');
  const falha = await auth.entrar(pessoaAtual, pinInput.value, email);
  botao.disabled = false;
  if (falha) {
    mensagem(pinMsg, falha, true);
    tremer(pinInput);
    limparPin(pinInput);
    return pinInput.focus();
  }
  guardarEmail(pessoaAtual.id, email);
  localStorage.setItem(SESSAO, pessoaAtual.id);
  location.hash = '#/';
});

// ====== Passo 2b: primeiro acesso (cadastro pelo convite) ======
const formCadastro = document.getElementById('form-cadastro');
const cadEmail = document.getElementById('cad-email');
const cadPin = document.getElementById('cad-pin');
const cadConf = document.getElementById('cad-conf');
const cadMsg = document.getElementById('cad-msg');

cadPin.addEventListener('completo', () => cadConf.focus());

formCadastro.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = cadEmail.value.trim().toLowerCase();
  if (!email || !cadEmail.checkValidity()) {
    mensagem(cadMsg, 'Digite o e-mail do seu convite, como nome@gmail.com.', true);
    return cadEmail.focus();
  }
  if (cadPin.value.length !== 4) {
    mensagem(cadMsg, 'O PIN precisa ter 4 números.', true);
    tremer(cadPin);
    return cadPin.focus();
  }
  if (cadConf.value !== cadPin.value) {
    mensagem(cadMsg, 'Os dois PINs não são iguais. Repita o mesmo PIN.', true);
    tremer(cadConf);
    limparPin(cadConf);
    return cadConf.focus();
  }
  const botao = formCadastro.querySelector('.login-btn');
  botao.disabled = true;
  mensagem(cadMsg, 'Criando...');
  const { data, error } = await auth.cadastrar(email, cadPin.value);
  botao.disabled = false;
  if (error?.status === 429) return mensagem(cadMsg, 'Muitas tentativas. Espere alguns minutos e tente de novo.', true);
  if (error) return mensagem(cadMsg, 'Não foi possível criar a conta. Confira o e-mail e tente de novo.', true);
  // Conta já confirmada: o Supabase não dá erro nem manda e-mail, só devolve identities vazio
  if (!data.user?.identities?.length) {
    return mensagem(cadMsg, 'Este e-mail já tem conta, então não enviamos link. Confira se é o e-mail do convite, recarregue a página e entre com o seu PIN.', true);
  }
  guardarEmail(pessoaAtual.id, email);
  limparPin(cadPin);
  limparPin(cadConf);
  // Conta criada antes e ainda sem confirmar: o Supabase manda outro link, mas ignora o PIN novo.
  // Ele só reenvia depois de 60 s, então 30 s de diferença separam o reenvio do primeiro envio.
  const reenvio = new Date(data.user.confirmation_sent_at) - new Date(data.user.created_at) > 30_000;
  mensagem(cadMsg, reenvio
    ? 'Enviamos um link novo, e só ele vale (olhe também o Spam). Seu PIN continua sendo o do primeiro cadastro. Se não lembrar, confirme o e-mail e use "Esqueci meu PIN".'
    : 'Quase lá! Abra o link que enviamos para o seu e-mail, neste mesmo aparelho, para confirmar. Se não chegar, olhe o Spam.');
});

// Volta do link de confirmação: a conta já foi ligada à pessoa pelo banco (se o e-mail era um convite)
async function concluirCadastro() {
  const { data } = await db.auth.getSession();
  await carregarPessoas();                          // o banco acabou de preencher o user_id
  const pessoa = data.session && PESSOAS.find((p) => p.user_id === data.session.user.id);
  if (!pessoa) {
    if (data.session) await db.auth.signOut();
    temSessao = false;
    // Sem sessão = link aberto em outro navegador. Como a URL trouxe o code, o e-mail já foi confirmado
    recado = data.session ? 'Este e-mail não está na lista de convites.' : 'E-mail confirmado! Toque no seu nome e entre com o seu PIN.';
    return '#/entrar';
  }
  guardarEmail(pessoa.id, data.session.user.email);
  localStorage.setItem(SESSAO, pessoa.id);
  aviso(`Bem-vindo, ${pessoa.nome}!`);
  return '#/';
}

// ====== Passo 3: esqueci o PIN ======
const formEsqueci = document.getElementById('form-esqueci');
const emailInput = document.getElementById('email-input');
const esqueciMsg = document.getElementById('esqueci-msg');

formEsqueci.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!emailInput.checkValidity() || !emailInput.value.trim()) {
    mensagem(esqueciMsg, 'Digite um e-mail válido, como nome@gmail.com.', true);
    return emailInput.focus();
  }
  const botao = formEsqueci.querySelector('.login-btn');
  botao.disabled = true;
  mensagem(esqueciMsg, 'Enviando...');
  await auth.pedirRedefinicao(emailInput.value.trim()).catch(() => {});
  botao.disabled = false;
  // Sempre a mesma resposta, exista ou não o e-mail: não revela quem está cadastrado
  mensagem(esqueciMsg, 'Se esse e-mail estiver cadastrado, você vai receber um link em instantes. Abra o link neste mesmo aparelho.');
});

// ====== Passo 4: criar PIN novo ======
const formRedefinir = document.getElementById('form-redefinir');
const novoPin = document.getElementById('novo-pin');
const confPin = document.getElementById('conf-pin');
const redefinirMsg = document.getElementById('redefinir-msg');

novoPin.addEventListener('completo', () => confPin.focus());

formRedefinir.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!temSessao) {
    return mensagem(redefinirMsg, 'Para criar o PIN novo, abra o link que chegou no seu e-mail.', true);
  }
  if (novoPin.value.length !== 4) {
    mensagem(redefinirMsg, 'O PIN novo precisa ter 4 números.', true);
    tremer(novoPin);
    return novoPin.focus();
  }
  if (confPin.value !== novoPin.value) {
    mensagem(redefinirMsg, 'Os dois PINs não são iguais. Repita o mesmo PIN.', true);
    tremer(confPin);
    limparPin(confPin);
    return confPin.focus();
  }
  const botao = formRedefinir.querySelector('.login-btn');
  botao.disabled = true;
  try {
    const usuario = await auth.salvarPinNovo(novoPin.value);
    const pessoa = PESSOAS.find((p) => p.user_id === usuario.id);
    limparPin(novoPin);
    limparPin(confPin);
    if (!pessoa) {                                  // conta sem pessoa ligada: não entra no calendário
      await db.auth.signOut();
      temSessao = false;
      return mensagem(redefinirMsg, 'PIN salvo, mas esta conta ainda não está ligada a uma pessoa da família.', true);
    }
    guardarEmail(pessoa.id, usuario.email);
    localStorage.setItem(SESSAO, pessoa.id);
    location.hash = '#/';
  } catch (falha) {
    console.error(falha);
    mensagem(redefinirMsg, 'Não foi possível salvar o PIN. Peça um link novo em "Esqueci meu PIN".', true);
  } finally {
    botao.disabled = false;
  }
});

// ====== Roteador ======
function mostrarPasso(nome) {
  passos.forEach((passo) => { passo.hidden = passo.dataset.step !== nome; });
  for (const el of card.querySelectorAll('.login-msg')) mensagem(el, '');
}

function mostrarLogin(mostrar) {
  telaLogin.hidden = !mostrar;
  telaApp.hidden = mostrar;
  // Vídeo só toca na tela de login (economiza bateria) e respeita "reduzir movimento".
  const parado = !mostrar || matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (parado) video.pause(); else video.play().catch(() => {}); // autoplay bloqueado: fica o pôster
  if (!mostrar) abrirAgenda().catch((falha) => {
    console.error(falha);
    aviso('Não foi possível carregar a agenda. Confira a internet.');
  });
}

function rota() {
  const [, pagina, id] = location.hash.split('/'); // "#/entrar/p1" -> ["#", "entrar", "p1"]
  const logado = temSessao && PESSOAS.some((p) => p.id === localStorage.getItem(SESSAO));

  if (pagina === 'sair') {
    localStorage.removeItem(SESSAO);
    temSessao = false;
    db.auth.signOut();
    return location.replace('#/entrar');
  }

  if (!pagina) {
    if (logado) return mostrarLogin(false);
    return location.replace('#/entrar');
  }

  mostrarLogin(true);
  card.style.setProperty('--person', 'var(--yellow)');

  if (pagina === 'cadastro' && id) {
    pessoaAtual = PESSOAS.find((p) => p.id === id);
    if (!pessoaAtual) return location.replace('#/entrar');
    card.style.setProperty('--person', pessoaAtual.cor);
    const avatar = document.getElementById('cad-avatar');
    preencherAvatar(avatar, pessoaAtual);
    document.getElementById('cad-nome').textContent = `Olá, ${pessoaAtual.nome}!`;
    mostrarPasso('cadastro');
    cadEmail.value = emailsSalvos()[pessoaAtual.id] ?? '';
    return cadEmail.focus();
  }
  if (pagina === 'entrar' && id) {
    pessoaAtual = PESSOAS.find((p) => p.id === id);
    if (!pessoaAtual) return location.replace('#/entrar');
    if (!pessoaAtual.user_id) return location.replace(`#/cadastro/${id}`); // ainda sem conta: primeiro acesso
    card.style.setProperty('--person', pessoaAtual.cor);
    const avatar = document.getElementById('pin-avatar');
    preencherAvatar(avatar, pessoaAtual);
    document.getElementById('pin-name').textContent = `Olá, ${pessoaAtual.nome}!`;
    mostrarPasso('pin');
    limparPin(pinInput);
    const salvo = emailsSalvos()[pessoaAtual.id];
    pinEmail.value = salvo ?? '';
    trocarEmail.textContent = salvo ? `Não é ${salvo}? Trocar e-mail` : '';
    mostrarCampoEmail(!salvo);
    return (salvo ? pinInput : pinEmail).focus();
  }
  if (pagina === 'esqueci') {
    mostrarPasso('esqueci');
    emailInput.value = (pessoaAtual && emailsSalvos()[pessoaAtual.id]) ?? '';
    return emailInput.focus();
  }
  if (pagina === 'redefinir') {
    mostrarPasso('redefinir');
    return novoPin.focus();
  }
  if (pagina !== 'entrar') return location.replace('#/entrar'); // rota desconhecida
  mostrarPasso('quem');
  quemMsg.hidden = !recado;
  mensagem(quemMsg, recado);
}

// ====== Complementos: hoje e mini calendário ======
// MESES vem do app.js e iso() do recorrencia.js (carregados antes).
function desenharHoje() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = agora.getMonth();
  const mesAno = `${MESES[mes]} ${ano}`;

  document.getElementById('hoje-num').textContent = agora.getDate();
  document.getElementById('hoje-semana').textContent = agora.toLocaleDateString('pt-BR', { weekday: 'long' });
  document.getElementById('hoje-mes').textContent = mesAno;
  document.getElementById('mini-titulo').textContent = mesAno;

  const mini = document.getElementById('mini-grid');
  mini.replaceChildren();
  const primeiroDia = new Date(ano, mes, 1).getDay();
  for (let i = 0; i < 42; i++) {
    const dia = new Date(ano, mes, 1 - primeiroDia + i);
    const span = document.createElement('span');
    span.textContent = dia.getDate();
    if (dia.getMonth() !== mes) span.classList.add('other-month');
    if (dia.getDay() === 0 || dia.getDay() === 6) span.classList.add('weekend');
    if (iso(dia) === iso(agora)) span.classList.add('today');
    mini.append(span);
  }
}

desenharHoje();

// ====== Início: espera as pessoas e a sessão chegarem do Supabase ======
db.auth.onAuthStateChange((_evento, sessao) => { temSessao = Boolean(sessao); });

Promise.all([pessoasProntas, db.auth.getSession()])
  .then(async ([, { data }]) => {
    temSessao = Boolean(data.session);
    if (veioDoEmail || recado) history.replaceState(null, '', location.pathname); // tira ?confirmado / ?redefinir / erro da URL
    if (veioDoEmail === 'redefinir') location.hash = '#/redefinir';
    if (veioDoEmail === 'confirmado') location.hash = await concluirCadastro();
    desenharPessoas();
    window.addEventListener('hashchange', rota);
    rota();
  })
  .catch((falha) => {
    console.error(falha);
    mostrarLogin(true);
    mostrarPasso('quem');
    lista.textContent = 'Sem conexão com a agenda. Confira a internet e recarregue a página.';
  });
