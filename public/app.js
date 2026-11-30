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

const hoje = new Date();
const ano = hoje.getFullYear();
const mes = hoje.getMonth();                        // 0 = janeiro ... 11 = dezembro
const primeiroDia = new Date(ano, mes, 1).getDay(); // 0 = domingo ... 6 = sábado

titulo.textContent = `${MESES[mes]} ${ano}`;

// 42 células: começa no domingo da semana que contém o dia 1
for (let i = 0; i < 42; i++) {
  const dia = new Date(ano, mes, 1 - primeiroDia + i); // o Date ajusta dias fora do mês sozinho

  const cell = document.createElement('div');
  cell.classList.add('day-cell');
  cell.dataset.date = iso(dia);

  if (dia.getMonth() !== mes) cell.classList.add('other-month');
  if (dia.getDay() === 0 || dia.getDay() === 6) cell.classList.add('weekend');
  if (iso(dia) === iso(hoje)) cell.classList.add('today');

  const numero = document.createElement('span');
  numero.classList.add('day-num');
  numero.textContent = dia.getDate();

  cell.append(numero);
  grid.append(cell);
}
