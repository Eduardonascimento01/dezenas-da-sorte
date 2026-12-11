// dados.js - Buscar os resultados, validar, calcular a frequência e guardar no aparelho

// No node (teste.js), as funções vêm por require. No navegador, já estão carregadas.
if (typeof window === "undefined" && typeof require === "function") Object.assign(globalThis, require("./jogos.js"), require("./gerador.js"));

const URL_HISTORICO = "https://loteriascaixa-api.herokuapp.com/api/";
const URL_CAIXA = "https://servicebus2.caixa.gov.br/portaldeloterias/api/";
const PREFIXO = "dezenas-da-sorte:v1:";
const TEMPO_LIMITE = 30000;

// ---------- Validação ----------

function dezenasValidas(dezenas, jogo, quantidade) {
  if (!Array.isArray(dezenas) || dezenas.length !== quantidade) return false;
  const vistas = new Set();
  for (const dz of dezenas) {
    if (typeof dz !== "string" || !/^\d{2}$/.test(dz)) return false;
    const n = Number(dz);
    if (n < jogo.min || n > jogo.max || vistas.has(dz)) return false;
    vistas.add(dz);
  }
  return true;
}

function dataValida(texto) {
  return typeof texto === "string" && /^\d{2}\/\d{2}\/\d{4}$/.test(texto);
}

// Um concurso do histórico (formato da API do guto-alves)
function concursoValido(c, jogo) {
  return !!c && Number.isInteger(c.concurso) && c.concurso > 0 && dezenasValidas(c.dezenas, jogo, jogo.sorteia);
}

// Contagens guardadas: todas as dezenas do volante, números inteiros e não negativos
function contagemValida(periodo, jogo) {
  if (!periodo || !Number.isInteger(periodo.n) || periodo.n < 0 || typeof periodo.cont !== "object" || periodo.cont === null) return false;
  const chaves = universo(jogo);
  if (Object.keys(periodo.cont).length !== chaves.length) return false;
  return chaves.every((dz) => Number.isInteger(periodo.cont[dz]) && periodo.cont[dz] >= 0);
}

// ---------- Cálculo ----------

function resumoPeriodo(lista, jogo) {
  return {
    n: lista.length,
    primeiro: lista.length ? lista[0].concurso : 0,
    ultimo: lista.length ? lista[lista.length - 1].concurso : 0,
    cont: frequencia(lista, jogo)
  };
}

// A partir do histórico inteiro, monta o que fica guardado (só as contagens, não os 5 MB)
function calcularCache(lista, jogo, agora = new Date()) {
  if (!Array.isArray(lista)) throw new Error("historico-invalido");
  const validos = lista.filter((c) => concursoValido(c, jogo)).sort((a, b) => a.concurso - b.concurso);
  const descartados = lista.length - validos.length;
  if (descartados > 0) console.warn(`Concursos descartados por dados inválidos (${jogo.id}): ${descartados}`);
  if (validos.length === 0) throw new Error("historico-vazio");
  const ult = validos[validos.length - 1];
  return {
    ultimo: ult.concurso,
    atualizadoEm: agora.toISOString(),
    ultimoResultado: { concurso: ult.concurso, data: dataValida(ult.data) ? ult.data : "", dezenas: ult.dezenas.slice() },
    todos: resumoPeriodo(validos, jogo),
    ultimos100: resumoPeriodo(validos.slice(-100), jogo)
  };
}

// ---------- Guardar no aparelho ----------

function cacheValido(c, jogo) {
  return !!c && typeof c === "object" && Number.isInteger(c.ultimo) && c.ultimo > 0 &&
    typeof c.atualizadoEm === "string" &&
    !!c.ultimoResultado && Number.isInteger(c.ultimoResultado.concurso) &&
    typeof c.ultimoResultado.data === "string" &&
    dezenasValidas(c.ultimoResultado.dezenas, jogo, jogo.sorteia) &&
    contagemValida(c.todos, jogo) && contagemValida(c.ultimos100, jogo);
}

function lerCache(jogo) {
  try {
    const texto = localStorage.getItem(PREFIXO + jogo.id);
    if (!texto) return null;
    const c = JSON.parse(texto);
    if (cacheValido(c, jogo)) return c;
    localStorage.removeItem(PREFIXO + jogo.id);
  } catch (e) { /* aparelho sem localStorage ou dado estragado: segue sem cache */ }
  return null;
}

function salvarCache(jogo, cache) {
  try { localStorage.setItem(PREFIXO + jogo.id, JSON.stringify(cache)); } catch (e) { /* sem espaço ou bloqueado */ }
}

// ---------- Internet ----------

async function buscarJSON(url) {
  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TEMPO_LIMITE);
  try {
    const resp = await fetch(url, { signal: controle.signal, referrerPolicy: "no-referrer", cache: "no-store" });
    if (!resp.ok) throw new Error("http-" + resp.status);
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

// Último resultado direto do site da Caixa
function lerUltimoCaixa(d, jogo) {
  if (!d || !Number.isInteger(d.numero) || !dezenasValidas(d.listaDezenas, jogo, jogo.sorteia)) throw new Error("caixa-invalido");
  const faixas = Array.isArray(d.listaRateioPremio) ? d.listaRateioPremio
    .filter((f) => f && typeof f.descricaoFaixa === "string")
    .map((f) => ({
      descricao: f.descricaoFaixa.slice(0, 40),
      ganhadores: Number.isFinite(f.numeroDeGanhadores) ? f.numeroDeGanhadores : 0,
      valor: Number.isFinite(f.valorPremio) ? f.valorPremio : 0
    })) : [];
  return {
    concurso: d.numero,
    data: dataValida(d.dataApuracao) ? d.dataApuracao : "",
    dezenas: d.listaDezenas.slice().sort(),
    acumulado: d.acumulado === true,
    faixas,
    proximaData: dataValida(d.dataProximoConcurso) ? d.dataProximoConcurso : "",
    estimativa: Number.isFinite(d.valorEstimadoProximoConcurso) ? d.valorEstimadoProximoConcurso : 0,
    oficial: true
  };
}

async function ultimoCaixa(jogo) {
  return lerUltimoCaixa(await buscarJSON(URL_CAIXA + jogo.id + "/"), jogo);
}

// Carrega tudo de um jogo. Usa o que está guardado quando já está em dia.
// Devolve { cache, ultimo, avisos } ou lança erro se não houver nada para mostrar.
async function carregarJogo(jogo) {
  const avisos = [];
  let ultimo = null;
  try {
    ultimo = await ultimoCaixa(jogo);
  } catch (e) {
    avisos.push("Não consegui falar com o site da Caixa agora.");
  }

  const guardado = lerCache(jogo);
  if (guardado && ultimo && guardado.ultimo >= ultimo.concurso) return { cache: guardado, ultimo, avisos };

  try {
    const novo = calcularCache(await buscarJSON(URL_HISTORICO + jogo.id), jogo);
    salvarCache(jogo, novo);
    if (ultimo && novo.ultimo < ultimo.concurso) {
      avisos.push(`O histórico vai até o concurso ${novo.ultimo.toLocaleString("pt-BR")}. O último da Caixa é o ${ultimo.concurso.toLocaleString("pt-BR")}.`);
    }
    return { cache: novo, ultimo, avisos };
  } catch (e) {
    if (guardado) {
      avisos.push(`Não consegui baixar os resultados novos. Estou usando os que estavam guardados (até o concurso ${guardado.ultimo.toLocaleString("pt-BR")}).`);
      return { cache: guardado, ultimo, avisos };
    }
    throw e;
  }
}

// ---------- Jogos guardados ----------

const CHAVE_GUARDADOS = PREFIXO + "guardados";
const LIMITE_GUARDADOS = 200;

function grupoValido(g) {
  const jogo = g && JOGOS[g.id];
  return !!jogo && typeof g.guardadoEm === "string" && !isNaN(Date.parse(g.guardadoEm)) &&
    Array.isArray(g.jogos) && g.jogos.length > 0 &&
    g.jogos.every((j) => dezenasValidas(j, jogo, jogo.marca));
}

function lerGuardados() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_GUARDADOS) || "[]");
    return Array.isArray(lista) ? lista.filter(grupoValido) : [];
  } catch (e) {
    return [];
  }
}

function salvarGuardados(lista) {
  try { localStorage.setItem(CHAVE_GUARDADOS, JSON.stringify(lista)); return true; } catch (e) { return false; }
}

function totalGuardados(lista) {
  return lista.reduce((s, g) => s + g.jogos.length, 0);
}

if (typeof module !== "undefined") {
  module.exports = { dezenasValidas, concursoValido, calcularCache, cacheValido, lerCache, salvarCache, lerUltimoCaixa, grupoValido, lerGuardados, totalGuardados, LIMITE_GUARDADOS };
}
