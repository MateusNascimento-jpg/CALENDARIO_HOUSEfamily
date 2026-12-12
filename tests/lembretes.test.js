// Rodar: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { escolherLembretes } = require('../scripts/lembretes.js');

// Segunda-feira, 14/12/2026. Ana tem natação toda segunda 07:00; Beto tem almoço às 12:00 e um dia inteiro.
const dados = {
  pessoas: [{ id: 'a', nome: 'Ana', user_id: 'ua' }, { id: 'b', nome: 'Beto', user_id: 'ub' }, { id: 'c', nome: 'Caio', user_id: null }],
  emails: { ua: 'ana@exemplo.com', ub: 'beto@exemplo.com' },
  eventos: [
    { id: 'nat', titulo: 'Natação', local: 'Clube', data: '2026-12-07', inicio: '07:00', fim: '08:00', pessoas: ['a'], recorrencia: 'semanal', diasSemana: [1] },
    { id: 'alm', titulo: 'Almoço', data: '2026-12-14', inicio: '12:00', fim: '13:00', pessoas: ['b', 'c'] },
    { id: 'ani', titulo: 'Aniversário', data: '2026-12-14', diaInteiro: true, pessoas: ['b'] },
    { id: 'meia', titulo: 'Voo', data: '2026-12-15', inicio: '00:10', fim: '02:00', pessoas: ['a'] },
  ],
  excecoes: [],
};
const em = (h, m, dia = 14) => new Date(2026, 11, dia, h, m);
const chaves = (lista) => lista.map((l) => l.chave).sort();

test('resumo do dia: só entre 7h e 11h, uma vez por pessoa com evento', () => {
  assert.deepEqual(chaves(escolherLembretes(dados, em(6, 0), new Set())).filter((c) => c.startsWith('resumo')), []);
  const resumos = escolherLembretes(dados, em(7, 5), new Set()).filter((l) => l.chave.startsWith('resumo'));
  assert.deepEqual(chaves(resumos), ['resumo:2026-12-14:a', 'resumo:2026-12-14:b']);
  assert.match(resumos.find((l) => l.para === 'beto@exemplo.com').texto, /Dia inteiro - Aniversário[\s\S]*12:00 - Almoço/);
  assert.deepEqual(chaves(escolherLembretes(dados, em(11, 0), new Set())).filter((c) => c.startsWith('resumo')), []);
});

test('aviso antes: só quando faltam até 45 min, inclusive para série que se repete', () => {
  assert.deepEqual(chaves(escolherLembretes(dados, em(6, 0), new Set())), []);           // faltam 60 min
  assert.deepEqual(chaves(escolherLembretes(dados, em(6, 30), new Set())), ['antes:nat:2026-12-14:a']);
  assert.deepEqual(chaves(escolherLembretes(dados, em(7, 1), new Set())).filter((c) => c.startsWith('antes')), []);
});

test('não repete o que já foi mandado e pula quem não tem conta', () => {
  const ja = new Set(['antes:alm:2026-12-14:b']);
  assert.deepEqual(chaves(escolherLembretes(dados, em(11, 30), ja)), []);              // Caio não tem e-mail
  assert.deepEqual(chaves(escolherLembretes(dados, em(11, 30), new Set())), ['antes:alm:2026-12-14:b']);
});

test('evento logo depois da meia-noite é avisado na véspera', () => {
  assert.deepEqual(chaves(escolherLembretes(dados, em(23, 40), new Set())), ['antes:meia:2026-12-15:a']);
});

test('exceção "excluir só este" cancela o aviso daquele dia', () => {
  const comExcecao = { ...dados, excecoes: [{ eventoId: 'nat', data: '2026-12-14', cancelada: true }] };
  assert.deepEqual(chaves(escolherLembretes(comExcecao, em(6, 30), new Set())), []);
});
