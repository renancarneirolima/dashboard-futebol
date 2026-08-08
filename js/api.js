const CONFIG = {
  PROXY_URL: "/api/futebol",
};

const FootballAPI = (() => {
  const rateLimit = {
    remaining: null,
    resetInSeconds: null,
  };

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function updateRateLimit(response) {
    const remaining = response.headers.get("X-Requests-Available-Minute");
    const reset = response.headers.get("X-RequestCounter-Reset");
    if (remaining !== null) rateLimit.remaining = Number(remaining);
    if (reset !== null) rateLimit.resetInSeconds = Number(reset);
  }

  async function waitForRateLimitIfNeeded() {
    if (rateLimit.remaining !== null && rateLimit.remaining <= 1) {
      const waitMs = (rateLimit.resetInSeconds ?? 6) * 1000 + 250;
      console.info(`Rate limit quase no fim, aguardando ${Math.round(waitMs / 1000)}s…`);
      await sleep(waitMs);
    }
  }

  async function fetchFromProxy(path) {
    await waitForRateLimitIfNeeded();

    const response = await fetch(`${CONFIG.PROXY_URL}?path=${encodeURIComponent(path)}`);
    updateRateLimit(response);

    if (response.status === 429) {
      const retryAfter = Number(response.headers.get("Retry-After") ?? 10);
      console.warn(`429 recebido, tentando de novo em ${retryAfter}s…`);
      await sleep(retryAfter * 1000);
      return fetchFromProxy(path);
    }

    if (!response.ok) {
      throw new Error(`Proxy respondeu ${response.status}`);
    }
    return response.json();
  }

  async function fetchMock(competitionCode) {
    const response = await fetch(`data/mock.json`);
    if (!response.ok) {
      throw new Error("Dados de demonstração não encontrados para esta competição");
    }
    return response.json();
  }

  async function getCompetitionData(competitionCode) {
    try {
      const standingsRes = await fetchFromProxy(`/competitions/${competitionCode}/standings`);
      const finishedRes = await fetchFromProxy(`/competitions/${competitionCode}/matches?status=FINISHED&limit=6`);
      const scheduledRes = await fetchFromProxy(`/competitions/${competitionCode}/matches?status=SCHEDULED&limit=6`);

      const table = standingsRes.standings?.[0]?.table ?? [];
      const standings = table.map((row) => ({
        position: row.position,
        team: row.team.name,
        playedGames: row.playedGames,
        points: row.points,
        won: row.won,
        draw: row.draw,
        lost: row.lost,
        goalDifference: row.goalDifference,
      }));

      const mapMatch = (m) => ({
        home: m.homeTeam.name,
        away: m.awayTeam.name,
        homeScore: m.score.fullTime.home,
        awayScore: m.score.fullTime.away,
        date: m.utcDate.slice(0, 10),
      });

      return {
        standings,
        recent: (finishedRes.matches ?? []).map(mapMatch),
        upcoming: (scheduledRes.matches ?? []).map(mapMatch),
        source: "api",
      };
    } catch (err) {
      console.warn("Falha ao buscar do proxy, usando dados de demonstração:", err.message);
    }

    const mock = await fetchMock(competitionCode);
    return { ...mock, source: "demo" };
  }

  return { getCompetitionData };
})();