import * as DM from './dmath.js';
import {tuneGroup} from '../config/tuning.js';
// Arcade tracks are made of three independent parts, so one layout can serve many
// venues: the SHAPE (the sim's own course geometry, scaled up for arcade speeds),
// the SURFACE of each stretch (dirt, stone, gravel, sand, mud), and the VENUE
// dressing (biome and culture of the nation hosting the race).
import {ovalPresets,circuitCatalog} from '../track/catalog.js';
import {coursePresets,terrainProfiles} from '../track/course.js';
import {SHORT_TRACKS,shortTrackShape,practiceShape} from './short-tracks.js';
import {ARCADE_CIRCUITS,arcadeCircuit} from './circuits.js';
import {RACE_LENGTHS,lapsForLength} from './race-length.js';

// How each surface feels and looks in the arcade race.
export const TERRAIN={
 dirt:{label:'Dirt',grip:1,top:1,rough:0.12,road:['#a5794a','#966a3e'],dust:'#b08a5a'},
 stone:{label:'Stone',grip:1.06,top:1.03,rough:0.03,road:['#a59d8c','#958d7c'],dust:'#c9c2b2'},
 gravel:{label:'Gravel',grip:0.86,top:0.96,rough:0.3,road:['#8d877a','#7c766a'],dust:'#a09a8c'},
 sand:{label:'Sand',grip:0.8,top:0.9,rough:0.4,road:['#d9bd84','#cdae74'],dust:'#e0c792'},
 mud:{label:'Mud',grip:0.72,top:0.86,rough:0.5,road:['#5e4430','#523a28'],dust:'#6b4e36'},
};
tuneGroup('racing','terrain','Track surfaces',TERRAIN,['dirt','stone','gravel','sand','mud'].flatMap(t=>[[t+'.grip',TERRAIN[t].label+': grip',0.3,1.5,0.01],[t+'.top',TERRAIN[t].label+': top speed',0.5,1.3,0.01],[t+'.rough',TERRAIN[t].label+': roughness (extra Wear)',0,1.5,0.01]]));
export const TERRAIN_IDS=Object.keys(TERRAIN);

// A surface patch from the sim (grip, rolling resistance...) maps to its nearest terrain.
export function terrainOf(patch,fallback='dirt'){
 if(typeof patch==='string')return TERRAIN[patch]?patch:fallback;
 if(!patch||typeof patch!=='object')return fallback;
 let best=fallback,bd=Infinity;
 for(const [id,p] of Object.entries(terrainProfiles)){const d=Math.abs((patch.grip??1)-p.grip)+Math.abs((patch.rollingResistance??1)-p.rollingResistance)+Math.abs((patch.roughness??0)-p.roughness);if(d<bd){bd=d;best=id;}}
 return best;
}

// Venue dressing by nation. Biome sets the land and sky; culture sets colours and props.
export const VENUES={
 classic:{label:'Imperial Circus',biome:'plains',banners:['#9e1b1b','#e6dcc4','#1f4fa8','#d8a636'],stone:'#cdbd97',awning:['#a3231c','#1f4fa8'],letter:{font:'Bangers',style:'comic',bg:'#9e1b1b',fg:'#f0c040',edge:'#1a0c08'}},
 N1:{label:'Northreach highlands',biome:'highland',banners:['#233947','#d5a447','#667d75','#8e2b22'],stone:'#9a9488',awning:['#233947','#8e2b22'],letter:{font:'New Rocker',style:'carved',bg:'#5a3b22',fg:'#e6c27a',edge:'#2a180c'}},
 N2:{label:'Frosthall north',biome:'frost',banners:['#2b4f7a','#e8eef2','#9fb8cc','#7a1f2a'],stone:'#c9ced2',awning:['#2b4f7a','#e8eef2'],letter:{font:'Cinzel',w:700,style:'heraldic',bg:'#2b4f7a',fg:'#e8eef2',edge:'#7a1f2a'}},
 N3:{label:'Greenvale meadows',biome:'meadow',banners:['#3f6b2a','#e1b653','#b8562e','#efe2c4'],stone:'#c8b58c',awning:['#3f6b2a','#e1b653'],letter:{font:'Uncial Antiqua',style:'painted',bg:'#3f6b2a',fg:'#f4e2a8',edge:'#b8562e'}},
 N4:{label:'Ironhold mountains',biome:'mountain',banners:['#274e43','#d8b865','#68774b','#3a3a3a'],stone:'#6f6a64',awning:['#3a3a3a','#d8b865'],letter:{font:'Germania One',style:'carved',bg:'#3a3a3a',fg:'#d8b865',edge:'#120d0a'}},
 N5:{label:'Sundaran coast',biome:'coast',banners:['#135963','#e1b653','#d27747','#f4efe2'],stone:'#efe6d2',awning:['#135963','#d27747'],letter:{font:'Cinzel Decorative',w:700,style:'gilded',bg:'#135963',fg:'#f2cf6a',edge:'#5a3a10'}},
 N6:{label:'Karthen steppe',biome:'steppe',banners:['#8a3b1e','#d8a24a','#4a3a2a','#c9b98a'],stone:'#a8936a',awning:['#8a3b1e','#d8a24a'],letter:{font:'Metal Mania',style:'painted',bg:'#c9b98a',fg:'#8a3b1e',edge:'#2a1a10'}},
 N7:{label:'Velmora plains',biome:'plains',banners:['#493e5d','#c99751','#527478','#e6dcc4'],stone:'#d6c8a6',awning:['#493e5d','#c99751'],letter:{font:'Marcellus SC',style:'bronze',bg:'#493e5d',fg:'#d9a35a',edge:'#22182c'}},
 N8:{label:'Zarashi desert',biome:'desert',banners:['#664e37','#e6cb79','#4f7b7a','#a3231c'],stone:'#d9b98a',awning:['#664e37','#4f7b7a'],letter:{font:'Almendra',w:700,style:'gilded',bg:'#4f7b7a',fg:'#f0d78a',edge:'#2c2416'}},
};
for(const [k,v] of Object.entries(VENUES))v.id=k;
export const BIOMES={
 plains:{ground:'#9b8a52',verge:'#7f8a45',sky:['#3f74c4','#9cc2ea','#ead9b4'],fog:'#d9c6a0',hills:['#8a7d6b','#7a7060','#9b8d74'],snow:true,trees:'cypress'},
 highland:{ground:'#6f7d4e',verge:'#5e6e40',sky:['#4a6a8e','#a9bccc','#d8dcd6'],fog:'#c4ccc8',hills:['#6c6f66','#5d6058','#7a7b70'],snow:true,trees:'pine'},
 frost:{ground:'#dfe5e8',verge:'#c9d2d6',sky:['#5a7896','#b8c8d6','#e8eef2'],fog:'#dfe6ea',hills:['#9aa4ac','#8a949c','#b4bcc2'],snow:true,trees:'snowpine'},
 meadow:{ground:'#6f9a44',verge:'#5f8a3a',sky:['#3c78c8','#a2c8ec','#e2ecd6'],fog:'#cfe0c8',hills:['#5d7e40','#6b8c48','#4f6e38'],snow:false,trees:'oak'},
 mountain:{ground:'#6b6458',verge:'#5c564c',sky:['#4f5f74','#9aa6b2','#c8c4ba'],fog:'#b4b0a6',hills:['#4e4a46','#5a5650','#3e3c3a'],snow:true,trees:'pine'},
 coast:{ground:'#b9a878',verge:'#8fa058',sky:['#2f7ac8','#8ec4f0','#f0e6cc'],fog:'#d8e2e0',hills:['#8a8a6e','#9a9878','#7a7a62'],snow:false,trees:'palm',sea:'#2f6f8e'},
 steppe:{ground:'#b5a46a',verge:'#a39458',sky:['#4a80c8','#b0cce8','#efe0b8'],fog:'#e0d2a8',hills:['#9a8a62','#8a7c58','#a8986c'],snow:false,trees:'shrub'},
 cavern:{ground:'#3e3430',verge:'#342c28',sky:['#080404','#1a0a06','#3a1408'],fog:'#3a160c',hills:['#2e2a28','#3a3430','#262220'],snow:false,trees:null,cavern:true},
 desert:{ground:'#d9b47a',verge:'#cfa86c',sky:['#3d7ac0','#a8cce8','#f6dfae'],fog:'#efd8a8',hills:['#c99a5e','#b8874e','#d8a86a'],snow:false,trees:'palm',dunes:true},
};

const SCALE_MIN=2.2,SCALE_MAX=3,ARC_MIN=50;
const STRAIGHT_MIN=30,LONG_KEEP=0.55,LONG_CAP=520,SHORT_KEEP=0.4,OVAL_CAP=420;
// squeezed straight lengths (arcade units); strength 0 keeps the sim's lengths
function squeeze(lens,shape,strength){
 const LK=shape.tight?0.28:LONG_KEEP,LC=shape.tight?230:LONG_CAP,SK=shape.tight?0.1:SHORT_KEEP;
 const st=shape.pieces.map((p,i)=>p.turn?null:i).filter(i=>i!==null).sort((a,b)=>lens[b]-lens[a]);
 const long=new Set(st.slice(0,2));
 return lens.map((l,i)=>{
  if(shape.pieces[i].turn)return l;
  const t=shape.kind==='Oval'?Math.min(l,OVAL_CAP):long.has(i)?Math.min(l*LK,LC):STRAIGHT_MIN+Math.max(0,l-STRAIGHT_MIN)*SK;
  return l+(Math.max(Math.min(l,STRAIGHT_MIN),t)-l)*strength;
 });
}
const deg=x=>x*Math.PI/180;

// Shorter arcade circuits (Mack 2026-11-29): laps of about 35 to 45 s. Each circuit keeps
// its name, its surfaces and the character of its bends, but loses detours: runs of bends
// that turn back on themselves (an S, or a bay out and back) are cut out one at a time,
// biggest saving first, as long as the loop still closes without crossing itself.
const LAP_TARGET=[36,45],RALLY_KEEP=0.7;
// a lap's length in seconds at race pace (about 36 u/s on straights, bends at their grip limit)
export const lapEstimate=path=>path.segs.reduce((t,g)=>t+(g.s0>=(path.closed?Infinity:path.LEN-320)?0:g.k?g.len/Math.min(38,Math.sqrt(15.6/Math.abs(g.k))):g.len/36),0);
function trimCircuit(shape,width){
 let pieces=shape.pieces,best=buildPath({...shape,trimmed:true,tight:true},width),est=lapEstimate(best);
 const bends=pieces.filter(p=>p.turn).length,mid=(LAP_TARGET[0]+LAP_TARGET[1])/2;
 for(let round=0;round<8&&est>LAP_TARGET[1];round++){
  const turns=pieces.map((p,i)=>p.turn?i:-1).filter(i=>i>=0),floor=Math.max(5,Math.round(bends*(est>48?0.55:0.7)));
  let pick=null;
  for(let a=0;a<turns.length;a++)for(let b=a+1;b<Math.min(turns.length,a+4);b++){
   const i=turns[a],j=turns[b],n=b-a+1;let net=0;for(let k=i;k<=j;k++)net+=pieces[k].turn;
   if(Math.abs(net)>0.36||turns.length-n<floor)continue;
   const cut=pieces.slice(i,j+1),rest=pieces.slice(0,i).concat(pieces.slice(j+1));
   // the next bend takes up any small difference in angle, so the loop still turns a full circle
   if(Math.abs(net)>1e-6){const q=rest.findIndex((p,k)=>k>=i&&p.turn),m=q>=0?q:rest.findIndex(p=>p.turn),p=rest[m],t=p.turn+net;if(Math.sign(t)!==Math.sign(p.turn))continue;rest[m]={...p,turn:t,len:p.len*t/p.turn};}
   // keep every surface the course had: a surface only the cut stretch carried moves to the next straight
   const left=new Set(rest.map(p=>p.terrain)),lost=cut.map(p=>p.terrain).find(t=>!left.has(t));
   if(lost){const q=rest.findIndex((p,k)=>k>=i&&!p.turn);if(q>=0)rest[q]={...rest[q],terrain:lost};else continue;}
   const path=buildPath({...shape,pieces:rest,trimmed:true,tight:true},width),e=lapEstimate(path);
   if(!(path.squeeze>0)||e>=est-1||e<LAP_TARGET[0]-1)continue;
   // smallest cut first (an S before a whole bay), then whichever lands nearest the target
   const score=n*1000+Math.abs(e-mid);
   if(!pick||score<pick.score)pick={score,rest,path,e};
  }
  if(!pick)break;
  pieces=pick.rest;best=pick.path;est=pick.e;
 }
 return {...shape,pieces,trimmed:true,tight:true};
}

// Shape pieces from the career setup: [{len, turn (radians, + = left), terrain}] in sim metres.
function ovalPieces(setup,surfaces){
 const preset=typeof setup?.course==='string'?ovalPresets[setup.course]:null,o={...preset?.overrides,...setup?.overrides};
 const L=Number(o.straightLength)||160,R=(Number(o.innerRadius)||35)+6;
 const t=id=>terrainOf(surfaces?.[id],'dirt');
 return {kind:'Oval',name:preset?.name??'Oval',closed:true,compress:true,pieces:[{len:L,turn:0,terrain:t('north')},{len:Math.PI*R,turn:Math.PI,terrain:t('east')},{len:L,turn:0,terrain:t('south')},{len:Math.PI*R,turn:Math.PI,terrain:t('west')}]};
}
function coursePieces(def,surfaces){
 // sim turns are positive to the right
 return {kind:def.kind==='Circuit'?'Circuit':'Rally',name:def.name,seed:def.seed??def.id??def.name,closed:!!def.closed,compress:true,pieces:def.segments.map(s=>({len:s.length,turn:-deg(s.turn),terrain:terrainOf(surfaces?.[s.id]??s.surface,s.terrain&&TERRAIN[s.terrain]?s.terrain:'dirt'),...(Number.isFinite(s.rise)?{rise:s.rise}:{}),...(Number.isFinite(s.bank)?{bank:s.bank}:{})}))};
}
// The arcade circuits (C01 to C12) are authored in circuits.js. The career's surfaces carry over:
// one surface for the whole course (a Series' nation terrain), or the career's own mix of surfaces
// laid over the circuit's surface changes in order.
function circuitShape(c,surfaces){
 const sh=c.build(),all=surfaces?.all;
 let map=null;
 if(typeof all==='string'&&TERRAIN[all])map=()=>all;
 else if(surfaces&&typeof surfaces==='object'){
  const theirs=[...new Set(Object.values(surfaces).map(v=>terrainOf(v,null)).filter(Boolean))];
  if(theirs.length){const ours=[...new Set(sh.pieces.map(p=>p.terrain))];map=t=>theirs[ours.indexOf(t)%theirs.length];}
 }
 if(map)sh.pieces=sh.pieces.map(p=>({...p,terrain:map(p.terrain)}));
 return {...sh,name:c.name,id:c.id};
}
// A course run the other way round (Mack 2026-12-10): the same road driven in reverse, so the
// pieces come in the opposite order, every bend turns the other way and every climb is a descent.
// The start stays on the same stretch of road, facing the other way.
export function reverseShape(shape){
 if(!shape?.closed||shape.kind==='Joust'||shape.reversed)return shape;
 let pieces=shape.pieces.slice().reverse().map(p=>({...p,turn:p.turn?-p.turn:0,...(p.rise?{rise:-p.rise}:{})}));
 let startS=shape.startS;
 if(shape.scale===1){const total=pieces.reduce((t,p)=>t+p.len,0);startS=total-(startS??shape.pieces[0].len/2);}
 else{const i=pieces.findIndex(p=>!p.turn);if(i>0)pieces=pieces.slice(i).concat(pieces.slice(0,i));startS=undefined;}
 return {...shape,pieces,startS,reversed:true,name:shape.name?shape.name+' (Reverse)':shape.name};
}
export function shapeFromSetup(setup){
 const sh=forwardShape(setup);
 return setup?.reverse?reverseShape(sh):sh;
}
function forwardShape(setup){
 let course=setup?.course;
 {const c=arcadeCircuit(typeof course==='string'?course:course?.id);if(c)return circuitShape(c,setup?.surfaces);}
 if(isJoustSetup(setup)){const segs=course?.segments??[];return joustShape(terrainOf(setup.surfaces?.[segs[0]?.id]??segs[0]?.surface,segs[0]?.terrain&&TERRAIN[segs[0].terrain]?segs[0].terrain:'dirt'));}
 if(course==='practice')return practiceShape(setup.surfaces?.all);
 if(typeof course==='string'&&course.startsWith('st-')){const sh=shortTrackShape(course,setup.surfaces?.all);if(sh)return sh;}
 if(typeof course==='string'){if(ovalPresets[course])return ovalPieces(setup,setup.surfaces);course=circuitCatalog[course]??coursePresets[course]??null;}
 if(course&&typeof course==='object'&&Array.isArray(course.segments)){const sh=coursePieces(course,setup.surfaces);if(Number.isFinite(setup.hills))sh.hills=setup.hills;if(setup.name)sh.name=setup.name;return sh;}
 return ovalPieces(setup,setup?.surfaces);
}

const QN=v=>typeof v==='number'&&Number.isFinite(v)?Math.round(v*1e9)/1e9:v;
// a bend keeps its radius exactly (turn and radius rounded, the length follows)
function qPiece(p){const q={...p};if(typeof p.turn==='number'&&p.turn&&p.len){const t=QN(p.turn),r=QN(p.len/Math.abs(p.turn));q.turn=t;q.len=r*Math.abs(t);}else q.len=QN(p.len);if('rise' in p)q.rise=QN(p.rise);if('bank' in p)q.bank=QN(p.bank);return q;}
// Turns pieces into a path: tp(s) gives position, tangent, left normal and signed
// curvature (+ bends left). Lengths are scaled so the tightest bend stays raceable.
export function buildPath(shape,width=26){
 // course geometry made elsewhere (track/course.js, the career) went through the engine's own trig:
 // rounded to a nanometre here so every JS engine lays out the same path (see dmath.js)
 if(!shape.quantized)shape={...shape,quantized:true,pieces:shape.pieces.map(qPiece)};
 if(shape.compress&&shape.closed&&shape.kind==='Circuit'&&!shape.trimmed)shape=trimCircuit(shape,width);
 if(shape.compress&&!shape.closed&&shape.kind==='Rally'&&!shape.trimmed)shape={...shape,trimmed:true,pieces:shape.pieces.map(p=>p.turn?p:{...p,len:p.len*RALLY_KEEP})};
 const arcs=shape.pieces.filter(p=>p.turn).map(p=>p.len/Math.abs(p.turn));
 const minR=arcs.length?Math.min(...arcs):Infinity;
 const S=shape.scale??Math.min(SCALE_MAX,Math.max(SCALE_MIN,ARC_MIN/minR));
 const closed=!!shape.closed;
 const lay=lens=>{const segs=[];let x=0,z=0,h=0,s=0;
  shape.pieces.forEach((p,i)=>{const len=lens[i],k=p.turn?p.turn/len:0,seg={s0:s,len,k,x,z,h,terrain:p.terrain,rise:p.rise||0,bank:p.bank||0,bridge:!!p.bridge,foot:!!p.foot};segs.push(seg);const e=at(seg,len);x=e.x;z=e.z;h=e.h;s+=len;});
 // corner size (Mack 2026-12-05, item 47): the total turn of each run of same-way pieces, so a U-turn split in two still counts as one
 for(let i=0;i<segs.length;){if(!segs[i].k){i++;continue;}let j=i,t=0;while(j<segs.length&&segs[j].k&&Math.sign(segs[j].k)===Math.sign(segs[i].k)){t+=Math.abs(segs[j].k*segs[j].len);j++;}for(let m=i;m<j;m++)segs[m].corner=t;i=j;}
  return {segs,x,z,LEN:s};};
 // tight (short arcade) layouts also ease the widest sweepers in a little
 const base=shape.pieces.map(p=>{const l=p.len*S;if(!shape.tight||!p.turn)return l;const R=l/Math.abs(p.turn);return R>90?(90+(R-90)*0.55)*Math.abs(p.turn):l;});
 let laid=lay(base);
 // Arcade tracks are shorter than the sim's: straights are squeezed (the two
 // longest keep more of their length for variety) and, on closed tracks, the
 // straights are nudged by the smallest amounts that close the loop again.
 if(shape.compress){
  for(const strength of [1,0.7,0.4]){
   const lens=squeeze(base,shape,strength);
   const t=closed?closeLoop(lens):lay(lens);
   if(t&&!overlaps(t)){laid=t;laid.strength=strength;break;}
  }
 }
 function closeLoop(lens){
  lens=[...lens];const idx=shape.pieces.map((p,i)=>p.turn?-1:i).filter(i=>i>=0);
  let free=new Set(idx),t=lay(lens);
  for(let iter=0;iter<8&&DM.hypot(t.x,t.z)>0.01;iter++){
   // end point is linear in the straight lengths: e = A + sum l_i u_i
   let a=0,b=0,c=0;const us=[];
   for(const i of free){const h=t.segs[i].h,ux=DM.cos(h),uz=DM.sin(h);us.push([i,ux,uz]);a+=ux*ux;b+=ux*uz;c+=uz*uz;}
   const det=a*c-b*b;if(Math.abs(det)<1e-6)return null;
   const wx=(c*-t.x-b*-t.z)/det,wz=(a*-t.z-b*-t.x)/det;
   for(const [i,ux,uz] of us){lens[i]+=ux*wx+uz*wz;if(lens[i]<STRAIGHT_MIN){lens[i]=STRAIGHT_MIN;free.delete(i);}}
   t=lay(lens);
  }
  return DM.hypot(t.x,t.z)<0.5?t:null;
 }
 function overlaps(t){
  // any two parts of the track, far apart along it, closer than a road and a verge
  const pts=[];for(const g of t.segs)for(let u=0;u<g.len;u+=6){const p=at(g,u);pts.push(p.x,p.z,g.s0+u);}
  const cell=50,grid=new Map(),need=width+16;
  for(let i=0;i<pts.length;i+=3){const k=Math.floor(pts[i]/cell)+','+Math.floor(pts[i+1]/cell);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);}
  for(let i=0;i<pts.length;i+=3){const cx=Math.floor(pts[i]/cell),cz=Math.floor(pts[i+1]/cell);
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const j of grid.get((cx+a)+','+(cz+b))??[]){
    let ds=Math.abs(pts[i+2]-pts[j+2]);if(closed)ds=Math.min(ds,t.LEN-ds);
    if(ds>need*3&&DM.hypot(pts[i]-pts[j],pts[i+1]-pts[j+1])<need)return true;}}
  return false;
 }
 const segs=laid.segs,RACE_LEN=laid.LEN;
 // rally runout (Mack 2026-11-29): open tracks carry on past the finish, so the
 // race ends well before the road does
 const RUNOUT=closed||shape.kind==='Joust'?0:320;
 if(RUNOUT){const g=segs.at(-1),e=at(g,g.len);segs.push({s0:RACE_LEN,len:RUNOUT,k:0,x:e.x,z:e.z,h:e.h,terrain:g.terrain,rise:0,bank:0,bridge:false,foot:false});}
 const LEN=RACE_LEN+RUNOUT;
 function at(g,u){
  if(!g.k)return {x:g.x+DM.cos(g.h)*u,z:g.z+DM.sin(g.h)*u,h:g.h};
  const h2=g.h-g.k*u; // heading turns toward the left normal for k > 0
  return {x:g.x-(DM.sin(h2)-DM.sin(g.h))/g.k,z:g.z+(DM.cos(h2)-DM.cos(g.h))/g.k,h:h2};
 }
 function find(s){let lo=0,hi=segs.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(segs[m].s0<=s)lo=m;else hi=m-1;}return segs[lo];}
 function tp(s){
  let g,u;
  if(closed){s=((s%LEN)+LEN)%LEN;g=find(s);u=s-g.s0;}
  else if(s<0){g=segs[0];u=s;}
  else if(s>LEN){g=segs.at(-1);u=s-g.s0;if(g.k){const e=at(g,g.len);g={x:e.x,z:e.z,h:e.h,k:0,s0:LEN,terrain:g.terrain};u=s-LEN;}}
  else{g=find(s);u=s-g.s0;}
  const p=at(g,u),tx=DM.cos(p.h),tz=DM.sin(p.h),e=ht(s);
  return {x:p.x,z:p.z,tx,tz,nx:tz,nz:-tx,k:(u<0||u>g.len)?0:g.k,ta:(u<0||u>g.len)?0:g.corner||0,terrain:g.terrain,y:e.y,b:e.b,gy:e.gy,cy:e.cy};
 }
 // height along the track (Mack 2026-11-30): y(s) for hills and ramps, b(s) the road's
 // sideways tilt on banked bends (dy per unit across, + = left side higher). The road
 // pivots on its inside edge, so the outside rises. Flat tracks skip all of it.
 const PROF=profile(shape,segs,LEN,closed,shape.startS??(closed?segs[0].len/2:40),width);
 const ZERO={y:0,b:0,gy:0,cy:0};
 function ht(s){
  if(!PROF)return ZERO;
  const {Y,B,G,C,step,n}=PROF;
  let f=s/step;if(closed)f=((f%n)+n)%n;else f=Math.max(0,Math.min(n-1.001,f));
  const i=Math.floor(f),j=closed?(i+1)%n:i+1,t=f-i,L=(A)=>A[i]+(A[j]-A[i])*t;
  return {y:L(Y),b:L(B),gy:L(G),cy:L(C)};
 }
 const HALFW=width/2;
 function yAt(s,d=0){if(!PROF)return 0;const e=ht(s);return e.y+(e.b?Math.max(0,Math.abs(e.b)*(HALFW+Math.sign(e.b)*d)):0);}
 // centre-line samples for scenery clearance and the minimap
 const samples=[],sampleS=[];for(let q=0;q<=LEN;q+=4){const p=tp(q);samples.push(p.x,p.z);sampleS.push(q);}
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(let i=0;i<samples.length;i+=2){minX=Math.min(minX,samples[i]);maxX=Math.max(maxX,samples[i]);minZ=Math.min(minZ,samples[i+1]);maxZ=Math.max(maxZ,samples[i+1]);}
 const cell=40,grid=new Map();
 for(let i=0;i<samples.length;i+=2){const key=Math.floor(samples[i]/cell)+','+Math.floor(samples[i+1]/cell);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(samples[i],samples[i+1],i>>1);}
 // distance from a point to the nearest centre line (good to about 2 units)
 function clearance(px,pz,limit=200){
  const r=Math.ceil(limit/cell),cx=Math.floor(px/cell),cz=Math.floor(pz/cell);let best=Infinity;
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){const list=grid.get((cx+i)+','+(cz+j));if(!list)continue;for(let n=0;n<list.length;n+=3){const d=DM.hypot(list[n]-px,list[n+1]-pz);if(d<best)best=d;}}
  return best;
 }
 // the nearest point on the centre line: s along it and d across (+ = left)
 function locate(px,pz,limit=120){
  const r=Math.ceil(limit/cell),cx=Math.floor(px/cell),cz=Math.floor(pz/cell);let best=Infinity,bi=-1;
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){const list=grid.get((cx+i)+','+(cz+j));if(!list)continue;for(let n=0;n<list.length;n+=3){const d=(list[n]-px)**2+(list[n+1]-pz)**2;if(d<best){best=d;bi=list[n+2];}}}
  if(bi<0)return null;
  const p=tp(sampleS[bi]),ds=(px-p.x)*p.tx+(pz-p.z)*p.tz,q=tp(sampleS[bi]+ds);
  return {s:sampleS[bi]+ds,d:(px-q.x)*q.nx+(pz-q.z)*q.nz,dist:Math.sqrt(best)};
 }
 // height of the road surface under a world point, or of the nearest road (0 on flat tracks)
 function surfY(px,pz){if(!PROF)return 0;const l=locate(px,pz);return l?yAt(l.s,Math.max(-HALFW-9,Math.min(HALFW+9,l.d))):PROF.mean;}
 // ground height beside the track: the lowest road within reach of the verge (so an
 // overpass stands clear of the road beneath it), easing to the course's mean height far off
 function groundBase(px,pz){
  if(!PROF)return {y:0,c:Infinity};
  const reach=HALFW+16,r=Math.ceil(240/cell),cx=Math.floor(px/cell),cz=Math.floor(pz/cell);let best=Infinity,bi=-1,lo=Infinity;
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){const list=grid.get((cx+i)+','+(cz+j));if(!list)continue;for(let n=0;n<list.length;n+=3){const d=DM.hypot(list[n]-px,list[n+1]-pz);if(d<best){best=d;bi=list[n+2];}if(d<reach){const p=tp(sampleS[list[n+2]]),dd=(px-p.x)*p.nx+(pz-p.z)*p.nz;if(Math.abs((px-p.x)*p.tx+(pz-p.z)*p.tz)>2.5)continue;lo=Math.min(lo,yAt(sampleS[list[n+2]],Math.max(-HALFW,Math.min(HALFW,dd))));}}}
  if(bi<0)return {y:PROF.mean,c:Infinity};
  const near=lo<Infinity?lo:yAt(sampleS[bi],0),w=Math.max(0,Math.min(1,(best-reach)/200)),sm=w*w*(3-2*w);
  return {y:near+(PROF.mean-near)*sm,c:best};
 }
 // the longest straights, for stands and the start
 // where the road runs across itself (Mack 2026-12-10): s1 < s2 along the lap, the crossing angle,
 // and level (true when the two roads meet on the flat, so cross traffic can collide; false for a bridge)
 const crossings=closed?findCrossings():[];
 function findCrossings(){
  const out=[],n=samples.length/2,seen=(a,b)=>out.some(c=>Math.abs(c.s1-a)<30&&Math.abs(c.s2-b)<30);
  for(let i=0;i<n;i++){const i2=(i+1)%n,ax=samples[2*i],az=samples[2*i+1],bx=samples[2*i2],bz=samples[2*i2+1];
   const cx=Math.floor(ax/cell),cz=Math.floor(az/cell);
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const list=grid.get((cx+a)+','+(cz+b));if(!list)continue;
    for(let m=0;m<list.length;m+=3){const j=list[m+2];if(j<=i+1)continue;const j2=(j+1)%n;
     const ds=sampleS[j]-sampleS[i];if(Math.min(ds,LEN-ds)<width*3)continue;
     const px=samples[2*j],pz=samples[2*j+1],qx=samples[2*j2],qz=samples[2*j2+1];
     const rx=bx-ax,rz=bz-az,ux=qx-px,uz=qz-pz,den=rx*uz-rz*ux;if(Math.abs(den)<1e-9)continue;
     const t=((px-ax)*uz-(pz-az)*ux)/den,u=((px-ax)*rz-(pz-az)*rx)/den;
     if(t<0||t>=1||u<0||u>=1)continue;
     const s1=sampleS[i]+t*(sampleS[i2]-sampleS[i]||4),s2=sampleS[j]+u*(sampleS[j2]-sampleS[j]||4);
     if(seen(s1,s2))continue;
     const A=tp(s1),B=tp(s2),cos=Math.abs(A.tx*B.tx+A.tz*B.tz);
     out.push({s1,s2,x:ax+t*rx,z:az+t*rz,angle:Math.acos(Math.min(1,cos)),level:Math.abs(yAt(s1,0)-yAt(s2,0))<3});}}}
  return out;
 }
 const straights=segs.filter(g=>!g.k).sort((a,b)=>b.len-a.len);
 const totalTurn=shape.pieces.reduce((t,p)=>t+p.turn,0);
 const startS=shape.startS??(closed?segs[0].len/2:40);
 return {LEN,closed,scale:S,width,segs,tp,yAt,surfY,groundBase,locate,hilly:!!PROF,samples,bounds:{minX,maxX,minZ,maxZ},clearance,straights,crossings,reversed:!!shape.reversed,
  outside:totalTurn>=0?-1:1, // the side away from the infield on a closed track
  squeeze:laid.strength??0,START_S:startS,LAP:closed?LEN:Math.max(200,RACE_LEN-startS-30),kind:shape.kind,name:shape.name};
}

// A seeded random number source, so a route's hills are the same every time.
function seeded(seed){let h=2166136261;for(const c of String(seed??'route'))h=Math.imul(h^c.charCodeAt(0),16777619);return ()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);h^=h>>>16;return (h>>>0)/4294967296;};}
// The height profile of a track, sampled every 2 units: Y (height), B (sideways tilt),
// G (slope, dy/ds) and C (dip or crest, d2y/ds2). Pieces can rise or fall (rise, in
// units over the piece), be banked (bank, the tilt on a bend) or be a bridge.
// Rallies with no heights of their own get gentle rolling hills from their seed
// (Mack 2026-11-30), with the start grid kept level.
export const RALLY_HILLS=3.2;
function profile(shape,segs,LEN,closed,startS,width){
 const rises=segs.some(g=>g.rise),banks=segs.some(g=>g.bank);
 const hills=shape.flat?0:shape.hills!=null?shape.hills:(!rises&&!closed&&shape.kind==='Rally'&&shape.compress)?RALLY_HILLS:0;
 if(!rises&&!banks&&!hills)return null;
 const step=2,n=Math.max(4,Math.round(LEN/step))+(closed?0:1),st=closed?LEN/n:step;
 const Y=new Float32Array(n),B=new Float32Array(n);
 const find=s=>{let g=segs[0];for(const x of segs)if(x.s0<=s)g=x;return g;};
 // ramps: each piece's rise eases in and out over its length
 let base=0;const starts=segs.map(g=>{const b=base;base+=g.rise;return b;}),total=base;
 for(let i=0;i<n;i++){const s=i*st,gi=segs.indexOf(find(s)),g=segs[gi],u=Math.max(0,Math.min(1,(s-g.s0)/g.len)),e=u*u*(3-2*u);
  Y[i]=starts[gi]+g.rise*e-(closed?total*s/LEN:0);
  B[i]=g.k&&g.bank?-Math.sign(g.k)*g.bank:0;}
 if(hills){
  const rnd=seeded(shape.seed??shape.name),waves=[[380,0.55],[210,0.3],[120,0.15]].map(([l,a])=>{const len=l*(0.8+rnd()*0.4),m=closed?Math.max(1,Math.round(LEN/len)):0;return {f:2*Math.PI/(closed?LEN/m:len),a:a*hills*(0.8+rnd()*0.4),ph:rnd()*Math.PI*2};});
  for(let i=0;i<n;i++){const s=i*st;let h=0;for(const w of waves)h+=DM.sin(s*w.f+w.ph)*w.a;
   // level ground on the start grid, rising in after it
   const env=closed?1:(()=>{const t=Math.max(0,Math.min(1,(s-startS-30)/120));return t*t*(3-2*t);})();
   const at0=closed?0:waves.reduce((t,w)=>t+DM.sin(startS*w.f+w.ph)*w.a,0);
   Y[i]+=(h-at0)*env;}
 }
 // smooth kinks away (heights over about 12 units, banking over about 24)
 const blur=(A,r)=>{const out=new Float32Array(n);for(let i=0;i<n;i++){let t=0,c=0;for(let k=-r;k<=r;k++){let j=i+k;if(closed)j=(j+n)%n;else if(j<0||j>=n)continue;t+=A[j];c++;}out[i]=t/c;}return out;};
 let Ys=blur(blur(Y,3),3),Bs=blur(blur(B,6),6);
 const G=new Float32Array(n),C=new Float32Array(n);
 for(let i=0;i<n;i++){const a=closed?(i-1+n)%n:Math.max(0,i-1),b=closed?(i+1)%n:Math.min(n-1,i+1),h=(b-a)*st||1;G[i]=(Ys[b]-Ys[a])/h;C[i]=(Ys[b]-2*Ys[i]+Ys[a])/((h/2)**2);}
 let mean=0;for(let i=0;i<n;i++)mean+=Ys[i];mean/=n;
 return {Y:Ys,B:Bs,G,C,step:st,n,mean};
}

// Jousting lists for the live race: two long straights side by side with a low
// partition between them, joined at each end by a balloon loop. The two turnouts
// run the loop half a lap apart and meet head-on across the partition.
export const JOUST_SEP=27; // centre line to centre line across the partition
export function joustShape(terrain='dirt',L=520,R=34){
 // solve the balloon's opening angle so the straights come back JOUST_SEP apart
 const sep=t=>{const p=buildPath({closed:false,scale:1,pieces:[{len:R*t,turn:-t},{len:R*(Math.PI+2*t),turn:Math.PI+2*t},{len:R*t,turn:-t}]},26),e=p.tp(p.LEN);return Math.abs(e.z);};
 let lo=0,hi=1.4;for(let i=0;i<50;i++){const m=(lo+hi)/2;if(sep(m)>JOUST_SEP)lo=m;else hi=m;}
 const t=(lo+hi)/2,bulb=[{len:R*t,turn:-t,terrain},{len:R*(Math.PI+2*t),turn:Math.PI+2*t,terrain},{len:R*t,turn:-t,terrain}];
 return {kind:'Joust',name:'Jousting Lists',closed:true,scale:1,startS:60,pieces:[{len:L,turn:0,terrain},...bulb,{len:L,turn:0,terrain},...bulb.map(x=>({...x}))]};
}
export const isJoustSetup=setup=>String((typeof setup?.course==='string'?setup.course:setup?.course?.id)??'').startsWith('joust-');

// Laps for an arcade race: open tracks are run once. Closed tracks run as many laps as fit the
// race's length bracket (Mack 2026-12-10: the target is the whole race's time, not the lap's): Short,
// Medium, Long or Epic (race-length.js). Circuits run at most 8 laps; short circuits and ovals as many
// as the time needs. With no bracket, ovals keep the career's laps and circuits run a Short race.
export function arcadeLapsFor(setup,shape,path=buildPath(shape),length=setup?.length){
 if(!shape.closed)return 1;
 const laps=Number(setup?.overrides?.laps);
 if(!RACE_LENGTHS[length]&&shape.kind==='Oval')return Number.isInteger(laps)?Math.max(1,Math.min(5,laps)):3;
 return lapsForLength(lapEstimate(path),RACE_LENGTHS[length]?length:'short',isLongCircuit(shape));
}
// circuits (the 12 authored ones and any sim circuit) are capped at 8 laps; short circuits, ovals and the Practice Track are not
export const isLongCircuit=shape=>!!arcadeCircuit(shape?.id)||(shape?.kind==='Circuit'&&!!shape?.compress);

// Shapes offered on the race test page.
export const TEST_SHAPES=[
 {id:'joust',label:'Jousting Lists (1 rival)'},
 ...Object.values(ovalPresets).map(o=>({id:o.id,label:o.name})),
 ...ARCADE_CIRCUITS.map(c=>({id:c.id,label:c.name})),
 ...SHORT_TRACKS.map(t=>({id:t.id,label:t.name+' (new)'})),
 {id:'practice',label:'Practice Track (solo dirt oval)'},
 {id:'mixed-rally',label:'Mixed-Terrain Rally'},{id:'technical-rally',label:'Technical Rally'},{id:'hill-rally',label:'Hill Country Rally (steeper hills)'},{id:'drag',label:'Drag Strip'},
];
export function testSetup(shapeId,terrain){
 if(shapeId==='joust'){const shape={id:'joust-test',segments:[{id:'straight-0',terrain:terrain||'dirt'}]};return {course:shape,surfaces:{}};}
 if(shapeId==='practice')return {course:'practice',surfaces:terrain?{all:terrain}:{}};
 if(shapeId.startsWith('st-')||arcadeCircuit(shapeId))return {course:shapeId,surfaces:terrain?{all:terrain}:{}};
 if(shapeId==='hill-rally'){const def=coursePresets['mixed-rally'];return {course:{...def,id:'hill-rally',name:'Hill Country Rally'},hills:RALLY_HILLS*2,name:'Hill Country Rally',surfaces:terrain?Object.fromEntries(def.segments.map(x=>[x.id,terrain])):{}};}
 if(shapeId==='drag'){const seg=(id,next)=>({id,length:300,tiles:38,turn:0,terrain:'dirt',next});return {course:{id:'drag',name:'Drag Strip',kind:'Rally',closed:false,segments:[seg('sector-0','sector-1'),seg('sector-1',null)]},surfaces:terrain?{'sector-0':terrain,'sector-1':terrain}:{}};}
 const setup={course:shapeId,surfaces:{}};
 if(terrain){const shape=shapeFromSetup(setup);const ids=ovalPresets[shapeId]?['north','east','south','west']:(circuitCatalog[shapeId]??coursePresets[shapeId]).segments.map(s=>s.id);for(const id of ids)setup.surfaces[id]=terrain;void shape;}
 return setup;
}
