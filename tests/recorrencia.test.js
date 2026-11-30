// Rodar: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { dataDeIso, ocorreEm, ocorrenciasDoDia } = require('../public/recorrencia.js');

const em = (ev, data) => ocorreEm(ev, dataDeIso(data));

test('não repete: só no próprio dia', () => {
  const ev = { data: '2026-11-10' };
  assert.equal(em(ev, '2026-11-10'), true);
  assert.equal(em(ev, '2026-11-11'), false);
});

test('mensal no dia 31 cai no último dia dos meses curtos', () => {
  const ev = { data: '2026-10-31', recorrencia: 'mensal' };
  assert.equal(em(ev, '2026-11-30'), true);
  assert.equal(em(ev, '2026-12-31'), true);
  assert.equal(em(ev, '2026-12-30'), false);
  assert.equal(em(ev, '2027-02-28'), true);
  assert.equal(em(ev, '2026-09-30'), false);       // antes do início da série
});

test('anual em 29/02 cai em 28/02 fora do ano bissexto', () => {
  const ev = { data: '2028-02-29', recorrencia: 'anual' };
  assert.equal(em(ev, '2029-02-28'), true);
  assert.equal(em(ev, '2029-03-01'), false);
  assert.equal(em(ev, '2032-02-29'), true);
  assert.equal(em(ev, '2032-02-28'), false);
});

test('semanal: dias escolhidos, ou o dia da semana da âncora', () => {
  const tercaEQuinta = { data: '2026-11-03', recorrencia: 'semanal', diasSemana: [2, 4] };
  assert.equal(em(tercaEQuinta, '2026-11-05'), true);  // quinta
  assert.equal(em(tercaEQuinta, '2026-11-06'), false); // sexta
  const semDias = { data: '2026-11-03', recorrencia: 'semanal', diasSemana: [] };
  assert.equal(em(semDias, '2026-11-10'), true);       // terça seguinte
});

test('repetirAte encerra a série', () => {
  const ev = { data: '2026-11-01', recorrencia: 'diaria', repetirAte: '2026-11-05' };
  assert.equal(em(ev, '2026-11-05'), true);
  assert.equal(em(ev, '2026-11-06'), false);
});

test('exceções: apagar só este e editar só este', () => {
  const eventos = [{ id: 'a', titulo: 'Natação', data: '2026-11-03', recorrencia: 'semanal', diasSemana: [2] }];
  const excecoes = [
    { eventoId: 'a', data: '2026-11-10', cancelada: true },
    { eventoId: 'a', data: '2026-11-17', cancelada: false, titulo: 'Natação (piscina nova)' },
  ];
  assert.equal(ocorrenciasDoDia(eventos, excecoes, '2026-11-10').length, 0);
  const [oc] = ocorrenciasDoDia(eventos, excecoes, '2026-11-17');
  assert.equal(oc.titulo, 'Natação (piscina nova)');
  assert.equal(oc.data, '2026-11-17');
  assert.equal(oc.serie, eventos[0]);
  assert.equal(ocorrenciasDoDia(eventos, excecoes, '2026-11-24')[0].titulo, 'Natação');
});
