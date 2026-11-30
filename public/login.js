// ====== Login do Bueno's Dias ======
// Rotas (depois do # na URL, funcionam em hospedagem estática):
//   #/entrar        escolher quem é você
//   #/entrar/<id>   PIN de 4 dígitos dessa pessoa
//   #/esqueci       pedir o link de redefinição por e-mail
//   #/redefinir     criar PIN novo (o link do e-mail abre aqui)
//   #/sair          encerra a sessão
//   #/ (ou vazio)   calendário, só com sessão

// shortcut: "servidor" falso até a lição do Supabase (PIN de teste: 1234 para todos).
// Trocar só o objeto `auth` pelas chamadas do Supabase Auth; a tela não muda.
// As pessoas (PESSOAS) vêm do dados.js.

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

const auth = {
  async entrar(pessoaId, pin) {
    await espera(400);
    return pin === '1234';
  },
  // Sempre responde igual, exista ou não o e-mail: não revela quem está cadastrado.
  async pedirRedefinicao(email) {
    await espera(600);
  },
  async salvarPinNovo(pin) {
    await espera(400);
  },
};

const SESSAO = 'bd-sessao';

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
for (const p of PESSOAS) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'login-person';
  botao.setAttribute('aria-label', `Entrar como ${p.nome}`);
  const avatar = document.createElement('span');
  avatar.className = 'login-avatar';
  avatar.style.setProperty('--person', p.cor);
  avatar.textContent = p.nome[0];
  const nome = document.createElement('span');
  nome.textContent = p.nome;
  botao.append(avatar, nome);
  botao.addEventListener('click', () => { location.hash = `#/entrar/${p.id}`; });
  lista.append(botao);
}

// ====== Passo 2: PIN ======
const formPin = document.getElementById('form-pin');
const pinInput = document.getElementById('pin-input');
const pinMsg = document.getElementById('pin-msg');
let pessoaAtual = null;

pinInput.addEventListener('completo', () => formPin.requestSubmit());

formPin.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (pinInput.value.length !== 4) {
    mensagem(pinMsg, 'Digite os 4 números do seu PIN.', true);
    tremer(pinInput);
    return pinInput.focus();
  }
  const botao = formPin.querySelector('.login-btn');
  botao.disabled = true;
  mensagem(pinMsg, 'Conferindo...');
  const ok = await auth.entrar(pessoaAtual.id, pinInput.value);
  botao.disabled = false;
  if (!ok) {
    mensagem(pinMsg, 'PIN incorreto. Tente de novo.', true);
    tremer(pinInput);
    limparPin(pinInput);
    return pinInput.focus();
  }
  localStorage.setItem(SESSAO, pessoaAtual.id);
  location.hash = '#/';
});

// ====== Passo 3: esqueci o PIN ======
const formEsqueci = document.getElementById('form-esqueci');
const emailInput = document.getElementById('email-input');
const esqueciMsg = document.getElementById('esqueci-msg');

formEsqueci.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!emailInput.checkValidity()) {
    mensagem(esqueciMsg, 'Digite um e-mail válido, como nome@gmail.com.', true);
    return emailInput.focus();
  }
  const botao = formEsqueci.querySelector('.login-btn');
  botao.disabled = true;
  mensagem(esqueciMsg, 'Enviando...');
  await auth.pedirRedefinicao(emailInput.value.trim());
  botao.disabled = false;
  mensagem(esqueciMsg, 'Se esse e-mail estiver cadastrado, você vai receber um link em instantes.');
});

// ====== Passo 4: criar PIN novo ======
const formRedefinir = document.getElementById('form-redefinir');
const novoPin = document.getElementById('novo-pin');
const confPin = document.getElementById('conf-pin');
const redefinirMsg = document.getElementById('redefinir-msg');

novoPin.addEventListener('completo', () => confPin.focus());

formRedefinir.addEventListener('submit', async (e) => {
  e.preventDefault();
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
  await auth.salvarPinNovo(novoPin.value);
  botao.disabled = false;
  limparPin(novoPin);
  limparPin(confPin);
  location.hash = '#/entrar';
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
}

function rota() {
  const [, pagina, id] = location.hash.split('/'); // "#/entrar/p1" -> ["#", "entrar", "p1"]
  const logado = PESSOAS.some((p) => p.id === localStorage.getItem(SESSAO));

  if (pagina === 'sair') {
    localStorage.removeItem(SESSAO);
    return location.replace('#/entrar');
  }

  if (!pagina) {
    if (logado) return mostrarLogin(false);
    return location.replace('#/entrar');
  }

  mostrarLogin(true);
  card.style.setProperty('--person', 'var(--yellow)');

  if (pagina === 'entrar' && id) {
    pessoaAtual = PESSOAS.find((p) => p.id === id);
    if (!pessoaAtual) return location.replace('#/entrar');
    card.style.setProperty('--person', pessoaAtual.cor);
    const avatar = document.getElementById('pin-avatar');
    avatar.style.setProperty('--person', pessoaAtual.cor);
    avatar.textContent = pessoaAtual.nome[0];
    document.getElementById('pin-name').textContent = `Olá, ${pessoaAtual.nome}!`;
    mostrarPasso('pin');
    limparPin(pinInput);
    return pinInput.focus();
  }
  if (pagina === 'esqueci') {
    mostrarPasso('esqueci');
    return emailInput.focus();
  }
  if (pagina === 'redefinir') {
    mostrarPasso('redefinir');
    return novoPin.focus();
  }
  if (pagina !== 'entrar') return location.replace('#/entrar'); // rota desconhecida
  mostrarPasso('quem');
}

// ====== Complementos: hoje e mini calendário ======
// MESES e iso() vêm do app.js (carregado antes).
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
window.addEventListener('hashchange', rota);
rota();
