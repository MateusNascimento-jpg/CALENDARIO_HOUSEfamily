// ====== Dados de teste ======
// shortcut: arrays fixos até a lição do Supabase; lá eles viram as tabelas pessoas, eventos e evento_pessoas.
// Carregado antes do app.js e do login.js, que leem estas duas constantes.

const PESSOAS = [
  { id: 'p1', nome: 'Mateus', cor: '#fe99d9' },
  { id: 'p2', nome: 'Pessoa 2', cor: '#ffe600' },
  { id: 'p3', nome: 'Pessoa 3', cor: '#5ce1e6' },
  { id: 'p4', nome: 'Pessoa 4', cor: '#7ed957' },
  { id: 'p5', nome: 'Pessoa 5', cor: '#ff6502' },
];

// Dia inteiro: diaInteiro true, sem horário. Com horário: inicio e fim em "HH:MM".
// Repetição: recorrencia ('diaria' | 'semanal' | 'mensal' | 'anual'), diasSemana (0 = domingo), repetirAte.
// Em eventos que repetem, `data` é o dia em que a série começa.
const EVENTOS = [
  { id: 'e1', titulo: 'Natação', data: '2026-11-03', inicio: '07:00', fim: '08:00', pessoas: ['p2'],
    recorrencia: 'semanal', diasSemana: [2, 4] },
  { id: 'e2', titulo: 'Dentista', data: '2026-11-10', inicio: '14:30', fim: '15:30', pessoas: ['p1'] },
  { id: 'e3', titulo: 'Reunião da escola', data: '2026-11-18', inicio: '19:00', fim: '20:30', pessoas: ['p1', 'p4'] },
  { id: 'e4', titulo: 'Aniversário da vó', data: '2026-11-22', diaInteiro: true, pessoas: ['p1', 'p2', 'p3', 'p4', 'p5'],
    recorrencia: 'anual' },
  { id: 'e5', titulo: 'Mercado', data: '2026-11-30', inicio: '18:00', fim: '19:00', pessoas: ['p3'] },
  { id: 'e6', titulo: 'Futebol', data: '2026-11-30', inicio: '20:00', fim: '21:30', pessoas: ['p5'] },
  { id: 'e7', titulo: 'Inglês', data: '2026-12-02', inicio: '17:00', fim: '18:00', pessoas: ['p4'],
    recorrencia: 'semanal', diasSemana: [3] },
  { id: 'e8', titulo: 'Médico', data: '2026-12-04', inicio: '09:00', fim: '10:00', pessoas: ['p2'] },
  { id: 'e9', titulo: 'Almoço em família', data: '2026-12-04', inicio: '12:00', fim: '14:00', pessoas: ['p1', 'p3'] },
  { id: 'e10', titulo: 'Academia', data: '2026-12-04', inicio: '18:00', fim: '19:00', pessoas: ['p5'] },
  { id: 'e11', titulo: 'Cinema', data: '2026-12-04', inicio: '20:30', fim: '22:30', pessoas: ['p4'] },
  { id: 'e12', titulo: 'Viagem', data: '2026-12-19', diaInteiro: true, pessoas: ['p1', 'p2'] },
  { id: 'e13', titulo: 'Pagar aluguel', data: '2026-10-31', diaInteiro: true, pessoas: ['p1'],
    recorrencia: 'mensal' },                        // dia 31: em novembro cai no dia 30
];

// Exceções de séries: { eventoId, data (a ocorrência), cancelada, titulo, local, inicio, fim }
const EXCECOES = [
  { eventoId: 'e1', data: '2026-11-26', cancelada: true }, // sem natação nesta quinta
];
