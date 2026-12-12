// ====== Tema de cores e modo escuro ======
// Carregado no <head> SEM defer: aplica antes da página aparecer, então ela não pisca clara antes de escurecer.
// Fica salvo no aparelho: bd-tema = tropical | oceano | frutas; bd-modo = auto | claro | escuro.

const escuroNoCelular = matchMedia('(prefers-color-scheme: dark)');

function aplicarAparencia() {
  const modo = localStorage.getItem('bd-modo') || 'auto';
  const escuro = modo === 'escuro' || (modo === 'auto' && escuroNoCelular.matches);
  document.documentElement.dataset.tema = localStorage.getItem('bd-tema') || 'tropical';
  document.documentElement.dataset.escuro = escuro ? 'sim' : 'nao';
}

escuroNoCelular.addEventListener('change', aplicarAparencia); // no "auto", segue o celular na hora
aplicarAparencia();
