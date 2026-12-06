import { getCompetitionData } from './api.js';
import { competitions, filtersFor, groupLabel, matchScore, matchesFor, matchWhen, phaseLabel, stageLabel, teamKey } from './model.mjs';

const find = id => document.getElementById(id);
const competition = find('competition'), team = find('team'), round = find('round');
const source = find('source'), retry = find('retry'), content = find('content');
const params = new URLSearchParams(location.search);
const isDemo = params.get('modo') === 'demo' || location.hostname.endsWith('.github.io');
const cols = [['#','Posição'],['Clube'],['PTS','Pontos'],['J','Jogos'],['V','Vitórias'],['E','Empates'],['D','Derrotas'],['SG','Saldo de gols']];
let data, controller;
let initialized = false;

const node = (tag, value, className) => {
  const el = document.createElement(tag);
  if (value != null) el.textContent = value;
  if (className) el.className = className;
  return el;
};

function tableFor(group) {
  const caption = groupLabel(group.group) || stageLabel(group.stage);
  const root = node('div',null,'table-scroll');
  const table = node('table');
  table.setAttribute('aria-label',caption || 'Classificação geral');
  if (caption && group.stage !== 'REGULAR_SEASON') table.append(node('caption',caption));
  const header = table.createTHead().insertRow();
  cols.forEach(([name,full],i) => {
    const th = node('th',null,i === 1 ? 'team-name' : '');
    th.scope = 'col';
    if (full) { const abbr = node('abbr',name); abbr.title=full; th.append(abbr); th.setAttribute('aria-label',full); }
    else th.textContent = name;
    header.append(th);
  });
  const body = table.createTBody();
  for (const row of group.table) {
    const tr = body.insertRow();
    if (team.value && team.value === teamKey(row.team)) tr.dataset.selected = '';
    const values = [row.position,row.team?.name ?? 'A definir',row.points,row.playedGames,row.won,row.draw,row.lost,row.goalDifference];
    values.forEach((value,i) => {
      const cell = node(i===1?'th':'td', value == null ? '–' : (i === 7 && value > 0 ? '+' : '') + value,
        i===1?'team-name':i===2?'points':'');
      if (i===1) cell.scope='row';
      tr.append(cell);
    });
  }
  root.append(table);
  return root;
}

function empty(message) { return node('p',message,'empty'); }
function matchCard(m) {
  const article = node('article',null,'match');
  const meta = node('div',null,'match-meta');
  const phase = [phaseLabel(m),groupLabel(m.group)].filter(Boolean).join(' · ');
  meta.append(node('span',phase),node('span',matchWhen(m)));
  const body = node('div',null,'match-body');
  const {label,detail} = matchScore(m);
  body.append(node('span',m.homeTeam?.shortName || m.homeTeam?.name || 'A definir'),
    node('span',label,'score'),node('span',m.awayTeam?.shortName || m.awayTeam?.name || 'A definir'));
  article.append(meta,body);
  if (detail) article.append(node('p',detail,'score-detail'));
  return article;
}

function render() {
  const tables = find('tables');
  tables.replaceChildren(...(data.tables.length ? data.tables.map(tableFor) : [empty('Não há classificação disponível para esta competição.')]));
  for (const scroller of tables.children) {
    if (scroller.scrollWidth > scroller.clientWidth) {
      scroller.tabIndex=0;
      scroller.setAttribute('role','region');
      scroller.setAttribute('aria-label','Tabela com rolagem horizontal');
    }
  }
  const {recent,upcoming} = matchesFor(data.matches,team.value,round.value);
  find('upcoming').replaceChildren(...(upcoming.length ? upcoming.map(matchCard) : [empty('Nenhum jogo agendado para esta seleção.')]));
  find('recent').replaceChildren(...(recent.length ? recent.map(matchCard) : [empty('Nenhum resultado para esta seleção.')]));
}

function setOptions(select, options, placeholder, selected) {
  select.replaceChildren(new Option(placeholder,''),...options.map(([value,label]) => new Option(label,value)));
  select.disabled = !options.length;
  if (options.some(([value]) => value === selected)) select.value = selected;
}

function syncURL() {
  const url = new URL(location.href);
  for (const [key,value] of [['competicao',competition.value],['time',team.value],['rodada',round.value]]) {
    if (value) url.searchParams.set(key,value);
    else url.searchParams.delete(key);
  }
  history.replaceState(null,'',url);
}

try {
  const stored = localStorage.getItem('placar:competition');
  const initial = params.get('competicao') || (params.has('time') || params.has('rodada') ? 'BSA' : stored);
  if (Object.hasOwn(competitions,initial)) competition.value = initial;
} catch {
  if (Object.hasOwn(competitions,params.get('competicao'))) competition.value = params.get('competicao');
}

async function load({keepFilters=false}={}) {
  controller?.abort();
  const request = controller = new AbortController();
  const code = competition.value;
  const choice = keepFilters ? [team.value,round.value] : initialized ? ['',''] : [params.get('time'),params.get('rodada')];
  data = undefined;
  retry.hidden=true;
  source.textContent='Carregando competição…';
  delete source.dataset.kind;
  content.setAttribute('aria-busy','true');
  for (const id of ['tables','upcoming','recent']) find(id).replaceChildren();
  setOptions(team,[],'Todos os times','');
  setOptions(round,[],'Todas','');
  try {
    const result = await getCompetitionData(code,{signal:request.signal,demo:isDemo});
    if (request.signal.aborted) return;
    data = result;
    const {teams,rounds} = filtersFor(data);
    setOptions(team,teams,'Todos os times',choice[0]);
    setOptions(round,rounds,'Todas',choice[1]);
    source.dataset.kind=data.source;
    source.textContent = data.source === 'api' ? 'Fonte: Football-Data.org · Horários de Brasília · Os dados podem ter atraso' :
      data.fallback ? 'Fonte indisponível no momento · Demonstração com dados fictícios' :
      'Modo demonstração · Dados fictícios, não representam partidas reais · Horários de Brasília';
    retry.hidden=!data.fallback;
    render();
    initialized=true;
    syncURL();
  } catch {
    if (request.signal.aborted) return;
    content.querySelectorAll('.match-list,#tables').forEach(section => section.replaceChildren(empty('Dados indisponíveis.')));
    source.textContent='Não foi possível carregar a competição.';
    retry.hidden=false;
  } finally {
    if (!request.signal.aborted) content.setAttribute('aria-busy','false');
  }
}

competition.addEventListener('change',() => {
  try { localStorage.setItem('placar:competition',competition.value); } catch {}
  initialized=true;
  load();
});
for (const field of [team,round]) field.addEventListener('change',() => { if (data) { render(); syncURL(); } });
retry.addEventListener('click',() => load({keepFilters:true}));
load();
