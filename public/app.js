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

// ====== Visões (Mês, Dia, Agenda) e navegação ======
// Estado: qual visão está na tela e qual dia a visão Dia mostra (o mês da visão Mês é ano/mes, acima)
let visao = 'month';
let diaAtual = new Date();
const secoes = {
  month: document.querySelector('.month-view'),
  day: document.querySelector('.day-view'),
  agenda: document.querySelector('.agenda-view'),
};
const botoesVisao = document.querySelectorAll('[data-view]'); // seletor do desktop + tab bar do celular

// Redesenha a visão da tela: ao navegar, ao salvar e quando outro celular muda algo
function desenhar() {
  if (visao === 'month') desenharMes();
  if (visao === 'day') desenharDia();
  if (visao === 'agenda') desenharListaAgenda();
}

function escolherVisao(nova, data) {
  if (data) diaAtual = dataDeIso(data);            // ex.: "+2 mais" abre o Dia daquela data
  if (nova === 'month' && visao === 'day') {        // voltando do Dia: o Mês abre no mês daquele dia
    ano = diaAtual.getFullYear();
    mes = diaAtual.getMonth();
  }
  visao = nova;
  for (const [nome, secao] of Object.entries(secoes)) secao.hidden = nome !== nova;
  botoesVisao.forEach((botao) => {
    const ativo = botao.dataset.view === nova;
    botao.classList.toggle('active', ativo);
    botao.setAttribute('aria-pressed', ativo);
  });
  document.body.dataset.visao = nova;               // o CSS esconde ‹ › na Agenda
  desenhar();
}

// ‹ › andam um mês na visão Mês e um dia na visão Dia
function andar(passo) {
  if (visao === 'day') {
    diaAtual = new Date(diaAtual.getFullYear(), diaAtual.getMonth(), diaAtual.getDate() + passo);
  } else {
    const alvo = new Date(ano, mes + passo, 1);     // mês 12 vira janeiro do ano seguinte, -1 vira dezembro
    ano = alvo.getFullYear();
    mes = alvo.getMonth();
  }
  desenhar();
}

document.getElementById('prev').addEventListener('click', () => andar(-1));
document.getElementById('next').addEventListener('click', () => andar(1));
document.getElementById('today').addEventListener('click', () => {
  diaAtual = new Date();
  ano = diaAtual.getFullYear();
  mes = diaAtual.getMonth();
  desenhar();
});

botoesVisao.forEach((botao) => {
  botao.addEventListener('click', () => escolherVisao(botao.dataset.view));
});

// ====== Cartão de evento (visões Dia e Agenda) ======
// Usa do eventos.js, na hora do clique: REPETE, nomeDe(), abrirFormulario()
function cartaoDeEvento(oc) {
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'cartao';
  botao.style.setProperty('--faixa', faixa(oc.pessoas.map(corDe), '180deg'));

  const hora = document.createElement('span');
  hora.className = 'cartao-hora';
  hora.textContent = oc.diaInteiro ? 'Dia inteiro' : oc.inicio;
  if (!oc.diaInteiro) {
    const fim = document.createElement('span');
    fim.className = 'cartao-leve';
    fim.textContent = ` - ${oc.fim}`;
    hora.append(fim);
  }
  if (oc.recorrencia) {
    const repete = document.createElement('span');
    repete.className = 'cartao-leve';
    repete.textContent = ` · ${REPETE[oc.recorrencia]}`;
    hora.append(repete);
  }

  const nome = document.createElement('strong');
  nome.className = 'cartao-nome';
  nome.textContent = oc.titulo;

  const meta = document.createElement('span');
  meta.className = 'cartao-meta';
  meta.textContent = [oc.local, oc.pessoas.map(nomeDe).join(', ')].filter(Boolean).join(' · ');

  botao.append(hora, nome, meta);
  botao.addEventListener('click', () => abrirFormulario(oc));
  return botao;
}

const contagem = (n) => ['Nenhum evento', '1 evento'][n] ?? `${n} eventos`;

// ====== Visão Dia ======
function desenharDia() {
  const data = iso(diaAtual);
  const eventos = eventosDoDia(data);
  const nomeMes = MESES[diaAtual.getMonth()];
  titulo.textContent = `${diaAtual.getDate()} ${nomeMes.slice(0, 3)} ${diaAtual.getFullYear()}`;

  const semana = diaAtual.toLocaleDateString('pt-BR', { weekday: 'long' });
  document.getElementById('dv-semana').textContent = data === iso(new Date()) ? `${semana} · hoje` : semana;
  document.getElementById('dv-numero').textContent = diaAtual.getDate();
  document.getElementById('dv-mesano').textContent = `${nomeMes} ${diaAtual.getFullYear()}`;
  document.getElementById('dv-contagem').textContent = contagem(eventos.length);

  document.getElementById('dv-linha').replaceChildren(...eventos.map((oc) => {
    const item = document.createElement('li');
    const cartao = cartaoDeEvento(oc);
    cartao.style.setProperty('--fundo', faixa(oc.pessoas.map(corDe))); // no Dia, o cartão é pintado da cor
    item.append(cartao);
    return item;
  }));
  document.getElementById('dv-livre').hidden = eventos.length > 0;
}

// ====== Visão Agenda: próximos 90 dias, só os dias com evento ======
const DIAS_DA_AGENDA = 90;
const SEMANA_CURTA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function desenharListaAgenda() {
  titulo.textContent = 'Agenda';
  const lista = document.getElementById('ag-lista');
  lista.replaceChildren();
  const hoje = new Date();

  for (let i = 0; i < DIAS_DA_AGENDA; i++) {
    const dia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i);
    const eventos = eventosDoDia(iso(dia));
    if (eventos.length === 0) continue;

    const grupo = document.createElement('li');
    const data = document.createElement('h2');
    data.className = i === 0 ? 'ag-data hoje' : 'ag-data';
    const texto = `${SEMANA_CURTA[dia.getDay()]}, ${dia.getDate()} ${MESES[dia.getMonth()].slice(0, 3)}.`;
    data.textContent = i === 0 ? `${texto} · hoje` : texto;

    const itens = document.createElement('ul');
    itens.className = 'ag-itens';
    for (const oc of eventos) {
      const item = document.createElement('li');
      item.append(cartaoDeEvento(oc));
      itens.append(item);
    }
    grupo.append(data, itens);
    lista.append(grupo);
  }
  document.getElementById('ag-vazio').hidden = lista.children.length > 0;
}

escolherVisao('month');

// ====== Agenda do banco, ao vivo ======
// Chamado pelo login.js quando o calendário aparece. Lê tudo do Supabase e passa a ouvir mudanças:
// quando alguém salva em outro celular, este relê e redesenha sozinho.
let canalAgenda = null;
let esperaRealtime = null;

async function abrirAgenda() {
  await carregarAgenda();
  desenhar();
  const eu = PESSOAS.find((p) => p.id === localStorage.getItem('bd-sessao'));
  if (eu) preencherAvatar(document.getElementById('perfil-avatar'), eu); // quem está logado, no cabeçalho
  if (canalAgenda) return;                          // ouvir uma vez só
  canalAgenda = db.channel('agenda')
    .on('postgres_changes', { event: '*', schema: 'public' }, () => {
      clearTimeout(esperaRealtime);                 // um salvar mexe em várias linhas: junta tudo num redesenho
      esperaRealtime = setTimeout(() => carregarAgenda().then(desenhar).catch(console.error), 300);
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
