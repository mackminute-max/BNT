// Reusable check (Step 2 arcade polish, 2026-12-05): starts the arcade test page on tracks that exercise the new
// pieces (crowd on a hill, level crossing, Practice Track infield, cavern braziers, HD venue leftovers, new
// short-track shapes) and reports page errors and console errors. Add --shots to save screenshots to /tmp.
// Usage: npm run build:arcade-test && node scripts/browser/arcade-polish-check.cjs [--shots]
const {chromium}=require('playwright');
const shots=process.argv.includes('--shots');
const SCENES=[
 {name:'camber-ridge',cfg:{track:'st-camber-ridge',venue:'N1',setting:'wild',tod:'day'}},
 {name:'crosstown',cfg:{track:'st-crosstown-dirt',venue:'N3',setting:'urban',tod:'day'}},
 {name:'practice',cfg:{track:'practice',venue:'N1',setting:'rural',tod:'day'}},
 {name:'chicane-cave',cfg:{track:'st-chicane-run',venue:'N5',setting:'cwild',tod:'night'}},
 {name:'hippodrome',cfg:{track:'st-hippodrome-ring',venue:'N7',setting:'urban',tod:'dusk'}},
 {name:'brackish-rural',cfg:{track:'st-brackish-oval',venue:'N6',setting:'rural',tod:'day'}},
 {name:'ravenspire',cfg:{track:'st-ravenspire-climb',venue:'N4',setting:'wild',tod:'day'}},
 {name:'combat-fight',cfg:{track:'st-quarry-loop',venue:'N2',setting:'wild',tod:'day',format:'Combat',rivals:5}},
];
(async()=>{
 const b=await chromium.launch(),bad=[];
 for(const sc of SCENES){
  const p=await b.newPage({viewport:{width:1280,height:720}}),errs=[];
  p.on('pageerror',e=>errs.push('page: '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text());});
  await p.addInitScript(c=>{try{localStorage.setItem('bnt-arcade-test-setup2',JSON.stringify(c));}catch{}},{laps:1,...sc.cfg});
  await p.goto('file://'+require('path').resolve('dist/arcade-race-test.html'));await p.waitForTimeout(1500);
  await p.click('.go').catch(()=>errs.push('could not click the race button'));await p.waitForTimeout(2500);
  const started=await p.evaluate(()=>{const g=document.getElementById('introGo');if(g){g.click();return true;}return false;}).catch(()=>false);
  await p.waitForTimeout(9000);
  if(shots)await p.screenshot({path:`/tmp/polish-${sc.name}.png`});
  console.log(sc.name,started?'raced':'NO START',errs.length?errs.slice(0,4):'clean');
  if(errs.length||!started)bad.push(sc.name);
  await p.close();
 }
 await b.close();
 if(bad.length){console.log('FAILED:',bad.join(', '));process.exit(1);}
})();
