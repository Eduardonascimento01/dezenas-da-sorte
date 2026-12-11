// gerador.js - Frequência, sorteio com peso, chances e conferência (funções puras)

// No node (teste.js), as funções de jogos.js vêm por require. No navegador, já estão carregadas.
if (typeof window === "undefined" && typeof require === "function") Object.assign(globalThis, require("./jogos.js"));

// Combinação C(n, k) com BigInt (os números passam do limite do Number)
function combinacao(n, k) {
  if (k < 0 || k > n) return 0n;
  k = Math.min(k, n - k);
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
}

// Chance de acertar exatamente k dezenas, no formato "1 em X".
// N dezenas no volante, m marcadas, d sorteadas (fórmula hipergeométrica).
function chanceUmEm(jogo, k) {
  const N = totalDezenas(jogo), m = jogo.marca, d = jogo.sorteia;
  const casos = combinacao(m, k) * combinacao(N - m, d - k);
  if (casos === 0n) return Infinity;
  return Math.round(Number(combinacao(N, d)) / Number(casos));
}

// Quantas vezes cada dezena saiu numa lista de concursos
function frequencia(concursos, jogo) {
  const cont = {};
  for (const dz of universo(jogo)) cont[dz] = 0;
  for (const c of concursos) for (const dz of c.dezenas) if (dz in cont) cont[dz]++;
  return cont;
}

// Lista da dezena que mais sai para a que menos sai (empate: dezena menor primeiro)
function ranking(cont) {
  return Object.keys(cont)
    .map((dz) => ({ dezena: dz, vezes: cont[dz] }))
    .sort((a, b) => b.vezes - a.vezes || (a.dezena < b.dezena ? -1 : 1));
}

// Número aleatório entre 0 (inclusive) e 1 (exclusive), vindo do crypto
function aleatorioSeguro() {
  const v = new Uint32Array(1);
  globalThis.crypto.getRandomValues(v);
  return v[0] / 4294967296;
}

// Sorteio com peso, sem repetição: cada dezena entra com chance
// proporcional a quantas vezes saiu (peso 0 vira 1).
function sortearJogo(cont, jogo, aleatorio = aleatorioSeguro) {
  const sobra = universo(jogo).map((dz) => ({ dz, peso: Math.max(1, cont[dz] || 0) }));
  const escolhidas = [];
  for (let i = 0; i < jogo.marca; i++) {
    let total = 0;
    for (const s of sobra) total += s.peso;
    let alvo = aleatorio() * total;
    let idx = sobra.length - 1;
    for (let j = 0; j < sobra.length; j++) {
      alvo -= sobra[j].peso;
      if (alvo < 0) { idx = j; break; }
    }
    escolhidas.push(sobra[idx].dz);
    sobra.splice(idx, 1);
  }
  return escolhidas.sort();
}

// Gera qtd jogos diferentes entre si. Desiste depois de 1000 tentativas seguidas sem jogo novo.
function gerarJogos(cont, jogo, qtd, aleatorio = aleatorioSeguro) {
  const jogos = [], vistos = new Set();
  let falhas = 0;
  while (jogos.length < qtd && falhas < 1000) {
    const j = sortearJogo(cont, jogo, aleatorio);
    const chave = j.join(" ");
    if (vistos.has(chave)) { falhas++; continue; }
    vistos.add(chave); jogos.push(j); falhas = 0;
  }
  return { jogos, completo: jogos.length === qtd };
}

// Quantas dezenas do jogo estão no resultado
function conferir(dezenasJogo, dezenasResultado) {
  const r = new Set(dezenasResultado);
  return dezenasJogo.filter((dz) => r.has(dz)).length;
}

function premia(jogo, acertos) {
  return jogo.faixas.includes(acertos);
}

if (typeof module !== "undefined") {
  module.exports = { combinacao, chanceUmEm, frequencia, ranking, aleatorioSeguro, sortearJogo, gerarJogos, conferir, premia };
}
