// 1. Pega a grade que já existe no HTML
const grid = document.getElementById('month-grid');

// 2. Cria as 42 células (6 semanas x 7 dias)
for (let i = 1; i <= 42; i++) {
  const cell = document.createElement('div');
  cell.classList.add('day-cell');
  cell.textContent = i;
  grid.append(cell);
}
