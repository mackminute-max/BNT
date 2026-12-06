// Arcade Mode menu (Stage 1b): a full-screen page of pickers (mock-up by Mack), then a one-off race in the
// arcade viewer. Nothing is saved. Hover or focus an image to see its name; arrows flip options.
import {ANCESTRIES,ANCESTRY_IDS,SPECIES,WEAPONS,CONSUMABLES,CHARIOTS,TRACK_IDS,VENUE_PICKS,ABILITY_PICKS,RACE_TYPES,DEFAULT_PICKS} from '../../arcade/arcade-mode.js';
import {ABILITIES} from '../../arcade/abilities.js';
import {DIFFICULTY,DIFFICULTY_IDS} from '../../config/difficulty.js';
import {readDifficulty,saveDifficulty} from '../../presentation/difficulty-pref.js';
import {portraitFor} from '../../presentation/media/portraits.js';
import {trackCatalog,trackMap} from '../town/grounds.js';
import {customDifficulty} from './devtools.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shell=k=>globalThis.__BNT_SHELL_ART__?.[k]??'',media=k=>globalThis.__BNT_MEDIA__?.art?.[k]??'';
const KEY='bnt-arcade-mode-picks';
export const arcadeModeAvailable=()=>typeof globalThis.__BNT_ARCADE_VIEWER_HTML__==='string';
const CSS=`#bt-arcade{position:fixed;inset:0;z-index:2147482000;background:#2a1a10 center/cover no-repeat;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2.2vh;padding:0 2vw 3vh;box-sizing:border-box;font-family:var(--bt-display,Bangers,Impact,sans-serif);letter-spacing:.04em;overflow:hidden}
#bt-arcade[hidden]{display:none}
#bt-arcade *{box-sizing:border-box}
#bt-arcade .am-top{display:grid;grid-template-columns:repeat(7,1fr);gap:1.1vw;width:min(96vw,calc(96vh * 1.9));margin-top:22vh}
#bt-arcade .am-card{background:#6b1a24;border:.35vw solid #e9b53a;border-radius:1.1vw;box-shadow:0 .5vh 0 #3a0c12,0 1vh 2vh #0008;padding:.5vw;display:flex;flex-direction:column;gap:.5vw;outline-offset:3px}
#bt-arcade .am-card.focus,#bt-arcade .am-pick.focus,#bt-arcade .am-go.focus{outline:.3vw solid #fff;}
#bt-arcade .am-head{background:#4a0f18;border-radius:.6vw;color:#f6dc9a;text-align:center;font-style:italic;font-size:clamp(11px,1.5vw,28px);padding:.2vw 0;text-transform:uppercase}
#bt-arcade .am-img{aspect-ratio:1/1;background:#1a0f0a center/cover no-repeat;border:.2vw solid #e9b53a;border-radius:.5vw;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative}
#bt-arcade .am-img img,#bt-arcade .am-img svg{width:100%;height:100%;object-fit:cover}
#bt-arcade .am-img svg{background:#e9d9ac;padding:6%;object-fit:contain}
#bt-arcade .am-img.off{filter:grayscale(1) brightness(.5)}
#bt-arcade .am-off{position:absolute;inset:auto 0 8% 0;text-align:center;color:#fff;font-size:clamp(10px,1.2vw,22px);text-shadow:0 1px 3px #000}
#bt-arcade .am-arrows{display:flex;justify-content:space-between;background:#4a0f18;border-radius:.6vw;padding:.1vw .5vw}
#bt-arcade .am-arr{appearance:none;border:0;background:none;color:#f2b72f;font-size:clamp(16px,2.4vw,44px);line-height:1;cursor:pointer;padding:0 .6vw;font-family:inherit}
#bt-arcade .am-arr:hover{color:#fff1b8}
#bt-arcade .am-mid{display:grid;grid-template-columns:repeat(3,1fr);gap:2vw;width:min(90vw,calc(90vh * 1.9));margin-top:1vh}
#bt-arcade .am-pick{position:relative;background:#6b1a24;border:.3vw solid #e9b53a;border-radius:1vw;padding:2vh .5vw .5vw;margin-top:1.5vh}
#bt-arcade .am-pick .am-head{position:absolute;top:-2.2vh;left:12%;right:12%;border:.2vw solid #e9b53a;border-radius:.8vw .8vw 0 0}
#bt-arcade .am-row{display:flex;align-items:center;gap:.4vw}
#bt-arcade .am-val{flex:1;background:#f5e3b0;color:#1d0f08;text-align:center;font-style:italic;text-transform:uppercase;font-size:clamp(14px,2.1vw,40px);padding:.2vw .4vw;border-radius:.4vw;border:.15vw solid #4a0f18;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bt-arcade .am-go{appearance:none;cursor:pointer;font-family:inherit;font-style:italic;text-transform:uppercase;font-size:clamp(18px,2.6vw,48px);padding:.25em 1.5em;color:#f6dc9a;background:#6b1a24;border:.35vw solid #e9b53a;border-radius:1.1vw;box-shadow:0 .5vh 0 #3a0c12,0 1vh 2vh #0008;outline-offset:3px;margin-top:1vh}
#bt-arcade .am-go:hover{filter:brightness(1.15)}
#bt-arcade .am-back{position:absolute;right:2vw;bottom:2vh;width:5.5vw;height:5.5vw;min-width:44px;min-height:44px;border-radius:50%;border:.3vw solid #e9b53a;background:#6b1a24;color:#f2b72f;font-size:clamp(22px,3.4vw,64px);cursor:pointer;font-family:inherit;line-height:1}
#bt-arcade .am-back.focus{outline:.3vw solid #fff}
#bt-arcade .am-dev{position:absolute;left:1.5vw;bottom:2vh;appearance:none;background:#4a0f18;color:#f6dc9a;border:.2vw solid #e9b53a;border-radius:.6vw;font:inherit;font-size:clamp(11px,1.3vw,22px);padding:.4vw .9vw;cursor:pointer}
#bt-arcade .am-tip{position:fixed;z-index:5;pointer-events:none;max-width:26vw;background:#1d0f08;color:#f6e8c8;border:2px solid #e9b53a;border-radius:6px;padding:6px 10px;font:600 clamp(12px,1.1vw,18px)/1.35 system-ui,sans-serif;letter-spacing:0;box-shadow:0 4px 12px #000a}
#bt-arcade .am-tip b{display:block;color:#f2b72f;font-family:var(--bt-display,Bangers,Impact,sans-serif);letter-spacing:.04em;font-size:1.25em;font-weight:400}
#bt-arcade-race{position:fixed;inset:0;z-index:2147482500;background:#120c08}#bt-arcade-race iframe{width:100%;height:100%;border:0}`;
// every picker: [key, header, options]; an option is {name, tip, img (html) , off?}
function build(){
 const cat=trackCatalog(),byId=Object.fromEntries(cat.map(t=>[t.id,t])),img=src=>src?`<img src="${src}" alt="">`:'';
 const drivers=ANCESTRY_IDS.flatMap(a=>['male','female'].map(sex=>{const p=portraitFor({role:'driver',ancestry:a,sex,key:'arcade:'+a+sex});return {name:ANCESTRIES[a].label+' ('+sex+')',tip:'Your driver.',ancestry:a,sex,img:img(p?.src)||`<span>${esc(ANCESTRIES[a].label[0])}</span>`};}));
 const beasts=SPECIES.map(([id,name,tok])=>({name,tip:'Your team of two. A random coat is chosen for each race.',species:id,img:img(media('BNT_ART_Beast_'+tok+'_Base_01'))}));
 const chariots=CHARIOTS.map(([id,name,tip])=>({name,tip,chariot:id,img:img(media('BNT_ART_Chariot_Generic_'+{basic:'Basic',speed:'Speed',combat:'Combat'}[id]+'_01'))}));
 const weapons=WEAPONS.map(([id,name,tip])=>({name,tip,weapon:id,img:img(shell('wp-'+id))}));
 const items=CONSUMABLES.map(([id,name,tip])=>({name,tip,item:id,img:img(media('BNT_ART_Consumable_'+name.replace(/ /g,'_')))}));
 const tracks=TRACK_IDS().map(id=>{const t=byId[id];return t?{name:t.name,tip:`${t.kind} · ${t.length} m · ${t.surfaces.join(', ')}`,track:id,img:trackMap(t,'am-map')}:null;}).filter(Boolean);
 const venues=VENUE_PICKS.map(([venue,setting,name,key])=>({name,tip:'The land and buildings around the course.',venue,setting,img:img(shell('venue-'+key)||shell('nation-'+venue)||shell('arcadebg-generic'))}));
 return {top:[['driver','Driver',drivers],['beast','Beast Team',beasts],['chariot','Chariot',chariots],['weapon','Weapon',weapons],['item','Consumables',items],['track','Track',tracks],['venue','Venue',venues]]};
}
export function openArcadeMode({onClose}={}){
 // a fresh menu replaces any open one (the key handler of the old one is removed by its own close)
 document.getElementById('bt-arcade')?.remove();
 let picks={...DEFAULT_PICKS};try{Object.assign(picks,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{}
 picks.difficulty=Math.max(0,DIFFICULTY_IDS.indexOf(readDifficulty()));
 const {top}=build(),abil=ABILITY_PICKS(),root=document.createElement('section');root.id='bt-arcade';root.setAttribute('aria-label','Arcade Mode');
 if(!document.getElementById('bt-arcade-css'))document.head.insertAdjacentHTML('beforeend','<style id="bt-arcade-css">'+CSS+'</style>');
 const bgs=Object.keys(globalThis.__BNT_SHELL_ART__??{}).filter(k=>k.startsWith('arcadebg-')),bg=bgs.length?shell(bgs[Math.floor(Math.random()*bgs.length)]):'';
 if(bg)root.style.backgroundImage='url('+bg+')';
 const tip=document.createElement('div');tip.className='am-tip';tip.hidden=true;
 const lower=[['ability','Active Ability',abil.map(([id,n])=>n)],['type','Race Type',RACE_TYPES.map(r=>r[1])],['difficulty','Difficulty',DIFFICULTY_IDS.map(k=>DIFFICULTY[k].name)]];
 const honors=()=>RACE_TYPES[picks.type][0]==='Pure';
 // focus order: the 7 cards, the 3 lower pickers, Launch, Return
 const stops=[...top.map(t=>t[0]),'ability','type','difficulty','go','back'];let focus=stops.indexOf('go');
 const skip=k=>k==='weapon'&&honors();
 const draw=()=>{
  root.innerHTML=`<div class="am-top">${top.map(([k,head,opts])=>{const o=opts[picks[k]%opts.length],off=k==='weapon'&&honors();return `<div class="am-card${stops[focus]===k?' focus':''}" data-k="${k}"><div class="am-head">${head}</div><div class="am-img${off?' off':''}" data-tip="${esc(off?'Weapons are not used in Honors Racing.':o.tip)}" data-name="${esc(o.name)}" tabindex="0" aria-label="${esc(head+': '+o.name)}">${o.img}${off?'<span class="am-off">Honors Racing</span>':''}</div><div class="am-arrows"><button class="am-arr" data-k="${k}" data-d="-1" aria-label="Previous ${esc(head)}"${off?' disabled':''}>◀</button><button class="am-arr" data-k="${k}" data-d="1" aria-label="Next ${esc(head)}"${off?' disabled':''}>▶</button></div></div>`;}).join('')}</div>
  <div class="am-mid">${lower.map(([k,head,vals])=>{const v=k==='difficulty'&&customDifficulty()?vals[picks[k]]+' (Custom)':vals[picks[k]%vals.length];return `<div class="am-pick${stops[focus]===k?' focus':''}" data-k="${k}"><div class="am-head">${head}</div><div class="am-row"><button class="am-arr" data-k="${k}" data-d="-1" aria-label="Previous ${head}">◀</button><div class="am-val" data-tip="${esc(k==='ability'?ABILITIES[abil[picks[k]%abil.length][0]].blurb??'Used with the Y button. Tier III.':k==='type'?(honors()?'Clean racing: rams only, no weapons.':'Weapons, wrecks and debris.'):DIFFICULTY[DIFFICULTY_IDS[picks[k]]].blurb)}" data-name="${esc(v)}">${esc(v)}</div><button class="am-arr" data-k="${k}" data-d="1" aria-label="Next ${head}">▶</button></div></div>`;}).join('')}</div>
  <button class="am-go${stops[focus]==='go'?' focus':''}" data-go="1">Go Race!</button>
  <button class="am-dev" data-dev="1">Dev Tools</button><button class="am-back${stops[focus]==='back'?' focus':''}" data-back="1" aria-label="Return to the title menu" title="Return">↩</button>`;
  root.append(tip);};
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(picks));}catch{}};
 const flip=(k,d)=>{if(skip(k))return;const n=top.find(t=>t[0]===k)?.[2].length??({ability:abil.length,type:RACE_TYPES.length,difficulty:DIFFICULTY_IDS.length}[k]);picks[k]=(picks[k]+d+n)%n;if(k==='difficulty')saveDifficulty(DIFFICULTY_IDS[picks[k]]);save();draw();};
 const move=d=>{let i=focus;do{i=(i+d+stops.length)%stops.length;}while(skip(stops[i]));focus=i;draw();};
 const close=()=>{stop=true;removeEventListener('keydown',key,true);removeEventListener('message',raceAction);root.remove();onClose?.();};
 const cfg=()=>{const g=k=>top.find(t=>t[0]===k)[2][picks[k]%top.find(t=>t[0]===k)[2].length],d=g('driver'),v=g('venue');return {ancestry:d.ancestry,sex:d.sex,species:g('beast').species,chariot:g('chariot').chariot,weapon:g('weapon').weapon,item:g('item').item,track:g('track').track,venue:v.venue,setting:v.setting,ability:abil[picks.ability%abil.length][0],format:RACE_TYPES[picks.type][0],difficulty:DIFFICULTY_IDS[picks.difficulty]};};
 let raceBox=null,lastCfg=null;
 const launch=(again=false)=>{stop=true;const c=lastCfg=again&&lastCfg?lastCfg:cfg();raceBox?.remove();raceBox=document.createElement('div');raceBox.id='bt-arcade-race';const f=document.createElement('iframe');f.title='Arcade race';f.dataset.padOwner='frame';f.setAttribute('allow','autoplay; gamepad *');
  f.srcdoc=globalThis.__BNT_ARCADE_VIEWER_HTML__.replace('<!-- CAREER TOKEN -->','<script>globalThis.__BNT_ARCADE_MODE__='+JSON.stringify(c)+';<\/script>');raceBox.append(f);document.body.append(raceBox);root.hidden=true;tip.hidden=true;};
 const raceAction=e=>{
  const frame=raceBox?.querySelector('iframe');
  if(!frame||e.source!==frame.contentWindow||e.data?.kind!=='BNT-arcade-action')return;
  if(e.data.action==='again'){launch(true);return;}
  if(e.data.action!=='menu')return;
  raceBox.remove();raceBox=null;stop=false;prev=null;
  focus=stops.indexOf('go');root.hidden=false;draw();root.querySelector('[data-go]').focus();
 };
 addEventListener('message',raceAction);
 root.addEventListener('click',e=>{const a=e.target.closest('.am-arr');if(a){focus=stops.indexOf(a.dataset.k);return flip(a.dataset.k,+a.dataset.d);}if(e.target.closest('[data-go]'))return launch();if(e.target.closest('[data-back]'))return close();if(e.target.closest('[data-dev]'))return globalThis.__BNT_OPEN_DEVTOOLS__?.();});
 const showTip=e=>{const t=e.target.closest?.('[data-tip]');if(!t){tip.hidden=true;return;}tip.innerHTML=`<b>${esc(t.dataset.name)}</b>${esc(t.dataset.tip)}`;tip.hidden=false;const r=t.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,r.left+r.width/2-tip.offsetWidth/2))+'px';tip.style.top=Math.max(8,r.top-tip.offsetHeight-8)+'px';};
 root.addEventListener('pointerover',showTip);root.addEventListener('focusin',showTip);root.addEventListener('pointerout',e=>{if(!e.relatedTarget?.closest?.('[data-tip]'))tip.hidden=true;});
 const act=(k)=>{if(k==='go')launch();else if(k==='back')close();};
 const key=e=>{if(raceBox||!document.body.contains(root)||document.getElementById('m1-options')?.open)return;const k=e.key;
  if(k==='ArrowUp'||k==='w')move(-1);else if(k==='ArrowDown'||k==='s')move(1);
  else if(k==='ArrowLeft'||k==='a')flip(stops[focus],-1);else if(k==='ArrowRight'||k==='d')flip(stops[focus],1);
  else if(k==='Enter'||k===' '){if(e.target.closest?.('button')&&!e.target.classList.contains('am-arr')&&!e.target.dataset.go&&!e.target.dataset.back)return;if(!e.repeat)act(['go','back'].includes(stops[focus])?stops[focus]:'go');}
  else if(k==='Escape'){if(!e.repeat)close();}else return;e.preventDefault();e.stopPropagation();};
 addEventListener('keydown',key,true);
 // controller: D-pad up/down moves between pickers, left/right flips, A launches, B returns
 let prev={},stop=false;
 const poll=()=>{if(!document.body.contains(root)&&!raceBox)return;if(!stop&&!raceBox){const p=[...(navigator.getGamepads?.()??[])].find(Boolean);if(p){const b=i=>!!p.buttons[i]?.pressed,ax=p.axes[0]??0,ay=p.axes[1]??0,n={u:b(12)||ay<-.6,d:b(13)||ay>.6,l:b(14)||ax<-.6,r:b(15)||ax>.6,a:b(0)||b(9),b:b(1),lb:b(4),rb:b(5)};
   // Sample held buttons on return so the race confirmation cannot relaunch or close the menu.
   prev??=n;
   if(n.u&&!prev.u)move(-1);if(n.d&&!prev.d)move(1);if(n.l&&!prev.l)flip(stops[focus],-1);if(n.r&&!prev.r)flip(stops[focus],1);if(n.lb&&!prev.lb)flip(stops[focus],-1);if(n.rb&&!prev.rb)flip(stops[focus],1);
   if(n.a&&!prev.a)act(['go','back'].includes(stops[focus])?stops[focus]:'go');if(n.b&&!prev.b)close();prev=n;}}
  requestAnimationFrame(poll);};
 document.body.append(root);draw();requestAnimationFrame(poll);
 return {root,close,cfg};
}
