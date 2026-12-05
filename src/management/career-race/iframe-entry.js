import {endowmentIcon} from '../../presentation/content/endowment-help.js';
import {installTips} from '../../presentation/frame/tips.js';
import {installGuide} from '../../presentation/frame/guide.js';
import {RACE_TERMS} from '../../presentation/frame/guide-content.js';
import {paintCompactStandings} from '../../presentation/fullscreen/standings.js';
// App and layout are the accepted P2.2 modules. Only its data transport is adapted.
import '../../presentation/fullscreen/entry.js';
const $=id=>document.getElementById(id);
document.body.classList.add('career-viewer');
document.querySelector('header small').textContent='Championship race · Accepted P2.2 viewer · Durable Worker authority';
document.querySelector('header .badge').textContent='Career race · progress saved before acknowledgment';
const navigation=document.querySelector('.p21-navigation .hint');navigation.textContent='Saved championship race · Close/reopen restores committed progress; never restarts the race';
for(const id of ['prepare','restart','engine','course','format','weather','seed','value','build','personality','pacingPolicy','field','laps','customCoach','compare']){$(id).disabled=true;$(id).closest('section.panel')?.setAttribute('data-career-locked','true');}
// Make existing supported playback controls accessible without Developer Tools.
const controls=document.querySelector('.p21-race-controls');for(const id of ['step','speed','drain']){const e=$(id);controls.append(e.tagName==='SELECT'?e.closest('label'):e);}
$('restart').hidden=true;$('prepare').hidden=true;
const original=globalThis.P22.afterRender;globalThis.P22.afterRender=()=>{original();const session=globalThis.P1?.session,display=session?.display;if(display){paintCompactStandings($('standings'),$('compactStandings'),{entries:display.entries,playerId:session.state.playerId,tick:session.state.tick});$('p21DriverName').textContent=display.driverName;$('p21Team').textContent=display.stableName;$('p2Identity').textContent=display.stableName;}for(const id of ['prepare','restart','compare','engine'])$(id).disabled=true;const status=globalThis.P1?.session?.state?.status;if(['Ended','Stalled','Error'].includes(status))$('clearance').textContent='Native race resolved. Return to Championship and publish official results; no career effect is implied by this display.';};

const nativeOnFrame=globalThis.P2.onFrame;globalThis.P2.onFrame=s=>{nativeOnFrame(s);const d=globalThis.P1?.session?.display;if(d){$('p21DriverName').textContent=d.driverName;$('p21Team').textContent=d.stableName;$('p2Identity').textContent=d.stableName;}};
const updateFrame=globalThis.P2.onFrame;globalThis.P2.onFrame=s=>{updateFrame(s);const session=globalThis.P1?.session,c=[...(session?.commands?.values()??[])].at(-1);if(c){$('p2Ack').textContent=['sent','received'].includes(c.status)?'Instruction pending — not saved yet':c.status==='rejected'?'Instruction rejected by the native rules':'Instruction saved · '+c.status;}if(session?.phase==='buffering'||session?.phase==='initial-buffering')$('p22PlaybackState').textContent='Waiting for the next saved race frames…';};

const frameWithIdentity=globalThis.P2.onFrame;globalThis.P2.onFrame=s=>{frameWithIdentity(s);const d=globalThis.P1?.session?.display;if(!d)return;if(d.driverPortrait){const img=$('p2Portrait');if(img&&img.dataset.art!==d.driverPortrait.slice(-40)){img.dataset.art=d.driverPortrait.slice(-40);img.src=d.driverPortrait;img.hidden=false;img.alt='Driver portrait';const mono=img.parentElement?.querySelector('.p2-portrait-placeholder');if(mono)mono.hidden=true;}}const inventory=$('p21Effects'),list=d.endowments??(d.runRewards??[]).map(name=>({name,icon:'supplies',help:name})),key=JSON.stringify(list);if(inventory.dataset.inventory!==key){inventory.dataset.inventory=key;inventory.replaceChildren();inventory.classList.add('bt-endowment-tray');const title=document.createElement('span');title.className='hint';title.textContent=list.length?'Endowments · tap an icon for details':'No Endowments yet';inventory.append(title);const row=document.createElement('div');row.className='bt-endowment-icons';for(const e of list){const b=document.createElement('button');b.type='button';b.className='bt-endowment-icon';b.dataset.tip=e.help||e.text||e.name;b.dataset.tipTitle=e.name;b.setAttribute('aria-label',e.name);b.innerHTML=endowmentIcon(e.icon);row.append(b);}inventory.append(row);}};

installTips(document);{const st=document.createElement('style');st.textContent='.bt-endowment-tray{display:flex;flex-direction:column;gap:.3rem}.bt-endowment-icons{display:flex;flex-wrap:wrap;gap:.35rem}.bt-endowment-icon{width:34px;height:34px;display:grid;place-items:center;padding:0;border:1px solid #b89968;border-radius:6px;background:#2b1d16;cursor:help}.bt-endowment-icon:hover,.bt-endowment-icon:focus-visible,.bt-endowment-icon[aria-expanded=true]{border-color:#ffc94a;background:#4a2f1f;outline:none}';document.head.append(st);}

// Help pass (Mack 2026-11-28): race tips and the page guide. The radio log and
// Developer Tools are left alone.
for(const id of ['radio','developerView'])document.getElementById(id)?.setAttribute('data-noguide','');
installGuide(document,()=>({page:'race',roots:[document.getElementById('playerView')??document.querySelector('main')]}),{headings:true,extraTerms:RACE_TERMS,corner:'top',tips:false}); // small ? tips off everywhere (Mack 2026-12-03)

// Gambling Den spectator race (Mack 2026-12-04): the same full sim race display, in spectator mode. There is no
// player turnout: race orders, Strategies and the driver panel are hidden and the only control is playback.
if(globalThis.__BNT_SPECTATOR__===true){document.body.classList.add('bt-spectator');document.querySelector('header small').textContent='Spectator race · Gambling Den';document.querySelector('header .badge').textContent='Spectator · your only control is playback speed';navigation.textContent='Spectator race · bets ride on the official result';const st=document.createElement('style');st.textContent='body.bt-spectator .p21-sign-bar,body.bt-spectator #step,body.bt-spectator #p21Effects{display:none!important}';document.head.append(st);const after=globalThis.P22.afterRender;globalThis.P22.afterRender=()=>{after();const p=$('progress');if(p&&p.textContent.includes('Player lap'))p.textContent=p.textContent.replace('Player lap','Followed turnout lap');};}
