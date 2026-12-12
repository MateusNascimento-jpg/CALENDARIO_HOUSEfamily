// ====== Minha foto ======
// Usa do dados.js: PESSOAS, salvarFoto(). Do app.js: preencherAvatar(). Do eventos.js: modal, form, campo(),
// abrirModal(), aviso().

const LADO_FOTO = 256;                              // px; o maior avatar tem 96px, sobra para telas de alta densidade
const MAX_BYTES = 50_000;                           // alvo combinado: ~50 KB por foto

const eu = () => PESSOAS.find((p) => p.id === localStorage.getItem('bd-sessao'));
const tela = campo('recorte-canvas');
const zoom = campo('recorte-zoom');

// Enquadramento: a imagem escolhida e o centro do recorte (em pixels da imagem)
let imagem = null;
let centroX = 0;
let centroY = 0;

// Lado do quadrado recortado: zoom 1 = o maior quadrado que cabe; zoom 3 = um terço disso
const ladoDoRecorte = () => Math.min(imagem.width, imagem.height) / Number(zoom.value);

// Desenha o recorte atual no canvas, sem deixar o quadrado sair da imagem
function desenharRecorte() {
  const lado = ladoDoRecorte();
  centroX = Math.min(Math.max(centroX, lado / 2), imagem.width - lado / 2);
  centroY = Math.min(Math.max(centroY, lado / 2), imagem.height - lado / 2);
  tela.getContext('2d').drawImage(
    imagem, centroX - lado / 2, centroY - lado / 2, lado, lado, 0, 0, LADO_FOTO, LADO_FOTO,
  );
}

// Move o recorte; dx/dy em pixels da tela, convertidos para pixels da imagem
function moverRecorte(dx, dy) {
  const escala = ladoDoRecorte() / tela.clientWidth;
  centroX -= dx * escala;                           // arrastar a foto para a direita = olhar mais à esquerda
  centroY -= dy * escala;
  desenharRecorte();
}

// Arrastar com dedo ou mouse (pointer events cobrem os dois)
let ultimoPonto = null;
tela.addEventListener('pointerdown', (e) => {
  ultimoPonto = { x: e.clientX, y: e.clientY };
  tela.setPointerCapture(e.pointerId);
});
tela.addEventListener('pointermove', (e) => {
  if (!ultimoPonto) return;
  moverRecorte(e.clientX - ultimoPonto.x, e.clientY - ultimoPonto.y);
  ultimoPonto = { x: e.clientX, y: e.clientY };
});
tela.addEventListener('pointerup', () => { ultimoPonto = null; });

// Teclado: setas movem 10px por toque
const SETAS = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
tela.addEventListener('keydown', (e) => {
  if (!SETAS[e.key]) return;
  e.preventDefault();
  moverRecorte(...SETAS[e.key]);
});

zoom.addEventListener('input', desenharRecorte);

// Exporta o canvas (já em 256x256) baixando a qualidade até caber em ~50 KB
async function exportarFoto() {
  // Safari antigo não gera WebP (devolve PNG, que o bucket recusa): aí usamos JPEG
  const tipo = tela.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  let foto;
  for (let qualidade = 0.85; qualidade >= 0.4; qualidade -= 0.15) {
    foto = await new Promise((pronto) => tela.toBlob(pronto, tipo, qualidade));
    if (foto.size <= MAX_BYTES) break;
  }
  return foto;
}

function mostrarRecorte(mostrar) {
  campo('recorte').hidden = !mostrar;
  campo('perfil-grande').hidden = mostrar;
  campo('perfil-escolher').textContent = mostrar ? 'Escolher outra foto' : 'Escolher foto';
  campo('perfil-escolher').classList.toggle('secundario', mostrar); // o botão principal passa a ser "Salvar foto"
}

function mensagemPerfil(texto, erro = false) {
  const msg = campo('perfil-msg');
  msg.textContent = texto;
  msg.classList.toggle('error', erro);
}

function abrirPerfil() {
  const pessoa = eu();
  if (!pessoa) return;
  campo('perfil-nome').textContent = pessoa.nome;
  preencherAvatar(campo('perfil-grande'), pessoa);
  mostrarRecorte(false);
  mensagemPerfil('');
  marcarEscolha('tema', localStorage.getItem('bd-tema') || 'tropical');
  marcarEscolha('modo', localStorage.getItem('bd-modo') || 'auto');
  abrirModal('perfil');
}

// ====== Tema e modo escuro: salvos neste aparelho; o tema.js aplica ======
const marcarEscolha = (nome, valor) => {
  campo('modal-perfil').querySelector(`input[name="${nome}"][value="${valor}"]`).checked = true;
};

campo('modal-perfil').addEventListener('change', (e) => {
  if (e.target.name === 'tema') localStorage.setItem('bd-tema', e.target.value);
  else if (e.target.name === 'modo') localStorage.setItem('bd-modo', e.target.value);
  else return;                                      // outros campos (ex.: escolher foto) não são daqui
  aplicarAparencia();                               // troca na hora, sem recarregar
});

campo('perfil').addEventListener('click', abrirPerfil);
campo('perfil-escolher').addEventListener('click', () => campo('perfil-arquivo').click());
campo('recorte-cancelar').addEventListener('click', () => mostrarRecorte(false));
document.querySelector('.perfil-sair').addEventListener('click', () => modal.close());

// Escolheu a foto: abre o enquadramento centralizado, sem zoom
campo('perfil-arquivo').addEventListener('change', async (e) => {
  const arquivo = e.target.files[0];
  e.target.value = '';                              // deixa escolher o mesmo arquivo de novo
  if (!arquivo) return;
  try {
    imagem = await createImageBitmap(arquivo);      // já respeita a rotação da foto do celular
  } catch {
    return mensagemPerfil('Não foi possível abrir essa imagem. Tente outra.', true);
  }
  centroX = imagem.width / 2;
  centroY = imagem.height / 2;
  zoom.value = 1;
  desenharRecorte();
  mostrarRecorte(true);
  mensagemPerfil('Arraste para enquadrar e use o zoom.');
  tela.focus();
});

campo('recorte-salvar').addEventListener('click', async () => {
  const botao = campo('recorte-salvar');
  botao.disabled = true;
  mensagemPerfil('Enviando...');
  try {
    await salvarFoto(eu(), await exportarFoto());
    const pessoa = eu();                            // já recarregada, com a foto nova
    preencherAvatar(campo('perfil-grande'), pessoa);
    preencherAvatar(campo('perfil-avatar'), pessoa);
    for (const escolha of form.querySelectorAll('.pick')) { // avatares do formulário de evento
      const p = PESSOAS.find((x) => x.id === escolha.querySelector('input').value);
      if (p) preencherAvatar(escolha.querySelector('.login-avatar'), p);
    }
    mostrarRecorte(false);
    mensagemPerfil('Foto salva!');
    aviso('Foto atualizada');
  } catch (falha) {
    console.error(falha);
    mensagemPerfil('Não foi possível salvar a foto. Confira a internet e tente de novo.', true);
  } finally {
    botao.disabled = false;
  }
});
