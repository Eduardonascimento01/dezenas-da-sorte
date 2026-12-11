// app.js - Tela do Dezenas da Sorte
// Regra de segurança: nada vindo de fora vira HTML. Tudo é montado com createElement e textContent.

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const numero = new Intl.NumberFormat("pt-BR");
  const pct = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  const estado = {
    jogo: JOGOS.lotofacil,
    periodo: "todos",
    dados: {},          // por id do jogo: { cache, ultimo, avisos }
    baixando: {},       // por id do jogo: o pedido em andamento (para não baixar duas vezes)
    gerados: []
  };

  // Cria um elemento. Filhos em texto viram nós de texto (nunca HTML).
  function el(tag, props, ...filhos) {
    const e = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (k === "class") e.className = v;
        else if (k === "text") e.textContent = v;
        else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v);
      }
    }
    for (const f of filhos) if (f !== null && f !== undefined) e.append(typeof f === "string" ? document.createTextNode(f) : f);
    return e;
  }

  function limpar(e) { while (e.firstChild) e.removeChild(e.firstChild); }

  function bolas(dezenas, classeExtra, acertos) {
    const caixa = el("div", { class: "bolas" });
    for (const dz of dezenas) {
      const c = "bola" + (classeExtra ? " " + classeExtra : "") + (acertos && acertos.has(dz) ? " acerto" : "");
      caixa.append(el("span", { class: c, text: dz }));
    }
    return caixa;
  }

  // ---------- Status (carregando, avisos, erro) ----------

  function status(texto, tipo, acaoTexto, acao) {
    const s = $("status");
    limpar(s);
    s.className = "status" + (tipo === "erro" ? " erro" : "");
    if (!texto) return;
    s.append(el("span", { text: texto }));
    if (acaoTexto) s.append(el("div", null, el("button", { type: "button", onclick: acao, text: acaoTexto })));
  }

  let timerAviso = null;
  function avisoRapido(texto) {
    status(texto);
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => { if ($("status").textContent === texto) status(""); }, 2500);
  }

  // ---------- Escolher o jogo ----------

  function montarBotoesJogo() {
    const caixa = $("botoes-jogo");
    for (const id of ORDEM_JOGOS) {
      caixa.append(el("button", {
        type: "button", class: "opcao", "data-jogo": id,
        "aria-pressed": String(id === estado.jogo.id),
        onclick: () => escolherJogo(id),
        text: JOGOS[id].nome
      }));
    }
  }

  function marcarPressionado(seletor, atributo, valor) {
    document.querySelectorAll(seletor).forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute(atributo) === valor)));
  }

  async function escolherJogo(id) {
    if (!JOGOS[id]) return;
    estado.jogo = JOGOS[id];
    estado.gerados = [];
    marcarPressionado("[data-jogo]", "data-jogo", id);
    try { localStorage.setItem("dezenas-da-sorte:v1:ultimo-jogo", id); } catch (e) { /* sem problema */ }
    $("sec-jogos").hidden = true;
    await carregar(id);
  }

  async function carregar(id) {
    const jogo = JOGOS[id];
    if (estado.dados[id]) { mostrarDados(); return; }
    $("gerar").disabled = true;
    ["sec-resultado", "sec-montar", "sec-frequencia"].forEach((s) => { $(s).hidden = true; });
    status(`Baixando os resultados da ${jogo.nome}...`);
    try {
      // Se este jogo já está sendo baixado, espera o mesmo pedido em vez de começar outro
      if (!estado.baixando[id]) estado.baixando[id] = carregarJogo(jogo);
      const r = await estado.baixando[id];
      estado.dados[id] = r;
      if (estado.jogo.id !== id) return; // a pessoa já trocou de jogo
      mostrarDados();
    } catch (e) {
      if (estado.jogo.id !== id) return;
      status("Não consegui baixar os resultados. Confira a internet e tente de novo.", "erro", "Tentar de novo", () => carregar(id));
    } finally {
      delete estado.baixando[id];
    }
  }

  function mostrarDados() {
    const r = estado.dados[estado.jogo.id];
    if (!r) return;
    status(r.avisos.join(" "));
    mostrarResultado(r);
    mostrarFrequencia();
    $("sec-montar").hidden = false;
    $("gerar").disabled = false;
  }

  // ---------- Último resultado ----------

  function mostrarResultado(r) {
    const caixa = $("resultado");
    limpar(caixa);
    const u = r.ultimo || r.cache.ultimoResultado;
    const info = el("p", { class: "linha-info" },
      "Concurso ", el("strong", { text: numero.format(u.concurso) }),
      u.data ? ", " + u.data : "");
    if (u.acumulado) info.append(el("span", { class: "selo", text: "Acumulou" }));
    caixa.append(info);
    const b = bolas(u.dezenas, "oficial");
    if (estado.jogo.id === "lotomania") b.classList.add("lotomania");
    caixa.append(b);

    if (u.oficial && u.faixas.length) {
      const corpo = el("tbody");
      for (const f of u.faixas) {
        corpo.append(el("tr", null,
          el("td", { text: f.descricao }),
          el("td", { text: numero.format(f.ganhadores) }),
          el("td", { text: f.valor > 0 ? real.format(f.valor) : "-" })));
      }
      caixa.append(el("table", { class: "faixas" },
        el("thead", null, el("tr", null, el("th", { text: "Faixa" }), el("th", { text: "Ganhadores" }), el("th", { text: "Prêmio" }))),
        corpo));
    }
    if (u.oficial && u.proximaData) {
      caixa.append(el("p", { class: "proximo" }, "Próximo sorteio: ", el("strong", { text: u.proximaData }),
        u.estimativa > 0 ? ". Estimativa: " + real.format(u.estimativa) + "." : "."));
    }
    if (!u.oficial) caixa.append(el("p", { class: "dica", text: "Resultado do histórico. O site da Caixa não respondeu agora." }));
    $("sec-resultado").hidden = false;
  }

  // ---------- Frequência ----------

  function periodoAtual() {
    const r = estado.dados[estado.jogo.id];
    return r ? r.cache[estado.periodo] : null;
  }

  function mostrarFrequencia() {
    const p = periodoAtual();
    if (!p) return;
    const lista = $("frequencia");
    limpar(lista);
    const rank = ranking(p.cont);
    const maior = rank.length ? Math.max(1, rank[0].vezes) : 1;
    rank.forEach((item, i) => {
      const barra = el("span");
      barra.style.width = (item.vezes / maior * 100).toFixed(1) + "%";
      lista.append(el("li", { class: "item-freq" },
        el("span", { class: "bola", text: item.dezena }),
        el("span", { class: "pct" }, pct.format(p.n ? item.vezes / p.n * 100 : 0) + "%", el("span", { class: "pos", text: (i + 1) + "º" })),
        el("span", { class: "vezes", text: numero.format(item.vezes) + (item.vezes === 1 ? " vez" : " vezes") }),
        el("span", { class: "barra", "aria-hidden": "true" }, barra)));
    });
    $("base-frequencia").textContent = p.n
      ? `Baseado em ${numero.format(p.n)} concursos (do ${numero.format(p.primeiro)} ao ${numero.format(p.ultimo)}). A porcentagem é a parte dos concursos em que a dezena saiu.`
      : "Sem concursos para contar.";
    $("sec-frequencia").hidden = false;
  }

  function escolherPeriodo(periodo) {
    estado.periodo = periodo;
    marcarPressionado("[data-periodo]", "data-periodo", periodo);
    mostrarFrequencia();
  }

  // ---------- Quantidade ----------

  function lerQtd() {
    const n = Math.round(Number($("qtd").value));
    return Number.isFinite(n) ? Math.min(50, Math.max(1, n)) : 6;
  }

  function mudarQtd(delta) {
    $("qtd").value = String(Math.min(50, Math.max(1, lerQtd() + delta)));
  }

  // ---------- Gerar ----------

  function gerar() {
    const p = periodoAtual();
    if (!p) return;
    $("qtd").value = String(lerQtd());
    const qtd = lerQtd();
    const r = gerarJogos(p.cont, estado.jogo, qtd);
    estado.gerados = r.jogos;
    mostrarGerados();
    if (!r.completo) avisoRapido(`Consegui montar só ${r.jogos.length} jogos diferentes.`);
    $("sec-jogos").hidden = false;
    $("sec-jogos").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  function textoJogo(dezenas, i) {
    return `Jogo ${i + 1}: ${dezenas.join(" ")}`;
  }

  function mostrarGerados() {
    const jogo = estado.jogo;
    const lista = $("lista-jogos");
    limpar(lista);
    estado.gerados.forEach((dezenas, i) => {
      const b = bolas(dezenas);
      if (jogo.id === "lotomania") b.classList.add("lotomania");
      const item = el("li", { class: "item-jogo entrando" },
        el("div", { class: "topo" },
          el("span", { class: "nome", text: `Jogo ${i + 1}` }),
          el("button", { type: "button", class: "pequeno", "aria-label": `Copiar o jogo ${i + 1}`, onclick: () => copiar(dezenas.join(" "), "Jogo copiado."), text: "Copiar" })),
        b);
      item.style.animationDelay = Math.min(i, 10) * 30 + "ms";
      lista.append(item);
    });

    const n = estado.gerados.length;
    const principal = jogo.faixas[0];
    const umEm = chanceUmEm(jogo, principal);
    const resumo = $("resumo");
    limpar(resumo);
    resumo.append(
      el("p", null, "Custo: ", el("strong", { text: `${n} ${n === 1 ? "jogo" : "jogos"} × ${real.format(jogo.preco)} = ${real.format(n * jogo.preco)}` })),
      el("p", { text: `Chance de ${principal} acertos em cada jogo: 1 em ${numero.format(umEm)}.` }));
    if (n > 1) resumo.append(el("p", { text: `Com ${n} jogos: cerca de 1 em ${numero.format(Math.round(umEm / n))}.` }));
  }

  async function copiar(texto, mensagem) {
    let deu = false;
    try { await navigator.clipboard.writeText(texto); deu = true; } catch (e) {
      const area = el("textarea", { readonly: "", "aria-hidden": "true" });
      area.value = texto;
      area.style.position = "fixed"; area.style.opacity = "0";
      document.body.append(area);
      area.select();
      try { deu = document.execCommand("copy"); } catch (e2) { deu = false; }
      area.remove();
    }
    avisoRapido(deu ? mensagem : "Não consegui copiar. Segure o dedo sobre os números para copiar.");
  }

  function copiarTodos() {
    if (!estado.gerados.length) return;
    const texto = estado.jogo.nome + "\n" + estado.gerados.map(textoJogo).join("\n");
    copiar(texto, "Jogos copiados.");
  }

  // ---------- Guardados ----------

  function guardar() {
    if (!estado.gerados.length) return;
    const lista = lerGuardados();
    if (totalGuardados(lista) + estado.gerados.length > LIMITE_GUARDADOS) {
      avisoRapido(`O limite é de ${LIMITE_GUARDADOS} jogos guardados. Apague alguns antes.`);
      return;
    }
    lista.unshift({ id: estado.jogo.id, guardadoEm: new Date().toISOString(), jogos: estado.gerados.map((j) => j.slice()) });
    if (salvarGuardados(lista)) { avisoRapido("Jogos guardados."); mostrarGuardados(); }
    else avisoRapido("Não consegui guardar neste aparelho.");
  }

  const conferencias = {}; // guardadoEm -> resultado usado para conferir

  function mostrarGuardados() {
    const caixa = $("guardados");
    limpar(caixa);
    const lista = lerGuardados();
    if (!lista.length) {
      caixa.append(el("p", { class: "dica", text: "Você ainda não guardou nenhum jogo." }));
      return;
    }
    const data = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
    for (const g of lista) {
      const jogo = JOGOS[g.id];
      const res = conferencias[g.guardadoEm];
      const acertosSet = res ? new Set(res.dezenas) : null;
      const itens = el("ol", { class: "lista-jogos" });
      g.jogos.forEach((dezenas, i) => {
        const b = bolas(dezenas, null, acertosSet);
        if (g.id === "lotomania") b.classList.add("lotomania");
        let etiqueta = null;
        if (res) {
          const a = conferir(dezenas, res.dezenas);
          const ganha = premia(jogo, a);
          etiqueta = el("span", { class: "acertos" + (ganha ? " premio" : ""), text: `${a} ${a === 1 ? "acerto" : "acertos"}${ganha ? ", premiado" : ""}` });
        }
        itens.append(el("li", { class: "item-jogo" }, el("div", { class: "topo" }, el("span", { class: "nome", text: `Jogo ${i + 1}` }), etiqueta), b));
      });
      const grupo = el("div", { class: "grupo" },
        el("h3", { text: `${jogo.nome}, ${g.jogos.length} ${g.jogos.length === 1 ? "jogo" : "jogos"}` }),
        el("p", { class: "quando", text: "Guardado em " + data.format(new Date(g.guardadoEm)) }),
        el("div", { class: "acoes" },
          el("button", { type: "button", class: "pequeno", onclick: () => conferirGrupo(g), text: "Conferir com o último resultado" }),
          el("button", { type: "button", class: "pequeno", onclick: () => apagarGrupo(g), text: "Apagar" })),
        res ? el("p", { class: "conferido", text: `Conferido com o concurso ${numero.format(res.concurso)}${res.data ? ", de " + res.data : ""}.` }) : null,
        itens);
      caixa.append(grupo);
    }
  }

  async function conferirGrupo(g) {
    const jogo = JOGOS[g.id];
    let res = null;
    const r = estado.dados[g.id];
    if (r) res = r.ultimo || r.cache.ultimoResultado;
    else {
      avisoRapido("Buscando o último resultado...");
      try { res = await ultimoCaixa(jogo); } catch (e) {
        const c = lerCache(jogo);
        if (c) res = c.ultimoResultado;
      }
    }
    if (!res) { status("Não consegui buscar o último resultado. Tente de novo.", "erro"); return; }
    conferencias[g.guardadoEm] = res;
    mostrarGuardados();
    avisoRapido("Jogos conferidos.");
  }

  function apagarGrupo(g) {
    if (!confirm(`Apagar estes ${g.jogos.length} ${g.jogos.length === 1 ? "jogo" : "jogos"} da ${JOGOS[g.id].nome}?`)) return;
    const lista = lerGuardados().filter((x) => !(x.guardadoEm === g.guardadoEm && x.id === g.id));
    salvarGuardados(lista);
    delete conferencias[g.guardadoEm];
    mostrarGuardados();
    avisoRapido("Jogos apagados.");
  }

  // ---------- Início ----------

  function iniciar() {
    const det = $("det-frequencia");
    det.addEventListener("toggle", () => {
      det.querySelector("summary").textContent = det.open ? "Esconder as dezenas que mais saem" : "Mostrar as dezenas que mais saem";
    });
    const [a, m, d] = PRECO_CONFERIDO_EM.split("-");
    $("precos").textContent = `Preços conferidos em ${d}/${m}/${a}. Confira no site da Caixa.`;
    montarBotoesJogo();
    document.querySelectorAll("[data-periodo]").forEach((b) => b.addEventListener("click", () => escolherPeriodo(b.getAttribute("data-periodo"))));
    $("menos").addEventListener("click", () => mudarQtd(-1));
    $("mais").addEventListener("click", () => mudarQtd(1));
    $("qtd").addEventListener("change", () => { $("qtd").value = String(lerQtd()); });
    $("gerar").addEventListener("click", gerar);
    $("gerar-outros").addEventListener("click", gerar);
    $("copiar-todos").addEventListener("click", copiarTodos);
    $("guardar").addEventListener("click", guardar);
    mostrarGuardados();

    let inicial = "lotofacil";
    try { const s = localStorage.getItem("dezenas-da-sorte:v1:ultimo-jogo"); if (s && JOGOS[s]) inicial = s; } catch (e) { /* sem problema */ }
    escolherJogo(inicial);

    if ("serviceWorker" in navigator && location.protocol === "https:") {
      navigator.serviceWorker.register("sw.js").catch(() => { /* sem app offline, o site funciona igual */ });
    }
  }

  iniciar();
})();
