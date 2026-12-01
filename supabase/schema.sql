-- ====== Bueno's Dias: banco no Supabase ======
-- Como usar: Supabase > SQL Editor > New query > cole este arquivo inteiro > Run. Rodar uma vez só.
-- Modelo do 03_DADOS.md, com as mudanças decididas depois:
--   * login por pessoa (Supabase Auth): pessoas.user_id liga a pessoa à conta dela;
--   * eventos e exceções só para quem fez login (antes: liberado para a chave anon);
--   * pessoas legível sem login, porque a tela de login mostra os avatares (só nome e cor; e-mail não fica aqui).

-- ---------- Tabelas ----------
create table pessoas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cor text not null,                                  -- hex, ex. '#fe99d9'
  foto_path text,                                     -- caminho no bucket 'fotos' (lição 11)
  ordem int not null default 0,
  user_id uuid unique references auth.users(id) on delete set null, -- a conta de login desta pessoa
  criado_em timestamptz not null default now()
);

create table eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  local text,
  dia_inteiro boolean not null default false,
  -- dia inteiro: data_inicio/data_fim (date). Com horário: inicio/fim (timestamptz). Nunca misturar.
  data_inicio date,
  data_fim date,
  inicio timestamptz,
  fim timestamptz,
  -- repetição (regra da série); null = não repete
  recorrencia text check (recorrencia in ('diaria', 'semanal', 'mensal', 'anual')),
  dias_semana smallint[],                             -- só 'semanal': 0 = domingo ... 6 = sábado
  repetir_ate date,                                   -- null = para sempre
  criado_por uuid references pessoas(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (
    (dia_inteiro and data_inicio is not null and inicio is null)
    or (not dia_inteiro and inicio is not null and fim is not null and fim >= inicio)
  )
);

-- N:N evento <-> pessoas
create table evento_pessoas (
  evento_id uuid references eventos(id) on delete cascade,
  pessoa_id uuid references pessoas(id) on delete cascade,
  primary key (evento_id, pessoa_id)
);

-- Exceções de uma série ("só este")
create table excecoes (
  id uuid primary key default gen_random_uuid(),
  evento_id uuid not null references eventos(id) on delete cascade,
  data_ocorrencia date not null,                      -- qual ocorrência (a data calculada original)
  cancelada boolean not null default false,           -- true = "excluir só este"
  titulo text, local text, inicio timestamptz, fim timestamptz, -- null = herda da série
  unique (evento_id, data_ocorrencia)
);

-- ---------- Acesso pela API (necessário se "Grant API access to new tables automatically" ficou desmarcado) ----------
grant usage on schema public to anon, authenticated;
grant select on pessoas to anon;
grant select, insert, update on pessoas to authenticated;
grant select, insert, update, delete on eventos, evento_pessoas, excecoes to authenticated;

-- ---------- Segurança (RLS) ----------
alter table pessoas enable row level security;
alter table eventos enable row level security;
alter table evento_pessoas enable row level security;
alter table excecoes enable row level security;

-- Tela de login: qualquer um vê nome e cor das pessoas
create policy "ver pessoas" on pessoas for select to anon, authenticated using (true);
-- Cadastrar e editar pessoas: só logado
create policy "cadastrar pessoas" on pessoas for insert to authenticated with check (true);
create policy "atualizar pessoas" on pessoas for update to authenticated using (true) with check (true);

-- Agenda: tudo liberado para quem fez login (família), nada para quem não fez
create policy "familia" on eventos for all to authenticated using (true) with check (true);
create policy "familia" on evento_pessoas for all to authenticated using (true) with check (true);
create policy "familia" on excecoes for all to authenticated using (true) with check (true);

-- ---------- Tempo real (todos os celulares atualizam ao vivo) ----------
alter publication supabase_realtime add table pessoas, eventos, evento_pessoas, excecoes;
