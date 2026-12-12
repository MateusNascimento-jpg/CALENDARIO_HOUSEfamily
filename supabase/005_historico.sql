-- ====== Bueno's Dias: histórico de alterações ======
-- Rodar uma vez no SQL Editor. O próprio banco anota quem criou, alterou ou excluiu cada evento,
-- por gatilhos (triggers): vale para qualquer celular e não depende do app lembrar de anotar.

create table historico (
  id bigint generated always as identity primary key,
  evento_id uuid not null,                 -- sem ligação forte: o histórico continua depois que o evento é excluído
  titulo text not null,                    -- o título na hora da mudança
  acao text not null check (acao in ('criou', 'alterou', 'excluiu', 'alterou_dia', 'excluiu_dia')),
  data_ocorrencia date,                    -- só nos "só este": qual dia da série mudou
  pessoa_id uuid references pessoas(id) on delete set null, -- quem fez (null = feito fora do app)
  feito_em timestamptz not null default now()
);
create index historico_por_evento on historico (evento_id, feito_em desc);

-- A família só lê. Quem escreve é o gatilho abaixo.
alter table historico enable row level security;
grant select on historico to authenticated;
create policy "familia le historico" on historico for select to authenticated using (public.eh_da_familia());

-- Quem fez = a pessoa ligada à conta que está logada (auth.uid())
create function registrar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  quem uuid := (select id from pessoas where user_id = auth.uid());
begin
  if tg_table_name = 'eventos' then
    if tg_op = 'INSERT' then
      insert into historico (evento_id, titulo, acao, pessoa_id) values (new.id, new.titulo, 'criou', quem);
    elsif tg_op = 'UPDATE' then
      insert into historico (evento_id, titulo, acao, pessoa_id) values (new.id, new.titulo, 'alterou', quem);
    else
      insert into historico (evento_id, titulo, acao, pessoa_id) values (old.id, old.titulo, 'excluiu', quem);
    end if;
  else -- excecoes: "só este" (alterar ou excluir um dia da série)
    insert into historico (evento_id, titulo, acao, data_ocorrencia, pessoa_id)
    values (
      new.evento_id,
      coalesce(new.titulo, (select titulo from eventos where id = new.evento_id)),
      case when new.cancelada then 'excluiu_dia' else 'alterou_dia' end,
      new.data_ocorrencia,
      quem
    );
  end if;
  return null;
end $$;

create trigger historico_eventos after insert or update or delete on eventos
  for each row execute function registrar_historico();
create trigger historico_excecoes after insert or update on excecoes
  for each row execute function registrar_historico();
