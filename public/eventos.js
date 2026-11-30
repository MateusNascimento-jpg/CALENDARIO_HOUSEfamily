// ====== Painel do dia e formulário de evento ======
// Usa do dados.js: PESSOAS, EVENTOS, EXCECOES. Do recorrencia.js: iso(). Do app.js: grid, eventosDoDia(),
// desenharMes(), corDe(), faixa().
// shortcut: salva só nos arrays (some ao recarregar); a lição do Supabase troca por gravação no banco.

const modal = document.getElementById('modal');
const secaoDia = document.getElementById('modal-dia');
const secaoEscolha = document.getElementById('modal-escolha');
const form = document.getElementById('form-evento');
const avisoEl = document.getElementById('toast');
const campo = (id) => document.getElementById(id);

let ocorrenciaEditada = null;                       // null = evento novo; senão, a ocorrência clicada
let dataDoPainel = null;                            // dia aberto no painel

const nomeDe = (id) => PESSOAS.find((p) => p.id === id)?.nome ?? '?';
const pessoaLogada = () => localStorage.getItem('bd-sessao');
const REPETE = { diaria: 'Todo dia', semanal: 'Toda semana', mensal: 'Todo mês', anual: 'Todo ano' };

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
  secaoEscolha.hidden = qual !== 'escolha';
  form.hidden = qual !== 'form';
  if (!modal.open) modal.showModal();               // <dialog> nativo: prende o foco e fecha no Esc
}

function fecharERedesenhar(texto) {
  modal.close();
  desenharMes();
  aviso(texto);
}

// ====== "Só este" ou "Todos" ======
// Devolve uma Promise: o código que pergunta espera (await) o clique e recebe 'este', 'todos' ou '' (voltar).
let responderEscolha = null;

function perguntarEscopo(texto) {
  campo('escolha-texto').textContent = texto;
  abrirModal('escolha');
  secaoEscolha.querySelector('[data-escopo="este"]').focus();
  return new Promise((resolver) => { responderEscolha = resolver; });
}

secaoEscolha.addEventListener('click', (e) => {
  const botao = e.target.closest('[data-escopo]');
  if (!botao) return;
  abrirModal('form');                               // volta ao formulário; quem perguntou decide o resto
  responderEscolha(botao.dataset.escopo);
});

// Grava ou troca a exceção de uma ocorrência (uma por evento + data)
function salvarExcecao(eventoId, data, campos) {
  const i = EXCECOES.findIndex((x) => x.eventoId === eventoId && x.data === data);
  const excecao = { eventoId, data, cancelada: false, titulo: null, local: null, inicio: null, fim: null, ...campos };
  if (i >= 0) EXCECOES[i] = excecao;
  else EXCECOES.push(excecao);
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

function itemDoDia(oc) {
  const li = document.createElement('li');
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'dia-item';
  botao.style.setProperty('--faixa', faixa(oc.pessoas.map(corDe), '180deg')); // faixa vertical na borda esquerda

  const hora = document.createElement('span');
  hora.className = 'dia-hora';
  const quando = oc.diaInteiro ? 'Dia inteiro' : `${oc.inicio} - ${oc.fim}`;
  hora.textContent = oc.recorrencia ? `${quando} · ${REPETE[oc.recorrencia]}` : quando;

  const nome = document.createElement('strong');
  nome.className = 'dia-nome';
  nome.textContent = oc.titulo;

  const detalhes = [oc.local, oc.pessoas.map(nomeDe).join(', ')];
  if (oc.criadoPor) detalhes.push(`criado por ${nomeDe(oc.criadoPor)}`);
  const meta = document.createElement('span');
  meta.className = 'dia-meta';
  meta.textContent = detalhes.filter(Boolean).join(' · ');

  botao.append(hora, nome, meta);
  botao.addEventListener('click', () => abrirFormulario(oc));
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
  campo('ev-data-label').textContent = repeticao() ? 'Começa em' : 'Data'; // em séries, a data é o início
}

form.addEventListener('change', atualizarCampos);

function abrirFormulario(oc, data = iso(new Date())) {
  ocorrenciaEditada = oc;
  const serie = oc?.serie;                          // o evento original (a regra da série)
  form.reset();
  campo('ev-msg').textContent = '';
  campo('form-titulo').textContent = oc ? 'Editar evento' : 'Novo evento';
  campo('ev-excluir').hidden = !oc;

  // Título, local e horário vêm da ocorrência (podem ter exceção); o resto vem da série
  campo('ev-titulo').value = oc?.titulo ?? '';
  campo('ev-local').value = oc?.local ?? '';
  campo('ev-data').value = serie?.data ?? data;
  campo('ev-dia-inteiro').checked = serie?.diaInteiro ?? false;
  campo('ev-inicio').value = oc?.inicio ?? '09:00';
  campo('ev-fim').value = oc?.fim ?? '10:00';
  campo('ev-ate').value = serie?.repetirAte ?? '';

  const pessoas = serie?.pessoas ?? [pessoaLogada()]; // evento novo: já marca quem está logado
  form.querySelectorAll('input[name="pessoas"]').forEach((i) => { i.checked = pessoas.includes(i.value); });
  form.querySelector(`input[name="rep"][value="${serie?.recorrencia ?? ''}"]`).checked = true;
  form.querySelectorAll('input[name="dias"]').forEach((i) => {
    i.checked = (serie?.diasSemana ?? []).includes(Number(i.value));
  });

  atualizarCampos();
  abrirModal('form');
  campo('ev-titulo').focus();
}

function erro(texto, foco) {
  campo('ev-msg').textContent = texto;
  foco.focus();
}

form.addEventListener('submit', async (e) => {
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

  const serie = ocorrenciaEditada?.serie;
  const evento = {
    id: serie?.id ?? crypto.randomUUID(),
    titulo,
    local: campo('ev-local').value.trim() || null,
    data,
    diaInteiro,
    inicio: diaInteiro ? null : inicio,
    fim: diaInteiro ? null : fim,
    pessoas,
    recorrencia: rep || null,
    diasSemana: rep === 'semanal' ? marcados('dias').map(Number) : [],
    repetirAte: rep ? campo('ev-ate').value || null : null,
    criadoPor: serie?.criadoPor ?? pessoaLogada(),
  };

  if (!serie) {
    EVENTOS.push(evento);
    return fecharERedesenhar('Evento criado');
  }

  if (serie.recorrencia) {
    const escopo = await perguntarEscopo(`Salvar a mudança só em ${dataLonga(ocorrenciaEditada.data)} ou em todos?`);
    if (!escopo) return;                            // "Voltar": continua no formulário
    if (escopo === 'este') {
      // Só este dia: grava a exceção (título, local e horário); pessoas e repetição ficam como na série
      salvarExcecao(serie.id, ocorrenciaEditada.data, {
        titulo, local: evento.local, inicio: evento.inicio, fim: evento.fim,
      });
      return fecharERedesenhar('Evento atualizado só neste dia');
    }
  }

  EVENTOS[EVENTOS.indexOf(serie)] = evento;         // não repete, ou "Todos": troca a série inteira
  fecharERedesenhar('Evento atualizado');
});

campo('ev-excluir').addEventListener('click', async () => {
  const serie = ocorrenciaEditada.serie;
  if (serie.recorrencia) {
    const escopo = await perguntarEscopo(`Excluir só ${dataLonga(ocorrenciaEditada.data)} ou todos?`);
    if (!escopo) return;
    if (escopo === 'este') {
      salvarExcecao(serie.id, ocorrenciaEditada.data, { cancelada: true });
      return fecharERedesenhar('Evento excluído só neste dia');
    }
  } else if (!confirm(`Excluir "${serie.titulo}"?`)) {
    return;
  }
  EVENTOS.splice(EVENTOS.indexOf(serie), 1);
  for (let i = EXCECOES.length - 1; i >= 0; i--) {  // as exceções da série vão junto
    if (EXCECOES[i].eventoId === serie.id) EXCECOES.splice(i, 1);
  }
  fecharERedesenhar('Evento excluído');
});

// ====== Fechar ======
campo('modal-fechar').addEventListener('click', () => modal.close());
modal.addEventListener('click', (e) => { if (e.target === modal) modal.close(); }); // clique fora do cartão

// ====== Quem abre o modal ======
// Na grade: chip abre a edição daquela ocorrência; o resto da célula abre o painel do dia
grid.addEventListener('click', (e) => {
  const cell = e.target.closest('.day-cell');
  if (!cell) return;
  const chip = e.target.closest('.chip[data-id]');
  if (chip) return abrirFormulario(eventosDoDia(cell.dataset.date).find((oc) => oc.id === chip.dataset.id));
  abrirDia(cell.dataset.date);
});

campo('fab').addEventListener('click', () => abrirFormulario(null));
campo('new-event').addEventListener('click', () => abrirFormulario(null));
