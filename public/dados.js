// ====== Dados: Supabase ======
// A chave publicável é pública por natureza (vai para o navegador de todo mundo).
// Quem protege os dados são as políticas (RLS) do supabase/schema.sql: sem login, a agenda não aparece.
const SUPABASE_URL = 'https://lceocifhiidugjvubwue.supabase.co';
const SUPABASE_CHAVE = 'sb_publishable_u8so2PakUBzjbRJkViiBNQ_5gkIuiiB';

// pkce: o link do e-mail volta como ?code=..., sem misturar com as nossas rotas que usam #
const db = supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE, { auth: { flowType: 'pkce' } });

// Cópias em memória que o resto do app lê; o banco é a fonte da verdade
const PESSOAS = [];   // { id, nome, cor, user_id }
const EVENTOS = [];   // { id, titulo, local, data, diaInteiro, inicio, fim, pessoas, recorrencia, diasSemana, repetirAte, criadoPor }
const EXCECOES = [];  // { eventoId, data, cancelada, titulo, local, inicio, fim }

const trocarConteudo = (lista, itens) => lista.splice(0, lista.length, ...itens);

// Banco guarda horário como timestamptz; o app usa "HH:MM" no fuso do aparelho
const horaLocal = (ts) => (ts ? new Date(ts).toTimeString().slice(0, 5) : null);
const momento = (data, hora) => (hora ? new Date(`${data}T${hora}`).toISOString() : null);

async function checar(consulta) {
  const { data, error } = await consulta;
  if (error) throw error;
  return data;
}

// Pessoas: a tela de login precisa delas antes do login (o schema libera só a leitura)
async function carregarPessoas() {
  trocarConteudo(PESSOAS, await checar(db.from('pessoas').select('id, nome, cor, user_id, foto_path').order('ordem')));
}

// Endereço público da foto no bucket 'fotos' (ou null se a pessoa ainda não tem foto)
const fotoUrl = (pessoa) =>
  pessoa.foto_path ? db.storage.from('fotos').getPublicUrl(pessoa.foto_path).data.publicUrl : null;

// Troca a foto: envia o arquivo novo, aponta a pessoa para ele e apaga o antigo
async function salvarFoto(pessoa, foto) {
  const aleatorio = [...crypto.getRandomValues(new Uint8Array(12))] // funciona também em http na rede de casa
    .map((b) => b.toString(16).padStart(2, '0')).join('');
  const caminho = `${aleatorio}.${foto.type === 'image/webp' ? 'webp' : 'jpg'}`;
  await checar(db.storage.from('fotos').upload(caminho, foto, { contentType: foto.type }));
  await checar(db.from('pessoas').update({ foto_path: caminho }).eq('id', pessoa.id));
  if (pessoa.foto_path) await db.storage.from('fotos').remove([pessoa.foto_path]); // se falhar, sobra só um arquivo órfão
  await carregarPessoas();
}
const pessoasProntas = carregarPessoas();

// Agenda: só depois do login (as políticas bloqueiam antes)
async function carregarAgenda() {
  const [eventos, ligacoes, excecoes] = await Promise.all([
    checar(db.from('eventos').select('*')),
    checar(db.from('evento_pessoas').select('*')),
    checar(db.from('excecoes').select('*')),
  ]);
  trocarConteudo(EVENTOS, eventos.map((e) => ({
    id: e.id,
    titulo: e.titulo,
    local: e.local,
    diaInteiro: e.dia_inteiro,
    data: e.dia_inteiro ? e.data_inicio : iso(new Date(e.inicio)), // com horário: o dia local do início
    inicio: horaLocal(e.inicio),
    fim: horaLocal(e.fim),
    pessoas: ligacoes.filter((l) => l.evento_id === e.id).map((l) => l.pessoa_id),
    recorrencia: e.recorrencia,
    diasSemana: e.dias_semana ?? [],
    repetirAte: e.repetir_ate,
    criadoPor: e.criado_por,
  })));
  trocarConteudo(EXCECOES, excecoes.map((x) => ({
    eventoId: x.evento_id,
    data: x.data_ocorrencia,
    cancelada: x.cancelada,
    titulo: x.titulo,
    local: x.local,
    inicio: horaLocal(x.inicio),
    fim: horaLocal(x.fim),
  })));
}

// Cria ou atualiza a série inteira (upsert) e troca a lista de pessoas dela
// shortcut: 3 chamadas sem transação; se a internet cair no meio, as pessoas do evento podem ficar incompletas
async function salvarEvento(ev) {
  // Evento novo vem sem id: o banco gera (gen_random_uuid) e devolve. crypto.randomUUID só existe em https/localhost.
  const [{ id }] = await checar(db.from('eventos').upsert({
    id: ev.id,
    titulo: ev.titulo,
    local: ev.local,
    dia_inteiro: ev.diaInteiro,
    data_inicio: ev.diaInteiro ? ev.data : null,
    data_fim: ev.diaInteiro ? ev.data : null,
    inicio: ev.diaInteiro ? null : momento(ev.data, ev.inicio),
    fim: ev.diaInteiro ? null : momento(ev.data, ev.fim),
    recorrencia: ev.recorrencia,
    dias_semana: ev.diasSemana.length ? ev.diasSemana : null,
    repetir_ate: ev.repetirAte,
    criado_por: ev.criadoPor,
    atualizado_em: new Date().toISOString(),
  }).select('id'));
  await checar(db.from('evento_pessoas').delete().eq('evento_id', id));
  await checar(db.from('evento_pessoas').insert(ev.pessoas.map((p) => ({ evento_id: id, pessoa_id: p }))));
}

// Histórico de um evento (o banco anota sozinho; ver supabase/005_historico.sql), mais recente primeiro
const historicoDoEvento = (id) => checar(db.from('historico')
  .select('acao, data_ocorrencia, pessoa_id, feito_em')
  .eq('evento_id', id)
  .order('feito_em', { ascending: false })
  .limit(10));

// Apaga a série; pessoas e exceções dela somem junto (on delete cascade)
const excluirEvento = (id) => checar(db.from('eventos').delete().eq('id', id));

// "Só este": grava ou troca a exceção daquele dia (uma por evento + data)
const salvarExcecao = (x) => checar(db.from('excecoes').upsert({
  evento_id: x.eventoId,
  data_ocorrencia: x.data,
  cancelada: x.cancelada ?? false,
  titulo: x.titulo ?? null,
  local: x.local ?? null,
  inicio: momento(x.data, x.inicio),
  fim: momento(x.data, x.fim),
}, { onConflict: 'evento_id,data_ocorrencia' }));
