import * as DM from './dmath.js';
import {S,L,R,closeUp} from './short-tracks.js';
// The 12 arcade circuits (Mack 2026-12-10, track rebuild): authored here in arcade units, so the
// race no longer trims and squeezes the sim's geometry (which made six of them the same track).
// The sim keeps its own geometry in src/track/catalog.js; only the ids and names are shared.
// Each circuit has one archetype and one signature feature (plans/track-review.md), runs in both
// formats (Honors and Combat) and in either direction. Laps are about 35 to 55 s.
const PI=Math.PI;

// A circuit drawn as a polygon: verts [x, z] in arcade units, a bend of radius radii[i] filleted
// into each vertex. Options per edge (edge i runs from vertex i to i+1) and per corner (the bend
// at vertex i): t (surface), rise, bank. Straights stay free, so closeUp() takes up rounding.
function poly(verts,radii,{edges={},corners={}}={}){
 const n=verts.length,head=[],len=[];
 for(let i=0;i<n;i++){const a=verts[i],b=verts[(i+1)%n];head.push(DM.atan2(b[1]-a[1],b[0]-a[0]));len.push(DM.hypot(b[0]-a[0],b[1]-a[1]));}
 const turn=[],tan=[];
 for(let i=0;i<n;i++){let d=head[i]-head[(i-1+n)%n];while(d>PI)d-=2*PI;while(d<=-PI)d+=2*PI;turn.push(-d);const h=Math.abs(d)/2;tan.push(radii[i]*DM.sin(h)/DM.cos(h));}
 const ps=[];
 for(let i=0;i<n;i++){
  const j=(i+1)%n,l=len[i]-tan[i]-tan[j];
  if(!(l>=20))throw Error('circuit edge '+i+' too short for its bends ('+l.toFixed(1)+')');
  ps.push(S(l,edges[i]));
  ps.push({len:radii[j]*Math.abs(turn[j]),turn:turn[j],...corners[j]});
 }
 return ps;
}
// a balloon hairpin: out, round and back on a parallel line `sep` from the way in (as the joust lists)
function balloon(sign,sep,rIn,rA,rB,o={}){
 const make=t=>[{len:rIn*t,turn:-sign*t,...o},{len:rA*(PI/2+t),turn:sign*(PI/2+t),...o},{len:rB*(PI/2+t),turn:sign*(PI/2+t),...o},{len:rIn*t,turn:-sign*t,...o}];
 const gap=t=>{let x=0,z=0,h=0;for(const p of make(t)){const k=p.turn/p.len,h2=h-p.turn;x+=-(DM.sin(h2)-DM.sin(h))/k;z+=(DM.cos(h2)-DM.cos(h))/k;h=h2;}return DM.hypot(-DM.sin(h)*x+DM.cos(h)*z,0);};
 let lo=0.05,hi=1.4;for(let i=0;i<60;i++){const m=(lo+hi)/2;if(gap(m)>sep)lo=m;else hi=m;}
 return make((lo+hi)/2);
}
function build(t,pieces,o={}){
 const ps=closeUp(pieces.map(p=>({...p,terrain:p.t||t})));
 return {kind:'Circuit',closed:true,scale:1,authored:true,startS:o.startS,pieces:ps.map(({free,t:_,...p})=>p)};
}

export const ARCADE_CIRCUITS=[
 {id:'C01',name:'Broken Crown',archetype:'Benchmark circuit',signature:'The Notch',
  desc:'The house circuit: a crown of right-handers with one tooth knocked out. The Notch dips into the infield through two tight lefts, the one place a brave driver dives up the inside.',
  build:()=>build('stone',poly([[0,0],[440,0],[440,270],[320,270],[320,150],[200,150],[200,340],[0,340]],[64,60,50,38,38,50,60,64],{edges:{1:{t:'dirt'},3:{t:'dirt'},4:{t:'dirt'},5:{t:'dirt'}}}),{startS:160})},
 {id:'C02',name:"Serpent's Coil",archetype:'Esses and a coil',signature:'The Coil',
  desc:'Six wide esses swing left and right along the canyon floor, then the Coil: a right-hander that keeps tightening. Enter it fast and the beasts run out of road.',
  build:()=>build('dirt',[S(160),L(50,70),R(100,70),L(100,70),R(100,70),L(50,70),S(80),R(90,60),S(40),R(90,60,{t:'gravel'}),S(420,{t:'stone'}),R(60,120),R(60,75),R(60,40),S(60)],{startS:80})},
 {id:'C03',name:'Ironhook',archetype:'Climb and hook',signature:'The Hook',
  desc:'A long climb up the mountain straight ends in the Hook, a 150 degree bend at the top. Then it is downhill and fast through a dogleg to the bottom of the hill.',
  build:()=>build('stone',[S(420,{rise:14}),R(150,38),S(40),R(30,80),S(300,{rise:-14,t:'dirt'}),L(90,58,{t:'dirt'}),S(150,{t:'dirt'}),R(90,60),S(90),R(90,62),S(200),R(90,66)],{startS:100})},
 {id:'C04',name:'Blackstone Run',archetype:'Flat-out speed track',signature:'The Pinch',
  desc:'Two huge straights and a wide carousel: the fastest track in the land. The Pinch, a chicane halfway down the back straight, is the only place to cash in a slipstream.',
  build:()=>build('stone',[S(460),R(180,100),S(200,{t:'gravel'}),L(30,62,{t:'gravel'}),R(60,62,{t:'gravel'}),L(30,62,{t:'gravel'}),S(200),R(90,60),S(80),R(90,60)],{startS:180})},
 {id:'C05',name:"Thunder's Bend",archetype:'Banked sweepers',signature:"Thunder's Bend",
  desc:'A wide, fast course built for crowds. Thunder\'s Bend is a banked carousel where the quick line is high on the wall; there is room to race side by side everywhere.',
  build:()=>build('stone',poly([[0,0],[480,0],[480,232],[300,232],[300,120],[0,120]],[46,105,105,45,45,46],{corners:{1:{bank:0.2},2:{bank:0.2}},edges:{2:{rise:-6,t:'dirt'},3:{t:'dirt'},4:{rise:6}}}),{startS:200})},
 {id:'C06',name:'Widowmaker',archetype:'Face-to-face circuit',signature:"The Widow's Embrace",
  desc:'The Widow\'s Embrace: two legs side by side, run in opposite directions, so the field passes itself head on at arm\'s length. A tightening hairpin at one end, a broad loop at the other.',
  build:()=>build('dirt',[S(440),...balloon(-1,48,70,95,95),S(440,{t:'mud'}),...balloon(-1,48,60,48,36,{t:'mud'})],{startS:140})},
 {id:'C07',name:'Ashen Ring',archetype:'Rough polygon ring',signature:'Five surfaces',
  desc:'An uneven ring of seven straights, each on its own ground: dirt, sand, mud, gravel and stone. Every corner changes the grip under you.',
  build:()=>build('dirt',poly([[0,0],[380,0],[500,150],[370,330],[230,270],[140,400],[-100,290],[-120,110]],[70,62,66,52,50,52,62,58],{edges:{1:{t:'sand'},2:{t:'mud'},3:{t:'gravel'},4:{t:'stone'},5:{t:'sand'},6:{t:'mud'},7:{t:'gravel'}}}),{startS:150})},
 {id:'C08',name:"King's Gauntlet",archetype:'Long run to a gate',signature:'The Gate',
  desc:'The longest straight in the land, lined with arches, runs into the Gate: right, left, right through the old walls. Brake too late and you meet the stone.',
  build:()=>build('stone',[S(500),R(90,54),S(30),L(90,40),S(30),R(90,54,{t:'gravel'}),S(160,{t:'gravel'}),R(90,72),S(200,{t:'dirt'}),L(25,120,{t:'dirt'}),R(25,120,{t:'dirt'}),S(200,{t:'dirt'}),R(90,62,{t:'sand'}),S(120,{t:'sand'}),R(90,62)],{startS:180})},
 {id:'C09',name:'Red Fang',archetype:'Sawtooth',signature:'The Fangs',
  desc:'Two fang hairpins doubled back on themselves, joined by a flat-out kink, and a long diagonal home. The hairpins bunch the field; the kink spreads it out again.',
  build:()=>build('dirt',poly([[0,0],[480,0],[160,150],[520,280],[60,390],[-120,190]],[40,40,44,60,64,60],{edges:{1:{t:'stone'},3:{t:'gravel'}}}),{startS:180})},
 {id:'C10',name:'The Labyrinth',archetype:'Maze with a crossroads',signature:'The Crossroads',
  desc:'Tight walls, a dozen square corners and the Crossroads, where the road runs across itself on the level. Cross traffic does not stop for you.',
  build:()=>build('dirt',poly([[-40,0],[300,0],[300,-100],[210,-100],[210,-190],[110,-190],[110,150],[210,150],[210,250],[-40,250],[-40,150],[-140,150],[-140,0]],[32,32,30,30,30,32,30,30,32,30,30,32,32],{edges:{1:{t:'gravel'},4:{t:'stone'},5:{t:'stone'},8:{t:'sand'}}}),{startS:60})},
 {id:'C11',name:'Stormbreaker',archetype:'Causeway and harbour',signature:'The Breakwater',
  desc:'A long causeway out along the harbour wall, open to the wind, ends at the Breakwater hairpin. The way back threads the docks in quick flicks, then sweeps home.',
  build:()=>build('stone',[S(480),R(150,40),S(120,{t:'gravel'}),L(45,50,{t:'gravel'}),R(90,50,{t:'gravel'}),L(45,50,{t:'gravel'}),S(200,{t:'dirt'}),R(120,100,{t:'dirt'}),S(100),R(90,90)],{startS:200})},
 {id:'C12',name:"Devil's Spine",archetype:'Crests and drops',signature:'The Spine',
  desc:'The road climbs the Spine to a blind crest and drops straight into a hairpin. A second crest on the back straight lifts the beasts light just when you want to turn.',
  build:()=>build('gravel',[S(380,{rise:20}),S(60,{rise:2}),R(120,40,{rise:-4}),S(160,{rise:-10,t:'dirt'}),L(60,70,{t:'dirt'}),R(80,58,{t:'sand'}),S(200,{rise:6,t:'sand'}),S(150,{rise:-14,t:'stone'}),R(130,60,{t:'stone'}),S(140),R(90,66)],{startS:100})},
];
export const arcadeCircuit=id=>ARCADE_CIRCUITS.find(c=>c.id===id)??null;
