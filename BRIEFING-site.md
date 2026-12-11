# Briefing: site "Dezenas da Sorte" (v1)

Pedido do Eduardo (2026-12-11): uma página que pega os resultados das loterias da Caixa, calcula quais dezenas mais saem e gera jogos com essas dezenas. Ele escolhe o jogo e quantos jogos quer (ex.: "6 jogos da Lotofácil").

Programa em HTML, CSS e JavaScript puro, sem framework e sem build. Vai para o GitHub Pages. Use o projeto `..\simulado-etec-if\` como modelo de estrutura, paleta e cuidados (leia o `index.html`, o `estilo.css` e o `sw.js` dele antes de começar).

## Arquivos
```
index.html
estilo.css
jogos.js        # tabela dos 4 jogos (regras e preços), sem lógica de tela
dados.js        # buscar e guardar os resultados, calcular frequência
gerador.js      # sorteio com peso, chances (hipergeométrica), conferir
app.js          # tela
manifest.webmanifest
sw.js
README.md       # NÃO escrever: o Claude escreve
LICENSE         # MIT, "Copyright (c) 2026 Eduardo Nascimento"
teste.js        # testes com node (sem biblioteca): node teste.js
```
Os ícones (icone-32/64/180/192/512 e maskable-512) o Claude faz. Só referencie esses nomes, como no simulado.

## Os 4 jogos (jogos.js)
| id da API | Nome na tela | Dezenas | Marca (aposta mínima) | Sorteia | Preço | Faixas de prêmio |
|---|---|---|---|---|---|---|
| `megasena` | Mega-Sena | 01 a 60 | 6 | 6 | R$ 6,00 | 6, 5, 4 acertos |
| `lotofacil` | Lotofácil | 01 a 25 | 15 | 15 | R$ 3,50 | 15, 14, 13, 12, 11 |
| `quina` | Quina | 01 a 80 | 5 | 5 | R$ 3,00 | 5, 4, 3, 2 |
| `lotomania` | Lotomania | **00 a 99** | 50 | 20 | R$ 3,00 | 20, 19, 18, 17, 16, 15 e 0 acertos |

- Guardar junto: `precoConferidoEm: "2026-12-11"`. A tela mostra "Preços conferidos em 11/12/2026. Confira no site da Caixa."
- Dezenas sempre como texto de 2 dígitos ("05", "00"), igual à API.

## Fontes de dados (dados.js)
1. **Histórico completo** (um pedido só): `https://loteriascaixa-api.herokuapp.com/api/<id>`. Devolve uma lista de objetos; usar só `concurso` (número), `data` (texto "dd/mm/aaaa") e `dezenas` (lista de textos). Tamanho: 2,7 MB (Mega) a 6,5 MB (Quina), até ~3 s.
2. **Último resultado oficial**: `https://servicebus2.caixa.gov.br/portaldeloterias/api/<id>/`. Campos: `numero`, `dataApuracao`, `listaDezenas`, `acumulado`, `listaRateioPremio` (`descricaoFaixa`, `numeroDeGanhadores`, `valorPremio`), `dataProximoConcurso`, `valorEstimadoProximoConcurso`.
- As duas mandam `Access-Control-Allow-Origin: *` (testado em 2026-12-11).
- **Cache:** NÃO guardar o histórico inteiro no localStorage (passa de 5 MB). Guardar por jogo só: último concurso, data, e as contagens já calculadas para "todos" e "últimos 100" (`{ultimo, atualizadoEm, todos:{n, cont:{"01":123,...}}, ultimos100:{n, cont:{...}}}`). Chave: `dezenas-da-sorte:v1:<id>`. Todo acesso ao localStorage dentro de try/catch.
- **Quando atualizar:** ao escolher um jogo, buscar primeiro o último resultado da Caixa. Se o número for igual ao do cache, usar o cache (sem baixar 5 MB). Se for maior ou não houver cache, baixar o histórico e recalcular.
- Se o histórico do guto-alves vier com o último concurso menor que o da Caixa (atrasado), usar mesmo assim e mostrar: "Histórico até o concurso X. O último da Caixa é o Y."
- Se a Caixa falhar: usar o cache ou só o guto-alves, com aviso curto. Se tudo falhar e não houver cache: mensagem clara e botão "Tentar de novo". Nunca tela branca nem erro técnico na tela.
- Validar o que chega: `dezenas` deve ser lista com a quantidade certa de textos de 2 dígitos dentro da faixa do jogo; descartar concurso inválido (e contar quantos foram descartados no console).
- Tempo limite de 30 s por pedido (AbortController). Mostrar "Baixando os resultados..." enquanto espera.

## Cálculos (gerador.js), funções puras e testáveis
- **Frequência:** quantas vezes cada dezena saiu no período (`todos` ou `ultimos100`) e a porcentagem de concursos em que saiu.
- **Sorteio com peso (escolha do Eduardo):** cada dezena tem peso = quantas vezes saiu no período. Para montar um jogo, sortear SEM repetição: a cada passo, escolher uma dezena com chance proporcional ao peso entre as que sobraram. Usar `crypto.getRandomValues` (não `Math.random`). Peso 0 vira peso 1 (nenhuma dezena fica impossível).
- Jogos de uma mesma geração não podem ser iguais (se sair igual, sortear de novo; desistir depois de 1000 tentativas e avisar).
- Dezenas de cada jogo em ordem crescente. Na Lotomania, "00" vem primeiro.
- **Chance:** fórmula hipergeométrica. Com N dezenas no volante, m marcadas e d sorteadas, P(k acertos) = C(m,k)·C(N−m,d−k)/C(N,d). Usar BigInt para as combinações. Mostrar como "1 em X" (X arredondado, com ponto de milhar). Conferência: Mega 6 acertos = 1 em 50.063.860; Lotofácil 15 = 1 em 3.268.760; Quina 5 = 1 em 24.040.016; Lotomania 20 = 1 em 11.372.636.
- **Conferir:** quantas dezenas de um jogo estão no resultado. Dizer se premia, olhando as faixas do jogo (na Lotomania, 0 acertos também premia).

## Tela (app.js + index.html)
Uma coluna, de cima para baixo:
1. **Escolher o jogo:** 4 botões grandes (Mega-Sena, Lotofácil, Quina, Lotomania), um marcado.
2. **Último resultado:** concurso, data, as dezenas em bolinhas, "Acumulou" se for o caso e "Próximo: dd/mm, estimativa R$ X". Lista de faixas com ganhadores e prêmio (tabela simples).
3. **Montar os jogos:**
   - "Contar": `Todos os concursos` ou `Últimos 100` (dois botões).
   - "Quantos jogos": campo numérico de 1 a 50, com botões − e +. Valor inicial 6.
   - Botão principal "Gerar jogos".
4. **Seus jogos:** cada jogo numa linha (Jogo 1, Jogo 2...) com as dezenas em bolinhas, e botão "Copiar". Botão "Copiar todos" (texto simples, um jogo por linha, "Jogo 1: 01 02 03 ..."). Botão "Gerar outros". Abaixo:
   - "Custo: 6 jogos × R$ 3,50 = R$ 21,00".
   - "Chance de 15 acertos em cada jogo: 1 em 3.268.760." e, com N jogos, "Com 6 jogos: cerca de 1 em 544.793" (X dividido por N, arredondado).
   - Uma frase fixa, sóbria: "As dezenas que mais saíram não têm mais chance no próximo sorteio. Cada sorteio é independente. Jogue só o que você pode perder."
   - Botão "Guardar estes jogos".
5. **Dezenas que mais saem:** lista ordenada da que mais sai para a que menos sai: posição, dezena, vezes, porcentagem e uma barra horizontal (largura proporcional). Em ~390 px: 2 colunas de itens; no PC: 4 ou 5 colunas. Sem biblioteca de gráfico. Linha de rodapé: "Baseado em N concursos (do 1 ao X)."
6. **Meus jogos guardados:** por jogo (Mega, Lotofácil...). Cada grupo com data em que guardou, os jogos, botão "Conferir com o último resultado" (mostra os acertos de cada jogo ao lado, destacando os que premiam) e "Apagar" (pede confirmação). Guardar no localStorage (`dezenas-da-sorte:v1:guardados`), no máximo 200 jogos no total.
7. Rodapé: "Resultados: API Loterias CAIXA (guto-alves) e site da Caixa. Uso pessoal. Este site não tem ligação com a Caixa." + preços conferidos.

## Checklist obrigatório (o Claude vai revisar cada item)
**Visual e polimento**
- Paleta azul igual à do simulado (mesmas variáveis `--fundo`, `--papel`, `--principal` #2563eb etc.), tema escuro por `prefers-color-scheme`.
- Bolinhas das dezenas: círculo azul claro com borda azul e número em negrito; no resultado oficial, azul cheio com número branco. Mesmo tamanho em todo lugar, `font-variant-numeric: tabular-nums`.
- Botão que afunda ao tocar (`transform: scale(0.97)` em `:active`, 100–160 ms, `--ease-out`). Animação só na entrada dos jogos gerados (opacidade + 8 px, 200 ms) e nada mais. Respeitar `prefers-reduced-motion`.
- Hover só com `@media (hover: hover) and (pointer: fine)`. `100dvh`, letra de campo 16 px, `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, área de toque mínima 44 px, `theme-color` claro e escuro, safe-area.
- **Responsivo:** 320, 360, 390 px e PC (largura máxima do conteúdo ~760 px, centralizado). Nada cortado, sem rolagem para os lados. Na Lotomania (50 dezenas por jogo) as bolinhas quebram linha sem estourar.
- Foco visível (`:focus-visible`), contraste bom, botões com texto (sem ícone sozinho), `aria-live="polite"` nas mensagens de carregando/erro/copiado.
- Sem "cara de IA": nada de degradê roxo, emoji, ponto de exclamação ou palavras como "incrível", "turbine", "mágico". Nunca usar o travessão "—".

**Texto da tela** (no jeito do Eduardo): frases curtas e simples, uma ideia por frase, tom sóbrio. Ex.: "Escolha o jogo.", "Baixando os resultados...", "Jogos copiados.", "Não consegui baixar os resultados. Confira a internet e tente de novo."

**Segurança**
- Nada vindo da API vira HTML: montar tudo com `createElement` e `textContent`. Proibido `innerHTML` com dado de fora (pode usar `innerHTML = ""` só para limpar).
- CSP no `<meta>` igual à do simulado, mas com `connect-src 'self' https://loteriascaixa-api.herokuapp.com https://servicebus2.caixa.gov.br`. `referrer` no-referrer.
- Sem chave de API, sem segredo, sem biblioteca externa, sem fonte externa.
- O que vem do localStorage também é validado antes de usar (pode estar velho ou estragado: se estragado, descartar sem quebrar).

**PWA:** `manifest.webmanifest` (nome "Dezenas da Sorte", nome curto "Dezenas", `display: standalone`, cores da paleta, ícones acima). `sw.js` guarda só os arquivos do site (cache com versão, ex.: `dezenas-v1`) e **nunca** guarda as respostas das APIs.

**Testes (`node teste.js`, sem biblioteca)**: as 4 chances acima; P(0 acertos) da Lotomania = 1 em 11.372.636; o sorteio com peso nunca repete dezena, sempre dá a quantidade certa e fica dentro da faixa (rodar 2000 vezes por jogo); jogos de uma geração não se repetem; conferir acerta com um resultado conhecido; frequência certa com um histórico pequeno de exemplo; validação descarta concurso com dezena fora da faixa; cache estragado não quebra. Para o node, os arquivos de lógica exportam com `if (typeof module !== "undefined") module.exports = {...}`.

## Não fazer
- Não mandar nada para o GitHub, não criar repositório.
- Não escrever o README nem fazer os ícones.
- Não usar biblioteca, framework, CDN ou fonte da internet.

Quando terminar, rode `node teste.js` e mande o resultado.
