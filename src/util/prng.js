// Gerador pseudoaleatório com semente fixa (mulberry32) para que
// todos os experimentos sejam reproduzíveis.
function criarAleatorio(semente) {
  let estado = semente >>> 0;
  function proximo() {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    proximo,
    inteiro: function (min, max) { return min + Math.floor(proximo() * (max - min + 1)); },
    escolher: function (lista) { return lista[Math.floor(proximo() * lista.length)]; },
    // Fisher-Yates: embaralha uma cópia, O(n).
    embaralhar: function (lista) {
      const copia = lista.slice();
      for (let i = copia.length - 1; i > 0; i--) {
        const j = Math.floor(proximo() * (i + 1));
        const tmp = copia[i]; copia[i] = copia[j]; copia[j] = tmp;
      }
      return copia;
    },
  };
}
module.exports = { criarAleatorio };
