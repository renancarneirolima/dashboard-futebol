// Simulação determinística. A classificação é calculada a partir dos mesmos jogos exibidos.
const groups = {
  BSA: [['Palmeiras','Flamengo','Botafogo','Fortaleza','São Paulo','Internacional','Cruzeiro','Grêmio','Bahia','Ceará','Vasco','Corinthians','Fluminense','Santos','Vitória','Juventude','Mirassol','Bragantino','Atlético-MG','Sport']],
  CL: [['Real Madrid','Manchester City','Bayern','Paris Saint-Germain','Barcelona','Inter de Milão','Arsenal','Liverpool','Benfica','Borussia Dortmund','Atlético de Madrid','Juventus']],
  PL: [['Arsenal','Liverpool','Manchester City','Chelsea','Newcastle','Manchester United','Aston Villa','Brighton','Tottenham','Fulham','Everton','Bournemouth','Brentford','Crystal Palace','Nottingham Forest','West Ham','Wolverhampton','Leeds United','Burnley','Sunderland']],
  WC: [['Brasil','Marrocos','Escócia','Haiti'],['Argentina','Argélia','Áustria','Jordânia'],['França','Senegal','Noruega','Iraque'],['Portugal','Colômbia','Uzbequistão','RD Congo']],
};
export function demoData(code) {
  const matches = [], tables = [];
  const stage = code === 'WC' ? 'GROUP_STAGE' : code === 'CL' ? 'LEAGUE_STAGE' : 'REGULAR_SEASON';
  const start = Date.UTC(2026,5,12,18);
  groups[code].forEach((names,g) => {
    const group = code === 'WC' ? 'GROUP_' + 'ABCD'[g] : null;
    const teams = names.map((name,i) => ({id:(g+1)*100+i, name}));
    const standing = teams.map(team => ({team,playedGames:0,won:0,draw:0,lost:0,points:0,goalDifference:0,goalsFor:0}));
    const wheel = teams.map((_,i) => i);
    const finished = code === 'WC' ? 2 : 5;
    const total = code === 'WC' ? 3 : 7;
    for (let r=0;r<total;r++) {
      for (let i=0;i<wheel.length/2;i++) {
        const pair = [wheel[i],wheel[wheel.length-1-i]];
        if ((i + r) % 2) pair.reverse();
        const [h,a] = pair;
        const done = r < finished;
        const hg = done ? (h*3 + a + r*r + g) % 5 : null;
        const ag = done ? (a*2 + h + r + g) % 4 : null;
        if (done) for (const [idx,own,op] of [[h,hg,ag],[a,ag,hg]]) {
          const row = standing[idx];
          row.playedGames++; row.goalsFor += own; row.goalDifference += own-op;
          if (own > op) { row.won++; row.points+=3; }
          else if (own === op) { row.draw++; row.points++; }
          else row.lost++;
        }
        matches.push({homeTeam:teams[h],awayTeam:teams[a],stage,group,matchday:r+1,
          status:done?'FINISHED':'TIMED',utcDate:new Date(start+(r*7*24+(i%3)*24+g+(i%2)*3)*3_600_000).toISOString(),
          score:{fullTime:{home:hg,away:ag}}});
      }
      wheel.splice(1,0,wheel.pop());
    }
    standing.sort((a,b) => b.points-a.points || b.goalDifference-a.goalDifference || b.goalsFor-a.goalsFor || a.team.name.localeCompare(b.team.name,'pt-BR'));
    standing.forEach((row,i) => { row.position=i+1; });
    tables.push({group,stage,table:standing});
  });
  return {tables,matches,source:'demo'};
}
