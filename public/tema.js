// ====== Tema de cores ======
// Carregado no <head> SEM defer: aplica antes da página aparecer, então ela não pisca com o tema errado.
// Fica salvo no aparelho: bd-tema = tropical | oceano | frutas. O app é sempre claro.

function aplicarAparencia() {
  document.documentElement.dataset.tema = localStorage.getItem('bd-tema') || 'tropical';
}

aplicarAparencia();
