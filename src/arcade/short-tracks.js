import * as DM from './dmath.js';
// Short tracks designed for the arcade race (Mack 2026-11-30): laid out around the driving,
// in arcade units (no scaling). Each piece is {len, turn (radians, + = left), terrain},
// and may rise or fall (rise, units over the piece), be banked (bank, sideways tilt on a
// bend) or be a bridge. Names and descriptions are listed for the management layer.
const PI=Math.PI;

// A small banked circle: one long bend tilted inward, so it holds more speed than a flat one.
function bankedCircle(R=80,bank=0.3,terrain='dirt'){
 const q=PI/2;
 return {kind:'Circuit',closed:true,scale:1,startS:R*q*0.5,pieces:[0,1,2,3].map(()=>({len:R*q,turn:q,terrain,bank}))};
}
// A small figure 8: two loops joined by straights that cross in the middle. With an
// overpass, the second crossing runs over a bridge; the road climbs through the first
// loop and comes down through the second.
function figureEight(R=60,over=true,terrain='dirt',H=8){
 const t=PI*1.5,bridge=72,side=(2*R-bridge)/2;
 const mid=over?[{len:side,turn:0,terrain},{len:bridge,turn:0,terrain,bridge:true},{len:side,turn:0,terrain}]:[{len:2*R,turn:0,terrain}];
 return {kind:'Circuit',closed:true,scale:1,startS:R*0.85,pieces:[
  {len:R,turn:0,terrain},
  {len:R*t,turn:t,terrain,rise:over?H:0},
  ...mid,
  {len:R*t,turn:-t,terrain,rise:over?-H:0},
  {len:R,turn:0,terrain},
 ]};
}


// ---- a small language for laying tracks out ------------------------------------------
// S(len), L(deg, radius), R(deg, radius): a straight, a left bend, a right bend. Options:
// t (surface), rise (units up over the piece), bank (tilt), bridge, foot (a footbridge over
// the road). A layout is closed by stretching its straights the least it takes, so the
// loop meets itself again.
export const S=(len,o={})=>({len,turn:0,free:true,...o});
export const L=(deg,r,o={})=>({len:r*Math.abs(deg)*PI/180,turn:deg*PI/180,...o});
export const R=(deg,r,o={})=>L(-deg,r,o);
function endOf(ps){let x=0,z=0,h=0;for(const p of ps){const k=p.turn?p.turn/p.len:0;if(!k){x+=DM.cos(h)*p.len;z+=DM.sin(h)*p.len;}else{const h2=h-k*p.len;x+=-(DM.sin(h2)-DM.sin(h))/k;z+=(DM.cos(h2)-DM.cos(h))/k;h=h2;}}return{x,z,h};}
export function closeUp(ps,min=30){
 ps=ps.map(p=>({...p}));
 for(let it=0;it<30;it++){
  const e=endOf(ps);if(DM.hypot(e.x,e.z)<0.01)break;
  let a=0,b=0,c=0;const us=[];let h=0;
  for(const p of ps){if(p.free&&p.len>min+0.01){us.push([p,DM.cos(h),DM.sin(h)]);a+=DM.cos(h)**2;b+=DM.cos(h)*DM.sin(h);c+=DM.sin(h)**2;}h-=p.turn;}
  const det=a*c-b*b;let wx,wz;
  if(Math.abs(det)>1e-9){wx=(c*-e.x-b*-e.z)/det;wz=(a*-e.z-b*-e.x)/det;}
  else if(a>1e-9&&c<1e-9){wx=-e.x/a;wz=0;}else if(c>1e-9&&a<1e-9){wx=0;wz=-e.z/c;}else break;
  for(const [p,ux,uz] of us)p.len=Math.max(min,p.len+ux*wx+uz*wz);
 }
 return ps;
}
export function layout(t,pieces,o={}){
 const ps=closeUp(pieces.map(p=>({...p,terrain:p.t||t})));
 return {kind:'Circuit',closed:true,scale:1,startS:o.startS,pieces:ps.map(({free,t:_,...p})=>p)};
}

// The names and notes below are for the management layer's course list. Every one is a
// short circuit (about 25 to 40 s a lap) and is meant to be driven: a few have hills or banks.
export const SHORT_TRACKS=[
 {id:'st-sunken-bowl',name:'The Sunken Bowl',desc:'A small round bowl with steep earthen banks. The tilt holds you in, so you can stay on the reins far harder than on flat ground.',build:()=>bankedCircle()},
 {id:'st-crossed-bridges',name:'Crossed Bridges',desc:'A figure 8 of two unequal loops. The road climbs through the tight first loop and crosses over itself on a timber bridge, then drops through the wide second loop to the start.',build:()=>layout('dirt',[S(90),L(255,46,{rise:8}),S(30,{free:false}),S(90,{bridge:true,free:false}),S(60),R(255,72,{rise:-8}),S(90)],{startS:45})},
 {id:'st-boneyard',name:'The Boneyard',desc:'Two bulbous hairpins pinched together in the middle, joined by long straights, with a footbridge over the back one. Brake early for the bulb, then fire out of it.',build:()=>layout('gravel',[S(260),L(240,40),R(60,30),S(260,{foot:true}),L(240,40),R(60,30)])},
 {id:'st-switchback-row',name:'Switchback Row',desc:'A string of tight hairpins, left, right, left, right, then a sweep round to the start. Slow, busy and tiring: save stamina for the long haul home.',build:()=>layout('dirt',[S(30),L(90,30),S(30),R(90,30),S(30),L(90,30),S(30),R(90,30),S(30),L(90,30),S(30),L(90,30),S(71),L(90,30),S(67),R(90,30),S(75),L(90,30),S(80),L(90,30)])},
 {id:'st-sweeping-fields',name:'Sweeping Fields',desc:'Wide field bends that never hold one radius: the first opens up, the second tightens, one bends back the other way. The bend that opens is the one to carry speed through.',build:()=>layout('dirt',[S(130),L(40,48),L(50,110),S(110),L(60,75),L(60,42),S(90),R(50,90),S(60),L(50,110),L(60,62),S(80),L(40,85),L(50,58)])},
 {id:'st-chicane-run',name:'Chicane Run',desc:'Two long straights, each broken by a flick of a chicane. One end is a wide hairpin, the other steps out in an L before it turns. Take it clean or lose speed to the walls.',build:()=>layout('stone',[S(275),L(30,45),R(30,45),S(55),L(90,28),S(20),R(90,28),L(180,34),S(225),R(30,45),L(30,45),S(105),L(180,84.058)])},
 {id:'st-double-apex',name:'Twin Apex Corner',desc:'A rounded square where the first corner has two apexes. Brake once, hold the inside through both, and you leave it fast.',build:()=>layout('dirt',[S(224),L(90,80),S(14,{free:false}),L(90,45),S(256),L(90,59),S(45),L(90,36),S(54)])},
 {id:'st-brackish-oval',name:'Brackish Oval',desc:'A short, muddy oval beside the marsh. The channel pushes a dogleg into each straight, so the oval is lopsided. Everyone slides; the winner is whoever drives the line that is still firm.',build:()=>layout('mud',[S(150),L(28,70),S(40),R(28,70),S(110),L(180,42),S(110),L(28,70),S(40),R(28,70),S(150),L(180,42)])}, {id:'st-hippodrome-ring',name:'The Hippodrome Ring',desc:'A broad paved stadium: very long straights, short squared-off ends with four sharp quarter turns instead of round bends. Drafting country: stay behind the leader and slingshot at the end.',build:()=>layout('stone',[S(300),L(90,50),S(50),L(90,50),S(300),L(90,50),S(50),L(90,50)])},
 {id:'st-crosstown-dirt',name:'Crosstown Dirt',desc:'A square figure 8 through the back streets: a tight block, then a wide one, with a level crossroads between them. The road crosses itself on the flat and cross traffic does not stop; the tight block brings the leaders back across the tail of the field. Combat races get nasty here.',build:()=>layout('dirt',[S(264),L(90,30),S(30),L(90,30),S(30),L(90,30),S(264),R(90,36),S(168),R(90,36),S(168),R(90,36)],{startS:110})},
 {id:'st-camber-ridge',name:'Camber Ridge',desc:'A long climb to the ridge, a tight hairpin on the crest, then a fast run back down through an off-camber kink that tips you towards the outside. Keep speed over the top and do not trust the downhill bend.',build:()=>layout('dirt',[S(240,{rise:12}),L(200,34),S(150,{rise:-6}),R(40,90,{bank:-0.14}),S(110,{rise:-6}),L(110,62),S(40),L(90,62)],{startS:70})},
 {id:'st-quarry-loop',name:'The Quarry',desc:'An L-shaped circuit cut into old quarry walls, with a rise through the middle and a tight right-hand kink at the bottom.',build:()=>layout('gravel',[S(200),L(90,40),S(150,{rise:5}),L(90,40),S(110,{rise:-5}),L(90,40),S(100),R(90,38),S(170),L(90,40),S(80),L(90,40)])},
 {id:'st-velodrome',name:'The Velodrome',desc:'A steeply banked paved oval. The banks hold you in so hard that the fastest line is right up against the wall.',build:()=>layout('stone',[S(290),L(180,50,{bank:0.34}),S(290),L(180,50,{bank:0.34})])},
 {id:'st-ravenspire-climb',name:'Ravenspire Climb',desc:'A mountain road: three hairpins stacked one above the other climb the face of the spire, then a long, fast drop runs straight back down to the valley floor.',build:()=>layout('gravel',[S(260),L(90,50),S(120,{rise:6}),L(180,34,{rise:3}),S(110,{rise:7}),R(180,34,{rise:3}),S(110,{rise:7}),L(180,34),S(250,{rise:-26}),L(90,60)],{startS:100})},
 {id:'st-three-pillars',name:'Three Pillars',desc:'A rounded triangle with three even corners, each a little banked. A rhythm track: the same turn three times, and the third decides the lap.',build:()=>layout('dirt',[S(190),L(120,42,{bank:0.16}),S(190),L(120,42,{bank:0.16}),S(190),L(120,34,{bank:0.22})])},
];
export const shortTrack=id=>SHORT_TRACKS.find(t=>t.id===id);
export function shortTrackShape(id,terrain){
 const t=shortTrack(id);if(!t)return null;
 const sh=t.build();
 if(terrain)sh.pieces=sh.pieces.map(p=>({...p,terrain}));
 return {...sh,name:t.name,id:t.id};
}

// The Practice Track (Mack 2026-11-30): a small solo dirt oval for testing a build. Its own
// venue (a barn, railings, no audience) is built by the race; nothing from it is kept.
export function practiceShape(terrain='dirt'){
 const ps=closeUp([S(110),L(180,46),S(110),L(180,46)]).map(({free,...p})=>({...p,terrain:terrain||'dirt'}));
 return {kind:'Practice',name:'Practice Track',closed:true,scale:1,startS:55,pieces:ps};
// (bends widened from 34 to 46 on 2026-12-05: the infield was too small for the paddock and fields, which clipped the inside rails)
}

// Management picks one of the short circuits for a Series race by a stable seed (the same race always
// gets the same road). Returns the id, name and note for the race header and the course list.
export function pickShortTrack(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;const t=SHORT_TRACKS[h%SHORT_TRACKS.length];return {id:t.id,name:t.name,desc:t.desc};}
// The Series track pool is the 15 original ovals and circuits (3 ovals + 12 circuits, the event's own course)
// plus these 15 short circuits, so each race has an even chance of either (Mack 2026-12-04).
// Returns the short circuit, or null when the draw lands on the event's own original course.
export const ORIGINAL_POOL=15;
export function pickSeriesTrack(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;const k=h%(ORIGINAL_POOL+SHORT_TRACKS.length);if(k>=SHORT_TRACKS.length)return null;const t=SHORT_TRACKS[k];return {id:t.id,name:t.name,desc:t.desc};}
