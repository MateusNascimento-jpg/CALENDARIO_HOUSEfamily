-- ====== Bueno's Dias: lembretes por e-mail ======
-- Rodar uma vez no SQL Editor. O robô (scripts/lembretes.js) anota aqui cada aviso enviado,
-- para ninguém receber o mesmo lembrete duas vezes.
--   chave = 'resumo:2026-12-14:<pessoa>'  ou  'antes:<evento>:2026-12-14:<pessoa>'

create table lembretes_enviados (
  chave text primary key,
  enviado_em timestamptz not null default now()
);

-- RLS ligado e nenhuma política: o app não lê nem grava. Só o robô, com a chave service_role.
alter table lembretes_enviados enable row level security;
revoke all on lembretes_enviados from anon, authenticated;
