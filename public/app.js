// ====== Grade do mês ======
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const grid = document.getElementById('month-grid');
const titulo = document.querySelector('.date-title');

// Data local no formato AAAA-MM-DD (nunca toISOString: ela usa UTC e pode voltar um dia)
function iso(data) {
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${m}-${d}`;
}

// Estado: qual mês está na tela (começa no mês de hoje)
let ano = new Date().getFullYear();
let mes = new Date().getMonth();                    // 0 = janeiro ... 11 = dezembro

function desenharMes() {
  grid.replaceChildren();                           // apaga as células do mês anterior
  titulo.textContent = `${MESES[mes]} ${ano}`;

  const primeiroDia = new Date(ano, mes, 1).getDay(); // 0 = domingo ... 6 = sábado
  const hoje = iso(new Date());                       // relido a cada desenho: vale após a meia-noite

  // 42 células: começa no domingo da semana que contém o dia 1
  for (let i = 0; i < 42; i++) {
    const dia = new Date(ano, mes, 1 - primeiroDia + i); // o Date ajusta dias fora do mês sozinho

    const cell = document.createElement('div');
    cell.classList.add('day-cell');
    cell.dataset.date = iso(dia);

    if (dia.getMonth() !== mes) cell.classList.add('other-month');
    if (dia.getDay() === 0 || dia.getDay() === 6) cell.classList.add('weekend');
    if (iso(dia) === hoje) cell.classList.add('today');

    const numero = document.createElement('span');
    numero.classList.add('day-num');
    numero.textContent = dia.getDate();

    cell.append(numero);
    grid.append(cell);
  }
}

// ====== Navegação ======
function mudarMes(passo) {
  const alvo = new Date(ano, mes + passo, 1);       // mês 12 vira janeiro do ano seguinte, -1 vira dezembro
  ano = alvo.getFullYear();
  mes = alvo.getMonth();
  desenharMes();
}

document.getElementById('prev').addEventListener('click', () => mudarMes(-1));
document.getElementById('next').addEventListener('click', () => mudarMes(1));
document.getElementById('today').addEventListener('click', () => {
  ano = new Date().getFullYear();
  mes = new Date().getMonth();
  desenharMes();
});

desenharMes();

// ====== Visões (Mês, Dia, Agenda) ======
// shortcut: só a visão Mês tem conteúdo; Dia e Agenda chegam na lição 12.
// O seletor do desktop e a tab bar do celular mostram o mesmo estado.
const botoesVisao = document.querySelectorAll('[data-view]');

function escolherVisao(visao) {
  botoesVisao.forEach((botao) => {
    const ativo = botao.dataset.view === visao;
    botao.classList.toggle('active', ativo);
    botao.setAttribute('aria-pressed', ativo);
  });
}

botoesVisao.forEach((botao) => {
  botao.addEventListener('click', () => escolherVisao(botao.dataset.view));
});

escolherVisao('month');
