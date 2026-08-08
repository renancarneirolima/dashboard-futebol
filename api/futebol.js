/**
 * api/futebol.js
 * ----------------
 * Serverless function (Vercel). Fica entre o front-end e a football-data.org:
 * o token da API mora só aqui, como variável de ambiente no servidor —
 * nunca chega no navegador do usuário, então nunca aparece no código-fonte
 * público do repositório.
 *
 * O front-end chama:  /api/futebol?path=/competitions/BSA/standings
 * Essa function repassa pra: https://api.football-data.org/v4/competitions/BSA/standings
 * com o header X-Auth-Token, e devolve a resposta pro front-end.
 */

// Só deixa passar caminhos que o dashboard realmente usa — evita que
// alguém use essa function como proxy aberto pra qualquer coisa e
// gaste sua cota de requisições da API.
const ALLOWED_PATH = /^\/competitions\/[A-Z]{2,4}\/(standings|matches(\?.*)?)$/;

module.exports = async function handler(req, res) {
  const { path } = req.query;

  if (!path || !ALLOWED_PATH.test(path)) {
    res.status(400).json({ error: "Caminho não permitido." });
    return;
  }

  const token = process.env.FOOTBALL_DATA_TOKEN;
  if (!token) {
    res.status(500).json({ error: "Servidor sem FOOTBALL_DATA_TOKEN configurado." });
    return;
  }

  try {
    const upstream = await fetch(`https://api.football-data.org/v4${path}`, {
      headers: { "X-Auth-Token": token },
    });

    const body = await upstream.json();

    // Repassa os headers de rate limit pro front-end conseguir
    // continuar se auto-throttlando, como já fazíamos antes.
    const remaining = upstream.headers.get("X-Requests-Available-Minute");
    const reset = upstream.headers.get("X-RequestCounter-Reset");
    if (remaining !== null) res.setHeader("X-Requests-Available-Minute", remaining);
    if (reset !== null) res.setHeader("X-RequestCounter-Reset", reset);

    res.status(upstream.status).json(body);
  } catch (err) {
    res.status(502).json({ error: "Falha ao contatar a football-data.org." });
  }
}