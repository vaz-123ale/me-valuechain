// Testes de src/util/dinheiro.js (valores em centavos inteiros). Silenciosos quando passam.
const { paraCentavos, aplicarPercentual, formatarBRL } = require('../src/util/dinheiro');

// O toLocaleString coloca um espaço especial (não separável) entre "R$" e o número.
// Trocamos qualquer espaço por um espaço comum para comparar o texto.
const texto = (centavos) => formatarBRL(centavos).replace(/\s/g, ' ');

// ---------- paraCentavos: reais -> centavos inteiros ----------
console.assert(paraCentavos(10) === 1000, 'R$ 10 vira 1000 centavos');
console.assert(paraCentavos(19.9) === 1990, 'R$ 19,90 vira 1990 centavos');
console.assert(paraCentavos('19.90') === 1990, 'aceita número em texto com ponto');
console.assert(paraCentavos(0) === 0, 'zero continua zero');
console.assert(paraCentavos(0.1 + 0.2) === 30, '0,1 + 0,2 (0,30000000000000004 no JS) vira exatamente 30 centavos');
console.assert(Number.isInteger(paraCentavos(1.15)), 'resultado é sempre inteiro');

// ---------- aplicarPercentual: percentual sobre centavos ----------
console.assert(aplicarPercentual(10000, 5) === 500, '5% de R$ 100,00 = R$ 5,00');
console.assert(aplicarPercentual(10000, 0) === 0, '0% não desconta nada');
console.assert(aplicarPercentual(10000, 100) === 10000, '100% é o valor inteiro');
console.assert(aplicarPercentual(0, 10) === 0, 'percentual de zero é zero');
console.assert(aplicarPercentual(999, 5) === 50, 'arredonda meio para cima: 49,95 centavos vira 50');
console.assert(aplicarPercentual(1001, 5) === 50, 'arredonda para baixo quando fica abaixo do meio: 50,05 vira 50');
console.assert(aplicarPercentual(1, 50) === 1, 'meio centavo (0,5) arredonda para cima');
console.assert(Number.isInteger(aplicarPercentual(12345, 7.5)), 'resultado é sempre inteiro (percentual quebrado)');

// Exemplo do README: 1.000 un. a R$ 100,00 com 5% de desconto = R$ 95.000,00 (sem frete).
const bruto = 1000 * 10000;
console.assert(bruto - aplicarPercentual(bruto, 5) === 9500000, 'exemplo do README: total negociado de R$ 95.000,00');

// ---------- formatarBRL: centavos -> texto em reais ----------
console.assert(texto(123456) === 'R$ 1.234,56', 'separador de milhar com ponto e decimais com vírgula');
console.assert(texto(5) === 'R$ 0,05', 'centavos abaixo de 10 mantêm o zero à esquerda');
console.assert(texto(0) === 'R$ 0,00', 'zero formatado');
console.assert(texto(100000000) === 'R$ 1.000.000,00', 'um milhão com dois separadores de milhar');
console.assert(texto(-2500).indexOf('25,00') !== -1 && texto(-2500).indexOf('-') !== -1, 'valor negativo mantém o sinal');
