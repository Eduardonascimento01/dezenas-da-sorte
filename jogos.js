// jogos.js - Regras e preços dos 4 jogos (sem lógica de tela)

const PRECO_CONFERIDO_EM = "2026-12-11";

// min/max: primeira e última dezena do volante
// marca: dezenas marcadas na aposta mínima; sorteia: dezenas sorteadas
// faixas: quantos acertos dão prêmio (a primeira é o prêmio principal)
const JOGOS = {
  megasena: { id: "megasena", nome: "Mega-Sena", min: 1, max: 60, marca: 6, sorteia: 6, preco: 6.0, faixas: [6, 5, 4] },
  lotofacil: { id: "lotofacil", nome: "Lotofácil", min: 1, max: 25, marca: 15, sorteia: 15, preco: 3.5, faixas: [15, 14, 13, 12, 11] },
  quina: { id: "quina", nome: "Quina", min: 1, max: 80, marca: 5, sorteia: 5, preco: 3.0, faixas: [5, 4, 3, 2] },
  lotomania: { id: "lotomania", nome: "Lotomania", min: 0, max: 99, marca: 50, sorteia: 20, preco: 3.0, faixas: [20, 19, 18, 17, 16, 15, 0] }
};

const ORDEM_JOGOS = ["megasena", "lotofacil", "quina", "lotomania"];

// Todas as dezenas do volante, como texto de 2 dígitos ("05", "00")
function universo(jogo) {
  const lista = [];
  for (let n = jogo.min; n <= jogo.max; n++) lista.push(String(n).padStart(2, "0"));
  return lista;
}

function totalDezenas(jogo) {
  return jogo.max - jogo.min + 1;
}

if (typeof module !== "undefined") module.exports = { JOGOS, ORDEM_JOGOS, PRECO_CONFERIDO_EM, universo, totalDezenas };
