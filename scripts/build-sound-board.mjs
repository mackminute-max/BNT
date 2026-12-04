// Sound board: every arcade sound clip on one page with a play button, its source and licence
// status (dist/arcade-sound-board.html). Made from assets-arcade/sfx (see scripts/make-sfx.py).
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const D='assets-arcade/sfx',man=JSON.parse(await readFile(D+'/sfx-manifest.json','utf8'));
const rows=[];for(const [name,m] of Object.entries(man))rows.push({name,kind:m.kind,dur:m.dur,src:m.src,lic:m.lic,b64:(await readFile(`${D}/${name}.mp3`)).toString('base64')});
const page=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arcade sound board</title><style>
:root{--bg:#f3ead8;--ink:#2a1a12;--panel:#fffaf0;--acc:#8e2a1e;--line:#d8c8a8;--warn:#b06a00}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#1c1410;--ink:#f3e6cc;--panel:#2a1e16;--acc:#e07050;--line:#4a3a2c;--warn:#e0a040}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.4 Verdana,sans-serif}header{padding:12px 16px;border-bottom:1px solid var(--line)}h1{margin:0;font-size:20px}main{padding:8px 16px 40px;max-width:900px}
h2{margin:18px 0 6px;font-size:15px;color:var(--acc);text-transform:uppercase;letter-spacing:.06em}.row{display:flex;align-items:center;gap:10px;background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:6px 10px;margin:4px 0}
button{background:var(--acc);color:#fff;border:0;border-radius:4px;padding:6px 14px;font:inherit;cursor:pointer;min-width:64px}.n{flex:1;min-width:0}.n b{display:block}.n small{display:block;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lic{font-size:12px;opacity:.8}.lic.w{color:var(--warn);opacity:1}label{margin-left:12px}
</style></head><body><header><h1>Arcade sound board</h1><div class="lic">Press Play to hear each clip as the race will use it. Orange licence = still needs confirming before shipping.<label>Volume <input id="vol" type="range" min="0" max="1" step="0.05" value="0.7"></label></div></header><main id="m"></main>
<script>const R=${JSON.stringify(rows)};const G={};for(const r of R){const k=r.name.replace(/_\\d+$/,'');(G[k]=G[k]||[]).push(r);}
const m=document.getElementById('m'),vol=document.getElementById('vol');let cur=null;
for(const k of Object.keys(G)){const h=document.createElement('h2');h.textContent=k;m.appendChild(h);for(const r of G[k]){const d=document.createElement('div');d.className='row';
const w=/confirm/i.test(r.lic);d.innerHTML='<button>Play</button><div class="n"><b>'+r.name+' · '+r.dur.toFixed(2)+' s'+(r.kind==='loop'?' · loop':'')+'</b><small>'+r.src+'</small></div><div class="lic'+(w?' w':'')+'">'+r.lic+'</div>';
d.querySelector('button').onclick=()=>{if(cur)cur.pause();const a=new Audio('data:audio/mpeg;base64,'+r.b64);a.volume=+vol.value;a.loop=r.kind==='loop';a.play();cur=a;};m.appendChild(d);}}
</script></body></html>`;
await mkdir('dist',{recursive:true});await writeFile('dist/arcade-sound-board.html',page);console.log(JSON.stringify({file:'dist/arcade-sound-board.html',bytes:Buffer.byteLength(page)}));
