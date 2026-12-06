// Reusable check (pending item 33, difficulty, 2026-12-05): runs AI-only races on the arcade test
// page at each difficulty and reports how the player's turnout fares. The player's turnout is
// driven by the AI's best line (expert), standing in for a good player.
// Usage: npm run build:arcade-test && node scripts/browser/difficulty-check.cjs [Pure|Combat] [races] [player level 0|1|2] [configs JSON]
//   player level: 0 Starter (all 50), 1 Seasoned (~62), 2 Elite (~75); rivals are the test page's "Even" field.
//   configs: default {"easy":"easy","hard":"hard","champion":"champion"}; an object value tries out custom tuning.
const {chromium}=require('playwright');
const format=process.argv[2]||'Pure',runs=Number(process.argv[3]||12),level=Number(process.argv[4]??1),configs=JSON.parse(process.argv[5]||'{"easy":"easy","hard":"hard","champion":"champion"}');
(async()=>{const b=await chromium.launch(),errs=[];const p=await b.newPage({viewport:{width:960,height:540}});p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(([f,l])=>{try{localStorage.setItem('bnt-arcade-test-setup2',JSON.stringify({format:f,track:'oval',difficulty:'easy',level:l,skill:1}));}catch{}},[format,level]);
 await p.goto('file://'+require('path').resolve('dist/arcade-race-test.html'));await p.waitForTimeout(2500);
 const find=async()=>{for(const f of p.frames()){if(await f.evaluate(()=>!!globalThis.__bntArcade).catch(()=>false))return f;}return null;};
 let fr=await find();if(!fr){await p.keyboard.press('Enter');await p.waitForTimeout(6000);fr=await find();}
 if(!fr){console.log('no arcade frame');process.exit(1);}
 const rows=[];
 for(const [name,cfg] of Object.entries(configs)){
  const o=await fr.evaluate(({cfg,runs})=>{const A=globalThis.__bntArcade;let rt=0,n=0,pt=0,pn=0,pos=0,wins=0,pod=0,hits=0,wr=0,pw=0;for(let k=0;k<runs;k++){const r=A.simulate({maxTime:600,difficulty:cfg,expert:true});r.field.forEach((x,i)=>{if(x.player){pos+=i+1;if(i===0)wins++;if(i<3)pod++;if(x.wrecked)pw++;if(x.time){pt+=x.time;pn++;}}else{if(x.time){rt+=x.time;n++;}else wr++;hits+=x.hits;}});}return {wins,podiums:pod,avgPos:+(pos/runs).toFixed(2),playerWrecked:pw,playerTime:+(pt/Math.max(1,pn)).toFixed(2),rivalAvgTime:+(rt/Math.max(1,n)).toFixed(2),rivalHitsPerRace:+(hits/runs).toFixed(1),rivalWrecks:wr};},{cfg,runs});
  rows.push({difficulty:name,races:runs,...o});}
 console.log(format,'player level',level);console.table(rows);console.log('page errors',errs.slice(0,5));await b.close();})();
