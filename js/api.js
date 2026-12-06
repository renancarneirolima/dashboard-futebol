import { competitions } from './model.mjs';
import { demoData } from './demo.mjs';

export async function getCompetitionData(code, {signal, demo = false, fetcher = fetch} = {}) {
  if (!Object.hasOwn(competitions, code)) throw new Error('Competição desconhecida');
  if (demo) return demoData(code);
  try {
    const response = await fetcher('/api/futebol?competition=' + encodeURIComponent(code), {
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(5000)]) : AbortSignal.timeout(5000),
      headers: {Accept:'application/json'},
    });
    if (!response.ok) throw new Error('Dados indisponíveis');
    const {standings,matches} = await response.json();
    if (!Array.isArray(standings) || !Array.isArray(matches) || [...standings,...matches].some(x => !x || typeof x !== 'object')) throw new Error('Resposta inválida');
    return { tables: standings.filter(s => s.type === 'TOTAL' && Array.isArray(s.table) && s.table.length), matches, source:'api' };
  } catch (error) {
    if (signal?.aborted) throw error;
    return {...demoData(code), fallback:true};
  }
}
