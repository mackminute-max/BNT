import {supplyPlan} from '../../career/m6/gear-state.js';
import {esc, kv} from './common.js';

export function supplyPreview(s, races) {
  const plan = supplyPlan(s, races);
  const shortage = plan.short > 0
    ? `<p class="hq-reason">${plan.short} ${plan.short === 1 ? 'race' : 'races'} will run without a supply.</p>`
    : '';
  return `${kv('Race supply', esc(plan.name ?? 'None equipped'))}${plan.answers ? kv('Answers', esc(plan.answers)) : ''}
    ${plan.item ? kv('In store', plan.stock) + kv('Races supplied', `${plan.spend} of ${plan.races}`) + kv('Stock after Series', plan.left) : ''}${shortage}`;
}
