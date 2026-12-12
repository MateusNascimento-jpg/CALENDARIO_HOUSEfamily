// ====== Robô de lembretes por e-mail ======
// Roda no GitHub Actions a cada 10 minutos (.github/workflows/lembretes.yml), no fuso de Brasília (TZ).
// Manda: o resumo do dia (7h às 11h, uma vez por pessoa) e um aviso uns 30 min antes de cada evento com horário.
// Segredos (variáveis de ambiente, nunca no código): SUPABASE_SERVICE_ROLE_KEY, GMAIL_USER, GMAIL_APP_PASSWORD.

const { iso, ocorrenciasDoDia } = require('../public/recorrencia.js'); // o mesmo motor de repetição do app

const SUPABASE_URL = 'https://lceocifhiidugjvubwue.supabase.co';
const SITE = 'https://buenos-dias.mateusnascimentobueno.workers.dev';
const AVISO_ATE_MIN = 45;        // avisa quando faltam até 45 min (o GitHub pode atrasar a rodada uns minutos)
const RESUMO_DAS = 7;            // resumo do dia entre 7h e 11h (se o robô atrasar, não chega à noite)
const RESUMO_ATE = 11;

// ---------- Lógica pura: decide o que mandar (testada em tests/lembretes.test.js) ----------
// dados: { pessoas, eventos, excecoes, emails: { user_id: email } }; enviados: Set de chaves já mandadas
function escolherLembretes(dados, agora, enviados) {
  const { pessoas, eventos, excecoes, emails } = dados;
  const emailDe = (pessoa) => emails[pessoa.user_id];
  const nomeDe = (id) => pessoas.find((p) => p.id === id)?.nome ?? '?';
  const linha = (oc) => `• ${oc.diaInteiro ? 'Dia inteiro' : oc.inicio} - ${oc.titulo}${oc.local ? ` (${oc.local})` : ''}`;
  const hoje = iso(agora);
  const amanha = iso(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1));
  const saida = [];

  // Resumo do dia: uma vez por pessoa, só se ela tiver evento hoje
  if (agora.getHours() >= RESUMO_DAS && agora.getHours() < RESUMO_ATE) {
    const deHoje = ocorrenciasDoDia(eventos, excecoes, hoje);
    for (const pessoa of pessoas) {
      const meus = deHoje.filter((oc) => oc.pessoas.includes(pessoa.id));
      const chave = `resumo:${hoje}:${pessoa.id}`;
      if (!emailDe(pessoa) || meus.length === 0 || enviados.has(chave)) continue;
      saida.push({
        chave,
        para: emailDe(pessoa),
        assunto: meus.length === 1 ? 'Hoje: 1 evento' : `Hoje: ${meus.length} eventos`,
        texto: `Bom dia, ${pessoa.nome}!\n\nHoje você tem:\n${meus.map(linha).join('\n')}\n\nAbrir a agenda: ${SITE}`,
      });
    }
  }

  // Antes do evento: hoje e amanhã (um evento às 00:10 é avisado às 23:40 da véspera)
  for (const data of [hoje, amanha]) {
    for (const oc of ocorrenciasDoDia(eventos, excecoes, data)) {
      if (oc.diaInteiro) continue;
      const faltam = (new Date(`${data}T${oc.inicio}`) - agora) / 60000;
      if (faltam <= 0 || faltam > AVISO_ATE_MIN) continue;
      for (const id of oc.pessoas) {
        const pessoa = pessoas.find((p) => p.id === id);
        const chave = `antes:${oc.id}:${data}:${id}`;
        if (!pessoa || !emailDe(pessoa) || enviados.has(chave)) continue;
        saida.push({
          chave,
          para: emailDe(pessoa),
          assunto: `Às ${oc.inicio}: ${oc.titulo}`,
          texto: `${oc.titulo} começa às ${oc.inicio}${oc.local ? `, em ${oc.local}` : ''}.\n`
            + `Com: ${oc.pessoas.map(nomeDe).join(', ')}.\n\nAbrir a agenda: ${SITE}`,
        });
      }
    }
  }
  return saida;
}

// ---------- Banco (Supabase) ----------
const horaLocal = (ts) => (ts ? new Date(ts).toTimeString().slice(0, 5) : null);

async function api(caminho, chave, opcoes = {}) {
  const resposta = await fetch(`${SUPABASE_URL}${caminho}`, {
    ...opcoes,
    headers: { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json', ...opcoes.headers },
  });
  if (!resposta.ok) throw new Error(`${caminho}: ${resposta.status} ${await resposta.text()}`);
  const corpo = await resposta.text();               // gravar (201/204) responde sem corpo
  return corpo ? JSON.parse(corpo) : null;
}

async function carregarDados(chave) {
  const rest = (tabela) => api(`/rest/v1/${tabela}`, chave);
  const [pessoas, eventos, ligacoes, excecoes, contas] = await Promise.all([
    rest('pessoas?select=id,nome,user_id'),
    rest('eventos?select=*'),
    rest('evento_pessoas?select=*'),
    rest('excecoes?select=*'),
    api('/auth/v1/admin/users?per_page=1000', chave),     // os e-mails ficam nas contas, não na tabela pessoas
  ]);
  return {
    pessoas,
    emails: Object.fromEntries(contas.users.map((u) => [u.id, u.email])),
    // Mesmo formato que o app usa (public/dados.js)
    eventos: eventos.map((e) => ({
      id: e.id,
      titulo: e.titulo,
      local: e.local,
      diaInteiro: e.dia_inteiro,
      data: e.dia_inteiro ? e.data_inicio : iso(new Date(e.inicio)),
      inicio: horaLocal(e.inicio),
      fim: horaLocal(e.fim),
      pessoas: ligacoes.filter((l) => l.evento_id === e.id).map((l) => l.pessoa_id),
      recorrencia: e.recorrencia,
      diasSemana: e.dias_semana ?? [],
      repetirAte: e.repetir_ate,
    })),
    excecoes: excecoes.map((x) => ({
      eventoId: x.evento_id,
      data: x.data_ocorrencia,
      cancelada: x.cancelada,
      titulo: x.titulo,
      local: x.local,
      inicio: horaLocal(x.inicio),
      fim: horaLocal(x.fim),
    })),
  };
}

// ---------- Rodada ----------
async function rodar() {
  const { SUPABASE_SERVICE_ROLE_KEY: chave, GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
  if (!chave || !GMAIL_USER || !GMAIL_APP_PASSWORD) throw new Error('Faltam os segredos no ambiente.');

  const agora = new Date();
  const dados = await carregarDados(chave);
  const ontem = new Date(agora.getTime() - 2 * 864e5).toISOString();
  const jaMandados = await api(`/rest/v1/lembretes_enviados?select=chave&enviado_em=gte.${ontem}`, chave);
  console.log(`Já enviados (últimos 2 dias): ${jaMandados.length}`);
  const lembretes = escolherLembretes(dados, agora, new Set(jaMandados.map((l) => l.chave)));
  if (lembretes.length === 0) return console.log('Nada para mandar agora.');

  const nodemailer = require('nodemailer');
  const correio = nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD },
  });
  for (const l of lembretes) {
    // Manda primeiro e anota depois: se o e-mail falhar, a próxima rodada tenta de novo
    await correio.sendMail({ from: `"Bueno's Dias" <${GMAIL_USER}>`, to: l.para, subject: l.assunto, text: l.texto });
    await api('/rest/v1/lembretes_enviados', chave, { method: 'POST', body: JSON.stringify({ chave: l.chave }) });
    console.log(`Enviado: ${l.chave}`);
  }
}

if (require.main === module) {
  rodar().catch((falha) => { console.error(falha); process.exit(1); });
}

module.exports = { escolherLembretes };
