# Dezenas da Sorte

Meu site para montar jogos da Mega-Sena, Lotofácil, Quina e Lotomania com as dezenas que mais saem.

## O que dá para fazer
- Escolher o jogo e quantos jogos quero (de 1 a 50)
- Contar todos os concursos ou só os últimos 100
- Ver as dezenas que mais saem, da primeira à última
- Gerar os jogos, copiar e ver o custo e a chance real
- Ver o último resultado oficial, com os ganhadores
- Guardar os jogos e conferir com o último sorteio
- Instalar no celular como app

## Como os jogos são montados
Cada dezena entra no jogo com chance proporcional a quantas vezes ela já saiu. As que mais saem aparecem mais, mas cada jogo sai diferente.

Isso não aumenta a chance de ganhar. Cada sorteio é independente, e o site mostra a chance real de cada aposta.

## De onde vêm os resultados
- Histórico: API Loterias CAIXA (projeto guto-alves/loterias-api no GitHub)
- Último resultado: site da Caixa

Este site não tem ligação com a Caixa. É só para uso pessoal.

## Como rodar no PC
Abrir a pasta num servidor simples, por exemplo:

```
python -m http.server 8000
```

e entrar em http://localhost:8000

Os testes rodam com `node teste.js`.

## Licença
MIT.
