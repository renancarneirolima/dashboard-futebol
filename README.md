# Placar | Dashboard de Futebol

Painel para consultar a classificação, a agenda e os placares de **Brasileirão Série A**, **Champions League**, **Premier League** e **Copa do Mundo**. Feito em HTML, CSS e JavaScript, sem framework.

**[Abrir a demonstração](https://renancarneirolima.github.io/dashboard-futebol/)**

![Painel Placar em modo demonstração, com filtros, classificação, agenda e resultados](assets/preview.jpg)

## O que dá para fazer

- Trocar de competição e filtrar os jogos por time e rodada ou fase. A classificação continua completa e destaca o time selecionado.
- Ver classificação por grupo quando disponível, horários de Brasília e placares com pênaltis separados.
- Compartilhar o link com seus filtros. A última competição escolhida fica salva no navegador.

## De onde vêm os dados?

| Modo | Fonte |
| --- | --- |
| Demonstração pública | Dados **fictícios** e independentes para cada competição. A tabela é calculada a partir dos jogos da simulação. Não há necessidade de conta, chave ou servidor. |
| Implantação com API | [Football-Data.org (v4)](https://docs.football-data.org/general/v4/), por meio de uma função serverless. A cobertura e o atraso dependem da fonte. Se ela estiver indisponível, o painel explica que está mostrando uma simulação. |

## Rodar e testar

```sh
python -m http.server 8000
npm test  # Node.js 22 ou superior
```

Abra `http://localhost:8000/?modo=demo` para testar sem chamar a API. Para servir dados reais, implante o repositório na Vercel e configure `FOOTBALL_DATA_TOKEN` nas variáveis de ambiente do servidor (veja `.env.example`). Não coloque o token no HTML, no JavaScript do navegador ou no Git.

- `js/model.mjs`: filtros, agrupamentos, horários e placares.
- `js/demo.mjs`: simulação determinística das quatro competições.
- `js/api.js` + `api/futebol.js`: consulta, cache no servidor e alternativa quando a fonte falha.
- `test/`: testes da simulação, dos filtros, do contrato de dados e da validação da API.
