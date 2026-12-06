// Vercel. O token fica exclusivamente no servidor.
const allowed = new Set(['BSA','CL','PL','WC']);
const cache = new Map(), pending = new Map();
const ttl = 120_000;

async function upstream(code, resource, token) {
  const response = await fetch('https://api.football-data.org/v4/competitions/' + code + '/' + resource, {
    redirect:'error',
    headers:{'X-Auth-Token':token},
    signal:AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error('Consulta indisponível');
  return response.json();
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow','GET');
    return res.status(405).json({error:'Método não permitido.'});
  }
  const code = req.query?.competition;
  if (!allowed.has(code)) return res.status(400).json({error:'Competição não suportada.'});
  const token = process.env.FOOTBALL_DATA_TOKEN;
  if (!token) return res.status(503).json({error:'Fonte de dados não configurada.'});
  try {
    let payload = cache.get(code);
    if (!payload || payload.until <= Date.now()) {
      if (!pending.has(code)) {
        pending.set(code, Promise.all([upstream(code,'standings',token),upstream(code,'matches',token)]).then(([standings,matches]) => {
          if (!Array.isArray(standings.standings) || !Array.isArray(matches.matches)) throw new Error('Resposta inválida');
          const data = {
            standings:standings.standings.map(({stage,type,group,table}) => ({stage,type,group,table})),
            matches:matches.matches.map(({homeTeam,awayTeam,stage,group,matchday,utcDate,status,score}) => ({homeTeam,awayTeam,stage,group,matchday,utcDate,status,score})),
          };
          const entry = {until:Date.now()+ttl,data};
          cache.set(code,entry);
          return entry;
        }).finally(() => pending.delete(code)));
      }
      payload = await pending.get(code);
    }
    res.setHeader('Cache-Control','public, max-age=30, s-maxage=120');
    return res.status(200).json(payload.data);
  } catch {
    return res.status(502).json({error:'Dados indisponíveis no momento.'});
  }
};
