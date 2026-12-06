import { test } from 'node:test';
import assert from 'node:assert/strict';
import { competitions, filtersFor, matchesFor, matchScore, matchWhen, phaseKey } from '../js/model.mjs';
import { demoData } from '../js/demo.mjs';
import { getCompetitionData } from '../js/api.js';
import handler from '../api/futebol.js';

test('quatro demos independentes, sem partidas repetidas por fase e classificação consistente', () => {
  for (const code of Object.keys(competitions)) {
    const data = demoData(code);
    const { teams, rounds } = filtersFor(data);
    assert.ok(teams.length > 10 && rounds.length > 2);
    assert.equal(data.tables.length,code === 'WC' ? 4 : 1);
    for (const { table } of data.tables) for (const [i,row] of table.entries()) {
      const {matches} = data;
      const played = matches.filter(m => m.status==='FINISHED' && [m.homeTeam.id,m.awayTeam.id].includes(row.team.id));
      assert.equal(row.playedGames,played.length);
      assert.equal(row.position,i+1);
      assert.equal(row.playedGames,row.won+row.draw+row.lost);
      assert.equal(row.points,row.won*3+row.draw);
      const opponents = matches.filter(m => [m.homeTeam.id,m.awayTeam.id].includes(row.team.id)).map(m => m.homeTeam.id === row.team.id ? m.awayTeam.id : m.homeTeam.id);
      assert.equal(new Set(opponents).size,opponents.length);
    }
  }
});

test('filtros são aplicados antes do limite de cartões', () => {
  const {matches} = demoData('BSA');
  const {recent,upcoming} = matchesFor(matches,'','REGULAR_SEASON:1');
  assert.equal(recent.length,10);
  assert.equal(upcoming.length,0);
  assert.equal(matchesFor(matches,'100','REGULAR_SEASON:1').recent.length,1);
  assert.equal(matchesFor(matches,'','REGULAR_SEASON:6').upcoming.length,10);
});

test('mata-mata agrupa a fase; datas usam Brasília e distinguem partidas adiadas', () => {
  assert.equal(phaseKey({stage:'FINAL',matchday:8}),phaseKey({stage:'FINAL',matchday:1}));
  assert.match(matchWhen({status:'TIMED',utcDate:'2026-06-13T01:00:00Z'}),/12.*22:00/);
  assert.match(matchWhen({status:'POSTPONED',utcDate:'2026-06-13T01:00:00Z'}),/nova data/);
});

test('placar a definir, empate sem gols e pênaltis', () => {
  assert.equal(matchScore({status:'TIMED'}).label,'×');
  assert.equal(matchScore({status:'FINISHED',score:{fullTime:{home:0,away:0}}}).label,'0 – 0');
  assert.deepEqual(matchScore({status:'FINISHED',score:{fullTime:{home:5,away:4},penalties:{home:4,away:3}}}),{label:'1 – 1',detail:'4–3 nos pênaltis'});
});

test('modo demonstração não usa rede; falhas da API acionam alternativa correta', async () => {
  let called = false;
  const fetcher = async () => {called=true;throw new Error('rede');};
  assert.equal((await getCompetitionData('PL',{demo:true,fetcher})).source,'demo');
  assert.equal(called,false);
  const result = await getCompetitionData('WC',{fetcher});
  assert.equal(result.fallback,true);
  assert.equal(result.tables.length,4);
});

test('API filtra tabelas não gerais e não troca requisição abortada por demo', async () => {
  const result = await getCompetitionData('CL',{fetcher:async () => Response.json({standings:[
    {type:'TOTAL',group:'GROUP_A',table:[{}]}, {type:'HOME',table:[{}]},
  ],matches:[]})});
  assert.equal(result.source,'api');
  assert.equal(result.tables.length,1);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(getCompetitionData('CL',{signal:controller.signal,fetcher:async (_,options) => options.signal.throwIfAborted()}));
});

test('servidor valida método e competição antes de buscar a fonte', async () => {
  const fake = () => ({headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},json(data){this.data=data;return this;}});
  assert.equal((await handler({method:'POST'},fake())).code,405);
  assert.equal((await handler({method:'GET',query:{competition:['PL']}},fake())).code,400);
  assert.equal((await handler({method:'GET',query:{competition:'INEXISTENTE'}},fake())).code,400);
});
