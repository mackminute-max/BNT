// Reusable end-to-end check: drives the management screens inside the Godot webview.
// 1. set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333
// 2. Run "Play Blood and Thunder.cmd" --autoplay
// 3. node seam/playthrough.mjs <step>     step: state | race | focus | eval "<js>"
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

const tabs = await fetch('http://127.0.0.1:9333/json/list').then(r => r.json());
const ws = new WebSocket(tabs.find(t => t.type === 'page' && t.url.includes(':43740')).webSocketDebuggerUrl);
await once(ws, 'open');
let sequence = 0;
const pending = new Map();
ws.addEventListener('message', ({ data }) => {
  const m = JSON.parse(data);
  pending.get(m.id)?.(m);
  pending.delete(m.id);
});
const cdp = (method, params = {}) => new Promise(resolve => {
  pending.set(++sequence, resolve);
  ws.send(JSON.stringify({ id: sequence, method, params }));
});
async function run(expression) {
  const { result, error } = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (error || result.exceptionDetails) throw new Error(error?.message ?? result.exceptionDetails.exception?.description);
  return result.result.value;
}

const buttons = `[...document.querySelectorAll('button,[role=button]')].filter(b=>b.offsetParent&&!b.disabled)`;
const label = `(b=>(b.innerText||b.getAttribute('aria-label')||'').trim().replace(/\\n/g,' '))`;
const show = () => run(`${buttons}.map(${label}).map(s=>s.slice(0,30)).join('|')`);
async function click(pattern, wait = 1500) {
  const found = await run(`(()=>{const b=${buttons}.find(b=>/${pattern}/i.test(${label}(b)));b?.click();return !!b})()`);
  if (found) await sleep(wait);
  return found;
}
const closeGuides = async () => { while (await click('^✕$', 600)); };

async function toStable() {
  await click('^Start$', 800);
  const inCareer = () => run(`/Gold/.test(document.body.innerText.slice(0,200))`);
  await closeGuides();
  if (await inCareer()) return;
  if (await click('^Continue$', 5000)) { await closeGuides(); if (await inCareer()) return; }
  await click('^New Career$', 2000);
  for (let i = 0; i < 6; i++) {
    await run(`document.querySelectorAll('input[type=text],input:not([type])').forEach(el=>{if(el.offsetParent&&!el.value){el.value='Seam Tester';el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}})`);
    if (!await click('^(Next|Begin Career)$', 1200)) break;
  }
  await sleep(8000);
  await closeGuides();
}

async function toStartingLine() {
  await toStable();
  await closeGuides();
  await run(`document.querySelector('[data-page="town"]').click()`); await sleep(1500);
  await closeGuides();
  await click('^Racing Grounds$'); await closeGuides();
  await click('Current Series$'); await closeGuides();
  if (!await click('^PREPARE FOR RACE$')) {
    await click('Competitions$'); await closeGuides();
    await click('^ENTER SERIES$'); await click('^CONFIRM ENTRY$', 4000); await closeGuides();
    await click('^PREPARE FOR RACE$');
  }
  await closeGuides();
  // A pending between-race choice comes first.
  if (await click('^CHOOSE$')) { await click('^CONFIRM'); await closeGuides(); await click('^CONTINUE$'); await closeGuides(); await click('^PREPARE FOR RACE$'); await closeGuides(); }
}

const step = process.argv[2] ?? 'state';
if (step === 'state') console.log(await show());
if (step === 'eval') console.log(await run(process.argv[3]));
if (step === 'ready') { await toStartingLine(); console.log(await show()); }
if (step === 'race') {
  await toStartingLine();
  const t = Date.now();
  if (!await click('^TO THE STARTING LINE$', 1000)) throw new Error('No starting line button. On screen: ' + await show());
  let status = '';
  while (Date.now() - t < 240000) {
    status = await run(`document.querySelector('#careerRaceStatus')?.textContent ?? ''`);
    if (/Result saved|not saved:/i.test(status)) break;
    await sleep(3000);
  }
  console.log('after', Math.round((Date.now() - t) / 1000), 's:', status);
}
// What the player sees around the return: is a broadcast popup showing, and is the race screen still open?
if (step === 'screen') console.log(await run(`JSON.stringify({popup:document.querySelector('#wbnt')?.getAttribute('aria-label')??null,
  popupVisible:!!document.querySelector('#wbnt')&&getComputedStyle(document.querySelector('#wbnt')).visibility!=='hidden',
  raceScreenOpen:!!document.querySelector('#careerRaceFrame')})`));
if (step === 'focus') {
  const state = () => run(`document.hasFocus()`);
  await run('window.focus()');
  console.log('page has focus:', await state());
  await run(`window.__bntSeam.tellShell({type:'focus-godot'})`);
  await sleep(800);
  console.log('after handing the controller to Godot, page has focus:', await state());
}
ws.close();
