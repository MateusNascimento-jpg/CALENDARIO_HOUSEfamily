-- ====== Bueno's Dias: cadastro por convite ======
-- Rodar uma vez no SQL Editor, depois do schema.sql.
-- Cada pessoa se cadastra sozinha, mas só entra na agenda se o e-mail dela estiver na lista de convites
-- e tiver sido confirmado pelo link do e-mail.

-- ---------- Convites: e-mail -> pessoa ----------
-- RLS ligado e nenhuma política: ninguém lê nem grava pelo app. Só você, aqui no SQL Editor.
create table convites (
  email text primary key check (email = lower(email)),  -- sempre em minúsculas
  pessoa_id uuid not null unique references pessoas(id) on delete cascade
);
alter table convites enable row level security;
revoke all on convites from anon, authenticated;

-- ---------- Liga a conta à pessoa quando o e-mail é confirmado ----------
-- security definer: roda com permissão do dono do banco (precisa ler convites e mudar pessoas)
create function ligar_conta_convidada() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null then
    update pessoas p
       set user_id = new.id
      from convites c
     where c.email = lower(new.email)
       and c.pessoa_id = p.id
       and p.user_id is null;                            -- não rouba a pessoa de outra conta
  end if;
  return new;
end $$;

create trigger ao_confirmar_email
after insert or update of email_confirmed_at on auth.users
for each row execute function ligar_conta_convidada();

-- ---------- Agenda só para quem é da família ----------
-- Antes: qualquer conta logada. Agora: só contas ligadas a uma pessoa (convidadas e confirmadas).
create function eh_da_familia() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from pessoas where user_id = auth.uid());
$$;

drop policy "familia" on eventos;
drop policy "familia" on evento_pessoas;
drop policy "familia" on excecoes;
drop policy "cadastrar pessoas" on pessoas;
drop policy "atualizar pessoas" on pessoas;

create policy "familia" on eventos for all to authenticated using (eh_da_familia()) with check (eh_da_familia());
create policy "familia" on evento_pessoas for all to authenticated using (eh_da_familia()) with check (eh_da_familia());
create policy "familia" on excecoes for all to authenticated using (eh_da_familia()) with check (eh_da_familia());
create policy "cadastrar pessoas" on pessoas for insert to authenticated with check (eh_da_familia());
create policy "atualizar pessoas" on pessoas for update to authenticated using (eh_da_familia()) with check (eh_da_familia());

-- ---------- Como convidar alguém (troque nome, cor, ordem e e-mail; rode uma vez por pessoa) ----------
-- with nova as (
--   insert into pessoas (nome, cor, ordem) values ('Nome', '#ffe600', 2) returning id
-- )
-- insert into convites (email, pessoa_id) select lower('email@gmail.com'), id from nova;
