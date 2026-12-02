// ====== Grade do mês ======
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const grid = document.getElementById('month-grid');
const titulo = document.querySelector('.date-title');

// iso(), dataDeIso() e ocorrenciasDoDia() vêm do recorrencia.js (carregado antes)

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

    const eventos = eventosDoDia(iso(dia));

    // Botão: dá para tocar, usar Tab/Enter, e o leitor de tela anuncia a data e os eventos
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.classList.add('day-cell');
    cell.dataset.date = iso(dia);
    const quantos = ['nenhum evento', '1 evento'][eventos.length] ?? `${eventos.length} eventos`;
    cell.setAttribute('aria-label',
      `${dia.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, ${quantos}`);

    if (dia.getMonth() !== mes) cell.classList.add('other-month');
    if (dia.getDay() === 0 || dia.getDay() === 6) cell.classList.add('weekend');
    if (iso(dia) === hoje) cell.classList.add('today');

    const numero = document.createElement('span');
    numero.classList.add('day-num');
    numero.textContent = dia.getDate();

    cell.append(numero, ...desenharEventos(eventos));
    grid.append(cell);
  }
}

// ====== Eventos na grade ======
const corDe = (id) => PESSOAS.find((p) => p.id === id)?.cor ?? '#ccc';
const MAX_CHIPS = 3;

// Ocorrências de uma data (séries repetidas e exceções já aplicadas), em ordem
const eventosDoDia = (data) => ocorrenciasDoDia(EVENTOS, EXCECOES, data);

// Celular: bolinhas (uma por pessoa). Tela larga: chips com texto. O CSS mostra só um dos dois.
function desenharEventos(eventos) {
  if (eventos.length === 0) return [];

  const bolinhas = document.createElement('div');
  bolinhas.className = 'day-dots';
  const pessoasDoDia = new Set(eventos.flatMap((ev) => ev.pessoas)); // Set: cada pessoa uma vez só
  for (const id of pessoasDoDia) {
    const bolinha = document.createElement('span');
    bolinha.className = 'dot';
    bolinha.style.setProperty('--c', corDe(id));
    bolinhas.append(bolinha);
  }

  const chips = document.createElement('div');
  chips.className = 'day-events';
  for (const ev of eventos.slice(0, MAX_CHIPS)) {
    const chip = document.createElement('span');
    chip.className = ev.recorrencia ? 'chip recorrente' : 'chip'; // recorrente: ícone de repetição
    chip.dataset.id = ev.id;                        // o clique no chip abre a edição deste evento
    chip.textContent = ev.diaInteiro ? ev.titulo : `${ev.inicio} ${ev.titulo}`;
    chip.style.background = faixa(ev.pessoas.map(corDe));
    chips.append(chip);
  }
  if (eventos.length > MAX_CHIPS) {
    const mais = document.createElement('span');
    mais.className = 'chip chip-more';
    mais.textContent = `+${eventos.length - MAX_CHIPS} mais`;
    chips.append(mais);
  }

  return [bolinhas, chips];
}

// Várias pessoas: faixas de cor lado a lado ("#a 0% 50%, #b 50% 100%")
function faixa(cores, direcao = '90deg') {
  const parte = 100 / cores.length;
  const paradas = cores.map((cor, i) => `${cor} ${i * parte}% ${(i + 1) * parte}%`);
  return `linear-gradient(${direcao}, ${paradas.join(', ')})`;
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

// ====== Agenda do banco, ao vivo ======
// Chamado pelo login.js quando o calendário aparece. Lê tudo do Supabase e passa a ouvir mudanças:
// quando alguém salva em outro celular, este relê e redesenha sozinho.
let canalAgenda = null;
let esperaRealtime = null;

async function abrirAgenda() {
  await carregarAgenda();
  desenharMes();
  const eu = PESSOAS.find((p) => p.id === localStorage.getItem('bd-sessao'));
  if (eu) preencherAvatar(document.getElementById('perfil-avatar'), eu); // quem está logado, no cabeçalho
  if (canalAgenda) return;                          // ouvir uma vez só
  canalAgenda = db.channel('agenda')
    .on('postgres_changes', { event: '*', schema: 'public' }, () => {
      clearTimeout(esperaRealtime);                 // um salvar mexe em várias linhas: junta tudo num redesenho
      esperaRealtime = setTimeout(() => carregarAgenda().then(desenharMes).catch(console.error), 300);
    })
    .subscribe();
}

// ====== Avatar: a foto da pessoa, ou a inicial na cor dela ======
function preencherAvatar(el, pessoa) {
  const url = fotoUrl(pessoa);
  el.style.setProperty('--person', pessoa.cor);
  el.style.backgroundImage = url ? `url("${url}")` : '';
  el.textContent = url ? '' : pessoa.nome[0];
}
