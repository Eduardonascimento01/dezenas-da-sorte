// teste.js - Testes da lógica. Rodar com: node teste.js

const { JOGOS, ORDEM_JOGOS, universo } = require("./jogos.js");
const G = require("./gerador.js");

// localStorage de mentira para testar o cache no node
const armazem = {};
globalThis.localStorage = {
  getItem: (k) => (k in armazem ? armazem[k] : null),
  setItem: (k, v) => { armazem[k] = String(v); },
  removeItem: (k) => { delete armazem[k]; }
};
const D = require("./dados.js");

let ok = 0, falhou = 0;
function confere(nome, condicao) {
  if (condicao) ok++; else { falhou++; console.log("FALHOU: " + nome); }
}

// 1. Chances do prêmio principal (conferidas em Python com math.comb)
confere("Mega 6 acertos", G.chanceUmEm(JOGOS.megasena, 6) === 50063860);
confere("Lotofácil 15 acertos", G.chanceUmEm(JOGOS.lotofacil, 15) === 3268760);
confere("Quina 5 acertos", G.chanceUmEm(JOGOS.quina, 5) === 24040016);
confere("Lotomania 20 acertos", G.chanceUmEm(JOGOS.lotomania, 20) === 11372636);
confere("Lotomania 0 acertos", G.chanceUmEm(JOGOS.lotomania, 0) === 11372636);
confere("Mega 5 acertos", G.chanceUmEm(JOGOS.megasena, 5) === 154518);

// 2. Universo de dezenas
confere("Lotomania vai de 00 a 99", universo(JOGOS.lotomania)[0] === "00" && universo(JOGOS.lotomania).length === 100);
confere("Lotofácil tem 25", universo(JOGOS.lotofacil).length === 25 && universo(JOGOS.lotofacil)[24] === "25");

// 3. Sorteio com peso: sem repetir, quantidade certa, dentro da faixa
for (const id of ORDEM_JOGOS) {
  const jogo = JOGOS[id];
  const cont = {};
  universo(jogo).forEach((dz, i) => { cont[dz] = i % 7; }); // inclui pesos 0
  let tudoCerto = true;
  for (let i = 0; i < 2000; i++) {
    const j = G.sortearJogo(cont, jogo);
    if (!D.dezenasValidas(j, jogo, jogo.marca)) { tudoCerto = false; break; }
    if (j.join() !== j.slice().sort().join()) { tudoCerto = false; break; }
  }
  confere("Sorteio válido 2000 vezes: " + id, tudoCerto);
}

// 4. O peso funciona: dezena com peso muito maior aparece muito mais
{
  const jogo = JOGOS.megasena, cont = {};
  universo(jogo).forEach((dz) => { cont[dz] = 1; });
  cont["07"] = 1000;
  let vezes = 0;
  for (let i = 0; i < 500; i++) if (G.sortearJogo(cont, jogo).includes("07")) vezes++;
  confere("Peso alto quase sempre entra", vezes > 450);
}

// 5. Jogos de uma geração não se repetem
{
  const jogo = JOGOS.lotofacil, cont = {};
  universo(jogo).forEach((dz) => { cont[dz] = 100; });
  const r = G.gerarJogos(cont, jogo, 50);
  confere("50 jogos diferentes", r.completo && new Set(r.jogos.map((j) => j.join())).size === 50);
}

// 6. Desiste quando não dá para fazer jogos diferentes (aleatório preso)
{
  const jogo = JOGOS.megasena, cont = {};
  universo(jogo).forEach((dz) => { cont[dz] = 1; });
  const r = G.gerarJogos(cont, jogo, 3, () => 0);
  confere("Para sem travar e avisa", r.jogos.length === 1 && r.completo === false);
}

// 7. Conferir e premiar
confere("Conferir 4 acertos", G.conferir(["01", "02", "03", "04", "05", "06"], ["01", "02", "03", "04", "50", "60"]) === 4);
confere("Mega 4 premia", G.premia(JOGOS.megasena, 4) === true);
confere("Mega 3 não premia", G.premia(JOGOS.megasena, 3) === false);
confere("Lotomania 0 premia", G.premia(JOGOS.lotomania, 0) === true);

// 8. Frequência com histórico pequeno
{
  const jogo = JOGOS.quina;
  const lista = [
    { concurso: 2, data: "02/01/2026", dezenas: ["01", "02", "03", "04", "05"] },
    { concurso: 1, data: "01/01/2026", dezenas: ["01", "10", "20", "30", "40"] },
    { concurso: 3, data: "03/01/2026", dezenas: ["01", "02", "99", "04", "05"] }, // 99 fora da faixa: descartar
    { concurso: 4, data: "04/01/2026", dezenas: ["01", "01", "02", "03", "04"] }, // repetida: descartar
    { concurso: 5, data: "05/01/2026", dezenas: ["80", "02", "03"] }               // faltando: descartar
  ];
  const avisoOriginal = console.warn; console.warn = () => {};
  const c = D.calcularCache(lista, jogo, new Date("2026-12-11T12:00:00Z"));
  console.warn = avisoOriginal;
  confere("Descarta inválidos e conta 2", c.todos.n === 2);
  confere("Dezena 01 saiu 2 vezes", c.todos.cont["01"] === 2);
  confere("Dezena 80 saiu 0 vezes", c.todos.cont["80"] === 0);
  confere("Último concurso é o 2", c.ultimo === 2 && c.ultimoResultado.concurso === 2);
  confere("Cache calculado é válido", D.cacheValido(c, jogo));
  confere("Ranking começa pela 01", G.ranking(c.todos.cont)[0].dezena === "01");

  // 9. Cache guardado e cache estragado
  D.salvarCache(jogo, c);
  confere("Cache volta igual", D.lerCache(jogo) && D.lerCache(jogo).ultimo === 2);
  armazem["dezenas-da-sorte:v1:quina"] = "{isso não é json";
  confere("Cache estragado vira null", D.lerCache(jogo) === null);
  const mexido = JSON.parse(JSON.stringify(c)); mexido.todos.cont["01"] = -5;
  armazem["dezenas-da-sorte:v1:quina"] = JSON.stringify(mexido);
  confere("Cache com número negativo vira null", D.lerCache(jogo) === null);
  confere("Cache inválido é apagado", !("dezenas-da-sorte:v1:quina" in armazem));
}

// 10. Resultado da Caixa
{
  const caixa = { numero: 3097, dataApuracao: "10/12/2026", listaDezenas: ["12", "08", "60", "33", "37", "39"], acumulado: true,
    listaRateioPremio: [{ descricaoFaixa: "6 acertos", numeroDeGanhadores: 0, valorPremio: 0 }], dataProximoConcurso: "13/12/2026", valorEstimadoProximoConcurso: 1e7 };
  const u = D.lerUltimoCaixa(caixa, JOGOS.megasena);
  confere("Caixa: dezenas em ordem", u.dezenas.join() === "08,12,33,37,39,60" && u.acumulado && u.concurso === 3097);
  let lancou = false;
  try { D.lerUltimoCaixa({ numero: 1, listaDezenas: ["<b>", "02"] }, JOGOS.megasena); } catch (e) { lancou = true; }
  confere("Caixa: dado estranho é recusado", lancou);
}

// 11. Jogos guardados
{
  confere("Grupo válido", D.grupoValido({ id: "megasena", guardadoEm: "2026-12-11T12:00:00Z", jogos: [["01", "02", "03", "04", "05", "06"]] }));
  confere("Grupo com jogo errado é recusado", !D.grupoValido({ id: "megasena", guardadoEm: "2026-12-11T12:00:00Z", jogos: [["01", "02"]] }));
  confere("Grupo de jogo que não existe é recusado", !D.grupoValido({ id: "bicho", guardadoEm: "2026-12-11T12:00:00Z", jogos: [["01"]] }));
  armazem["dezenas-da-sorte:v1:guardados"] = "não é json";
  confere("Guardados estragados viram lista vazia", Array.isArray(D.lerGuardados()) && D.lerGuardados().length === 0);
}

console.log(`${ok} testes passaram, ${falhou} falharam.`);
process.exit(falhou ? 1 : 0);
