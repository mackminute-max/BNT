// Maps the 1.2 race events (incidents, hazards, set pieces, opportunities, grudge rivals and
// pre-race circumstances) to radio line keys in src/reporting/radio-incident-lines.js.
// Pure: returns {key, tokens, priority, near} or null; race-core decides who is near the camera.
export function radioCall(type, d = {}) {
  const r = d.r ?? null;
  switch (type) {
    case 'incident.warn': return d.kind ? {key: `incident_${d.kind}_warn`, who: r, priority: 3} : null;
    case 'incident.start': return d.kind ? {key: `incident_${d.kind}_hit`, who: r, priority: 3} : null;
    case 'incident.wheelOff': return {key: 'incident_wheelOff', who: r, priority: 3};
    case 'incident.crashAhead': return {key: 'incident_crashAhead', who: r, priority: 2};
    case 'hazard.warn': return d.hazard?.kind ? {key: `hazard_${d.hazard.kind}`, who: r, priority: 2} : null;
    case 'setpiece.warn': return {key: `setpiece_${setpieceName(d.setpiece)}_warn`, who: null, priority: 3, global: true};
    case 'setpiece.fall': return {key: `setpiece_${setpieceName(d.setpiece)}_fall`, who: null, priority: 3, global: true};
    case 'setpiece.hit': return {key: `setpiece_${setpieceName(d.setpiece)}_hit`, who: r, priority: 3};
    case 'opportunity': return d.kind ? {key: `opportunity_${d.kind}`, who: r, priority: 2} : null;
    case 'rival.profile': return d.profile ? {key: `grudge_${d.profile}`, who: null, priority: 2, rival: r, global: true} : null;
    default: return null;
  }
}
const setpieceName = (sp) => (sp?.kind ?? 'caveCollapse').replace(/Collapse$/, '').replace(/^cave$/, 'collapse') || 'collapse';
export const circumstanceKey = (id) => `circumstance_${id}`;
