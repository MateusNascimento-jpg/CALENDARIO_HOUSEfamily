// ====== Painel do dia e formulário de evento ======
// Usa do dados.js: PESSOAS, EVENTOS. Do app.js: grid, iso(), eventosDoDia(), desenharMes(), corDe(), faixa().
// shortcut: salva só no array EVENTOS (some ao recarregar); a lição do Supabase troca por gravação no banco.

const modal = document.getElementById('modal');
const secaoDia = document.getElementById('modal-dia');
const form = document.getElementById('form-evento');
const avisoEl = document.getElementById('toast');
const campo = (id) => document.getElementById(id);

let eventoEditado = null;                           // null = evento novo
let dataDoPainel = null;                            // dia aberto no painel

const nomeDe = (id) => PESSOAS.find((p) => p.id === id)?.nome ?? '?';
const pessoaLogada = () => localStorage.getItem('bd-sessao');

// "2026-11-30" -> "segunda-feira, 30 de novembro"
function dataLonga(texto) {
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

function aviso(texto) {
  avisoEl.textContent = texto;
  avisoEl.classList.add('show');
  clearTimeout(aviso.timer);
  aviso.timer = setTimeout(() => avisoEl.classList.remove('show'), 2200);
}

function abrirModal(qual) {
  secaoDia.hidden = qual !== 'dia';
  form.hidden = qual !== 'form';
  if (!modal.open) modal.showModal();               // <dialog> nativo: prende o foco e fecha no Esc
}

// ====== Painel do dia ======
function abrirDia(data) {
  dataDoPainel = data;
  const eventos = eventosDoDia(data);
  campo('dia-titulo').textContent = dataLonga(data);
  campo('dia-sub').textContent = ['Nenhum evento', '1 evento'][eventos.length] ?? `${eventos.length} eventos`;
  campo('dia-lista').replaceChildren(...eventos.map(itemDoDia));
  campo('dia-vazio').hidden = eventos.length > 0;
  abrirModal('dia');
}

function itemDoDia(ev) {
  const li = document.createElement('li');
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'dia-item';
  botao.style.setProperty('--faixa', faixa(ev.pessoas.map(corDe), '180deg')); // faixa vertical na borda esquerda

  const hora = document.createElement('span');
  hora.className = 'dia-hora';
  hora.textContent = ev.diaInteiro ? 'Dia inteiro' : `${ev.inicio} - ${ev.fim}`;

  const nome = document.createElement('strong');
  nome.className = 'dia-nome';
  nome.textContent = ev.titulo;

  const detalhes = [ev.local, ev.pessoas.map(nomeDe).join(', ')];
  if (ev.criadoPor) detalhes.push(`criado por ${nomeDe(ev.criadoPor)}`);
  const meta = document.createElement('span');
  meta.className = 'dia-meta';
  meta.textContent = detalhes.filter(Boolean).join(' · ');

  botao.append(hora, nome, meta);
  botao.addEventListener('click', () => abrirFormulario(ev));
  li.append(botao);
  return li;
}

campo('dia-novo').addEventListener('click', () => abrirFormulario(null, dataDoPainel));

// ====== Formulário ======
// Escolha de pessoas: um checkbox por pessoa, desenhado como avatar
for (const p of PESSOAS) {
  const label = document.createElement('label');
  label.className = 'pick';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.name = 'pessoas';
  input.value = p.id;
  const avatar = document.createElement('span');
  avatar.className = 'login-avatar';
  avatar.style.setProperty('--person', p.cor);
  avatar.textContent = p.nome[0];
  const nome = document.createElement('span');
  nome.className = 'pick-nome';
  nome.textContent = p.nome;
  label.append(input, avatar, nome);
  campo('ev-pessoas').append(label);
}

const marcados = (nome) => [...form.querySelectorAll(`input[name="${nome}"]:checked`)].map((i) => i.value);
const repeticao = () => form.querySelector('input[name="rep"]:checked').value;

// Mostra só os campos que fazem sentido para as escolhas atuais
function atualizarCampos() {
  const diaInteiro = campo('ev-dia-inteiro').checked;
  form.querySelectorAll('.so-horario').forEach((el) => { el.hidden = diaInteiro; });
  campo('ev-dias-campo').hidden = repeticao() !== 'semanal';
  campo('ev-ate-campo').hidden = repeticao() === '';
}

form.addEventListener('change', atualizarCampos);

function abrirFormulario(ev, data = iso(new Date())) {
  eventoEditado = ev;
  form.reset();
  campo('ev-msg').textContent = '';
  campo('form-titulo').textContent = ev ? 'Editar evento' : 'Novo evento';
  campo('ev-excluir').hidden = !ev;

  campo('ev-titulo').value = ev?.titulo ?? '';
  campo('ev-local').value = ev?.local ?? '';
  campo('ev-data').value = ev?.data ?? data;
  campo('ev-dia-inteiro').checked = ev?.diaInteiro ?? false;
  campo('ev-inicio').value = ev?.inicio ?? '09:00';
  campo('ev-fim').value = ev?.fim ?? '10:00';
  campo('ev-ate').value = ev?.repetirAte ?? '';

  const pessoas = ev?.pessoas ?? [pessoaLogada()];  // evento novo: já marca quem está logado
  form.querySelectorAll('input[name="pessoas"]').forEach((i) => { i.checked = pessoas.includes(i.value); });
  form.querySelector(`input[name="rep"][value="${ev?.recorrencia ?? ''}"]`).checked = true;
  form.querySelectorAll('input[name="dias"]').forEach((i) => {
    i.checked = (ev?.diasSemana ?? []).includes(Number(i.value));
  });

  atualizarCampos();
  abrirModal('form');
  campo('ev-titulo').focus();
}

function erro(texto, foco) {
  campo('ev-msg').textContent = texto;
  foco.focus();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const titulo = campo('ev-titulo').value.trim();
  const data = campo('ev-data').value;
  const diaInteiro = campo('ev-dia-inteiro').checked;
  const inicio = campo('ev-inicio').value;
  const fim = campo('ev-fim').value;
  const pessoas = marcados('pessoas');
  const rep = repeticao();

  if (!titulo) {
    aviso('Dê um título ao evento');
    return erro('Escreva o título do evento.', campo('ev-titulo'));
  }
  if (pessoas.length === 0) return erro('Escolha pelo menos uma pessoa.', form.querySelector('input[name="pessoas"]'));
  if (!data) return erro('Escolha a data do evento.', campo('ev-data'));
  if (!diaInteiro && (!inicio || !fim)) return erro('Preencha o início e o fim, ou marque "Dia inteiro".', campo('ev-inicio'));
  if (!diaInteiro && fim < inicio) return erro('O fim precisa ser depois do início.', campo('ev-fim'));

  const evento = {
    id: eventoEditado?.id ?? crypto.randomUUID(),
    titulo,
    local: campo('ev-local').value.trim() || null,
    data,
    diaInteiro,
    inicio: diaInteiro ? null : inicio,
    fim: diaInteiro ? null : fim,
    pessoas,
    recorrencia: rep || null,                       // a repetição passa a aparecer na grade na lição 9
    diasSemana: rep === 'semanal' ? marcados('dias').map(Number) : [],
    repetirAte: rep ? campo('ev-ate').value || null : null,
    criadoPor: eventoEditado?.criadoPor ?? pessoaLogada(),
  };

  if (eventoEditado) EVENTOS[EVENTOS.indexOf(eventoEditado)] = evento;
  else EVENTOS.push(evento);

  modal.close();
  desenharMes();
  aviso(eventoEditado ? 'Evento atualizado' : 'Evento criado');
});

campo('ev-excluir').addEventListener('click', () => {
  if (!confirm(`Excluir "${eventoEditado.titulo}"?`)) return;
  EVENTOS.splice(EVENTOS.indexOf(eventoEditado), 1);
  modal.close();
  desenharMes();
  aviso('Evento excluído');
});

// ====== Fechar ======
campo('modal-fechar').addEventListener('click', () => modal.close());
modal.addEventListener('click', (e) => { if (e.target === modal) modal.close(); }); // clique fora do cartão

// ====== Quem abre o modal ======
// Na grade: chip abre a edição do evento; o resto da célula abre o painel do dia
grid.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip[data-id]');
  if (chip) return abrirFormulario(EVENTOS.find((ev) => ev.id === chip.dataset.id));
  const cell = e.target.closest('.day-cell');
  if (cell) abrirDia(cell.dataset.date);
});

campo('fab').addEventListener('click', () => abrirFormulario(null));
campo('new-event').addEventListener('click', () => abrirFormulario(null));
