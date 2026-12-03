// Ponto de entrada na Vercel: toda requisição (páginas, arquivos e API)
// passa pelo mesmo servidor do projeto, então login, redirecionamentos e
// proteções funcionam igual ao `npm start`.
// As bases (sintética e amostra real BPI 2019) são carregadas quando a
// instância inicia e reaproveitadas pelas requisições seguintes.
const { tratarRequisicao } = require('../server');

module.exports = tratarRequisicao;
