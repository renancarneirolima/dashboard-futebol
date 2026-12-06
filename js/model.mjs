export const competitions = {
  BSA: 'Brasileirão Série A', CL: 'Champions League', PL: 'Premier League', WC: 'Copa do Mundo',
};

const phases = {
  FIRST_STAGE: 'Primeira fase', GROUP_STAGE: 'Fase de grupos', LEAGUE_STAGE: 'Fase de liga',
  KNOCKOUT_ROUND_PLAYOFFS: 'Playoffs', LAST_32: 'Fase de 32', LAST_16: 'Oitavas de final',
  QUARTER_FINALS: 'Quartas de final', SEMI_FINALS: 'Semifinal', THIRD_PLACE: 'Disputa pelo 3º lugar',
  FINAL: 'Final', REGULAR_SEASON: 'Temporada regular', PLAYOFFS: 'Playoffs',
};
const final = new Set(['FINISHED', 'AWARDED']);
const upcoming = new Set(['SCHEDULED', 'TIMED', 'POSTPONED']);
const ongoing = new Set(['IN_PLAY', 'PAUSED', 'EXTRA_TIME', 'PENALTY_SHOOTOUT', 'SUSPENDED']);

export const teamKey = team => team?.id != null ? String(team.id) : team?.name || '';
export const groupLabel = group => group?.match(/^GROUP_([A-Z0-9]+)$/)?.[1] ? 'Grupo ' + group.slice(6) : group;
export const stageLabel = value => phases[value] || (value ? value.toLowerCase().replaceAll('_',' ').replace(/^./, s => s.toUpperCase()) : '');
const numbered = stage => !stage || ['REGULAR_SEASON','LEAGUE_STAGE','GROUP_STAGE','FIRST_STAGE'].includes(stage);
export const phaseKey = match => [match.stage || 'REGULAR_SEASON', numbered(match.stage) && match.matchday || 0].join(':');
export const phaseLabel = match => {
  const stage = stageLabel(match.stage);
  if (!match.matchday || !numbered(match.stage)) return stage || 'Fase a definir';
  return (stage && match.stage !== 'REGULAR_SEASON' ? stage + ' · ' : '') + 'Rodada ' + match.matchday;
};

export function filtersFor({tables, matches}) {
  const teams = new Map(), rounds = new Map();
  const add = t => { if (teamKey(t)) teams.set(teamKey(t),t.shortName || t.name || 'A definir'); };
  for (const group of tables) for (const row of group.table) add(row.team);
  const byDate = [...matches].sort((a,b) => time(a)-time(b));
  for (const m of byDate) {
    add(m.homeTeam); add(m.awayTeam);
    rounds.set(phaseKey(m), phaseLabel(m));
  }
  return { teams: [...teams].sort((a,b) => a[1].localeCompare(b[1],'pt-BR')), rounds: [...rounds] };
}

const time = m => Date.parse(m.utcDate) || 0;
export function matchesFor(matches, team, round, limit = 6) {
  const selected = matches.filter(m => (!team || [m.homeTeam,m.awayTeam].some(t => teamKey(t) === team)) && (!round || phaseKey(m) === round));
  return {
    recent: selected.filter(m => final.has(m.status)).sort((a,b) => time(b)-time(a)).slice(0, round ? undefined : limit),
    upcoming: selected.filter(m => upcoming.has(m.status) || ongoing.has(m.status)).sort((a,b) => {
      const priority = m => ongoing.has(m.status) ? 0 : m.status === 'POSTPONED' ? 2 : 1;
      return priority(a)-priority(b) || time(a)-time(b);
    }).slice(0, round ? undefined : limit),
  };
}

const day = new Intl.DateTimeFormat('pt-BR',{ day:'2-digit',month:'short',timeZone:'America/Fortaleza' });
const hour = new Intl.DateTimeFormat('pt-BR',{ hour:'2-digit',minute:'2-digit',timeZone:'America/Fortaleza' });
export function matchWhen(m) {
  const d = new Date(m.utcDate || NaN);
  if (m.status === 'POSTPONED') return 'Adiado · nova data a definir';
  if (m.status === 'SUSPENDED') return 'Interrompido';
  if (ongoing.has(m.status)) return 'Em andamento';
  if (!Number.isFinite(+d)) return 'Data a definir';
  if (m.status === 'SCHEDULED') return day.format(d) + ' · horário a confirmar';
  return day.format(d) + ' · ' + hour.format(d);
}

export function matchScore({score, status}) {
  const {home,away} = score?.fullTime || {};
  const penalties = score?.penalties;
  if (!Number.isInteger(home) || !Number.isInteger(away)) return {label:final.has(status) ? '–' : '×', detail:''};
  if (Number.isInteger(penalties?.home) && Number.isInteger(penalties?.away)) {
    return {label:(home-penalties.home) + ' – ' + (away-penalties.away), detail:penalties.home + '–' + penalties.away + ' nos pênaltis'};
  }
  return {label:home + ' – ' + away, detail:''};
}
