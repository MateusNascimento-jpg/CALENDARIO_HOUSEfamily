// ====== Motor de repetição ======
// Funções puras: recebem dados, devolvem resultado, não mexem na tela. Por isso dá para testar no Node.
// Regras (03_DADOS §4): nunca gravar uma linha por ocorrência; calcular aqui a partir da regra da série.

// Data local no formato AAAA-MM-DD (nunca toISOString: ela usa UTC e pode voltar um dia)
function iso(data) {
  const m = String(data.getMonth() + 1).padStart(2, '0');
  const d = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${m}-${d}`;
}

// "2026-11-30" -> Date à meia-noite local
function dataDeIso(texto) {
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d);
}

// Dia 0 do mês seguinte = último dia deste mês (28, 29, 30 ou 31)
const ultimoDiaDoMes = (ano, mes) => new Date(ano, mes + 1, 0).getDate();

// Dia do mês em que a série cai neste mês: 31 vira 30 em novembro, 29/02 vira 28/02 fora do ano bissexto
const diaNoMes = (diaDaAncora, data) =>
  Math.min(diaDaAncora, ultimoDiaDoMes(data.getFullYear(), data.getMonth()));

// A regra da série acontece neste dia? (ainda sem olhar as exceções)
function ocorreEm(ev, dia) {
  const ancora = dataDeIso(ev.data);               // a data de início da série
  if (dia < ancora) return false;
  if (ev.repetirAte && dia > dataDeIso(ev.repetirAte)) return false;

  switch (ev.recorrencia) {
    case 'diaria':
      return true;
    case 'semanal': {
      const dias = ev.diasSemana?.length ? ev.diasSemana : [ancora.getDay()]; // sem dias escolhidos: o da âncora
      return dias.includes(dia.getDay());
    }
    case 'mensal':
      return dia.getDate() === diaNoMes(ancora.getDate(), dia);
    case 'anual':
      return dia.getMonth() === ancora.getMonth() && dia.getDate() === diaNoMes(ancora.getDate(), dia);
    default:                                       // não repete: só no próprio dia
      return iso(dia) === ev.data;
  }
}

const CAMPOS_DA_EXCECAO = ['titulo', 'local', 'inicio', 'fim'];

// Ocorrências de uma data, já com as exceções aplicadas e em ordem (dia inteiro primeiro, depois horário).
// Cada ocorrência é uma cópia do evento com `data` = o dia dela e `serie` = o evento original.
function ocorrenciasDoDia(eventos, excecoes, data) {
  const dia = dataDeIso(data);
  const lista = [];
  for (const ev of eventos) {
    if (!ocorreEm(ev, dia)) continue;
    const exc = excecoes.find((x) => x.eventoId === ev.id && x.data === data);
    if (exc?.cancelada) continue;                  // "apagar só este"
    const sobrescritas = {};                       // "editar só este": campos preenchidos vencem os da série
    for (const campo of CAMPOS_DA_EXCECAO) if (exc?.[campo] != null) sobrescritas[campo] = exc[campo];
    lista.push({ ...ev, ...sobrescritas, data, serie: ev });
  }
  const chave = (o) => (o.diaInteiro ? '' : o.inicio);
  return lista.sort((a, b) => chave(a).localeCompare(chave(b)));
}

// No Node (testes) exporta; no navegador `module` não existe e esta linha é ignorada
if (typeof module !== 'undefined') module.exports = { iso, dataDeIso, ocorreEm, ocorrenciasDoDia };
