// Arcade tracks are made of three independent parts, so one layout can serve many
// venues: the SHAPE (the sim's own course geometry, scaled up for arcade speeds),
// the SURFACE of each stretch (dirt, stone, gravel, sand, mud), and the VENUE
// dressing (biome and culture of the nation hosting the race).
import {ovalPresets,circuitCatalog} from '../track/catalog.js';
import {coursePresets,terrainProfiles} from '../track/course.js';

// How each surface feels and looks in the arcade race.
export const TERRAIN={
 dirt:{label:'Dirt',grip:1,top:1,rough:0.12,road:['#a5794a','#966a3e'],dust:'#b08a5a'},
 stone:{label:'Stone',grip:1.06,top:1.03,rough:0.03,road:['#a59d8c','#958d7c'],dust:'#c9c2b2'},
 gravel:{label:'Gravel',grip:0.86,top:0.96,rough:0.3,road:['#8d877a','#7c766a'],dust:'#a09a8c'},
 sand:{label:'Sand',grip:0.8,top:0.9,rough:0.4,road:['#d9bd84','#cdae74'],dust:'#e0c792'},
 mud:{label:'Mud',grip:0.72,top:0.86,rough:0.5,road:['#5e4430','#523a28'],dust:'#6b4e36'},
};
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
 return {kind:def.kind==='Circuit'?'Circuit':'Rally',name:def.name,closed:!!def.closed,compress:true,pieces:def.segments.map(s=>({len:s.length,turn:-deg(s.turn),terrain:terrainOf(surfaces?.[s.id]??s.surface,s.terrain&&TERRAIN[s.terrain]?s.terrain:'dirt')}))};
}
export function shapeFromSetup(setup){
 let course=setup?.course;
 if(isJoustSetup(setup)){const segs=course?.segments??[];return joustShape(terrainOf(setup.surfaces?.[segs[0]?.id]??segs[0]?.surface,segs[0]?.terrain&&TERRAIN[segs[0].terrain]?segs[0].terrain:'dirt'));}
 if(typeof course==='string'){if(ovalPresets[course])return ovalPieces(setup,setup.surfaces);course=circuitCatalog[course]??coursePresets[course]??null;}
 if(course&&typeof course==='object'&&Array.isArray(course.segments))return coursePieces(course,setup.surfaces);
 return ovalPieces(setup,setup?.surfaces);
}

// Turns pieces into a path: tp(s) gives position, tangent, left normal and signed
// curvature (+ bends left). Lengths are scaled so the tightest bend stays raceable.
export function buildPath(shape,width=26){
 if(shape.compress&&shape.closed&&shape.kind==='Circuit'&&!shape.trimmed)shape=trimCircuit(shape,width);
 if(shape.compress&&!shape.closed&&shape.kind==='Rally'&&!shape.trimmed)shape={...shape,trimmed:true,pieces:shape.pieces.map(p=>p.turn?p:{...p,len:p.len*RALLY_KEEP})};
 const arcs=shape.pieces.filter(p=>p.turn).map(p=>p.len/Math.abs(p.turn));
 const minR=arcs.length?Math.min(...arcs):Infinity;
 const S=shape.scale??Math.min(SCALE_MAX,Math.max(SCALE_MIN,ARC_MIN/minR));
 const closed=!!shape.closed;
 const lay=lens=>{const segs=[];let x=0,z=0,h=0,s=0;
  shape.pieces.forEach((p,i)=>{const len=lens[i],k=p.turn?p.turn/len:0,seg={s0:s,len,k,x,z,h,terrain:p.terrain};segs.push(seg);const e=at(seg,len);x=e.x;z=e.z;h=e.h;s+=len;});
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
  for(let iter=0;iter<8&&Math.hypot(t.x,t.z)>0.01;iter++){
   // end point is linear in the straight lengths: e = A + sum l_i u_i
   let a=0,b=0,c=0;const us=[];
   for(const i of free){const h=t.segs[i].h,ux=Math.cos(h),uz=Math.sin(h);us.push([i,ux,uz]);a+=ux*ux;b+=ux*uz;c+=uz*uz;}
   const det=a*c-b*b;if(Math.abs(det)<1e-6)return null;
   const wx=(c*-t.x-b*-t.z)/det,wz=(a*-t.z-b*-t.x)/det;
   for(const [i,ux,uz] of us){lens[i]+=ux*wx+uz*wz;if(lens[i]<STRAIGHT_MIN){lens[i]=STRAIGHT_MIN;free.delete(i);}}
   t=lay(lens);
  }
  return Math.hypot(t.x,t.z)<0.5?t:null;
 }
 function overlaps(t){
  // any two parts of the track, far apart along it, closer than a road and a verge
  const pts=[];for(const g of t.segs)for(let u=0;u<g.len;u+=6){const p=at(g,u);pts.push(p.x,p.z,g.s0+u);}
  const cell=50,grid=new Map(),need=width+16;
  for(let i=0;i<pts.length;i+=3){const k=Math.floor(pts[i]/cell)+','+Math.floor(pts[i+1]/cell);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i);}
  for(let i=0;i<pts.length;i+=3){const cx=Math.floor(pts[i]/cell),cz=Math.floor(pts[i+1]/cell);
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const j of grid.get((cx+a)+','+(cz+b))??[]){
    let ds=Math.abs(pts[i+2]-pts[j+2]);if(closed)ds=Math.min(ds,t.LEN-ds);
    if(ds>need*3&&Math.hypot(pts[i]-pts[j],pts[i+1]-pts[j+1])<need)return true;}}
  return false;
 }
 const segs=laid.segs,RACE_LEN=laid.LEN;
 // rally runout (Mack 2026-11-29): open tracks carry on past the finish, so the
 // race ends well before the road does
 const RUNOUT=closed||shape.kind==='Joust'?0:320;
 if(RUNOUT){const g=segs.at(-1),e=at(g,g.len);segs.push({s0:RACE_LEN,len:RUNOUT,k:0,x:e.x,z:e.z,h:e.h,terrain:g.terrain});}
 const LEN=RACE_LEN+RUNOUT;
 function at(g,u){
  if(!g.k)return {x:g.x+Math.cos(g.h)*u,z:g.z+Math.sin(g.h)*u,h:g.h};
  const h2=g.h-g.k*u; // heading turns toward the left normal for k > 0
  return {x:g.x-(Math.sin(h2)-Math.sin(g.h))/g.k,z:g.z+(Math.cos(h2)-Math.cos(g.h))/g.k,h:h2};
 }
 function find(s){let lo=0,hi=segs.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(segs[m].s0<=s)lo=m;else hi=m-1;}return segs[lo];}
 function tp(s){
  let g,u;
  if(closed){s=((s%LEN)+LEN)%LEN;g=find(s);u=s-g.s0;}
  else if(s<0){g=segs[0];u=s;}
  else if(s>LEN){g=segs.at(-1);u=s-g.s0;if(g.k){const e=at(g,g.len);g={x:e.x,z:e.z,h:e.h,k:0,s0:LEN,terrain:g.terrain};u=s-LEN;}}
  else{g=find(s);u=s-g.s0;}
  const p=at(g,u),tx=Math.cos(p.h),tz=Math.sin(p.h);
  return {x:p.x,z:p.z,tx,tz,nx:tz,nz:-tx,k:(u<0||u>g.len)?0:g.k,terrain:g.terrain};
 }
 // centre-line samples for scenery clearance and the minimap
 const samples=[];for(let q=0;q<=LEN;q+=4){const p=tp(q);samples.push(p.x,p.z);}
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(let i=0;i<samples.length;i+=2){minX=Math.min(minX,samples[i]);maxX=Math.max(maxX,samples[i]);minZ=Math.min(minZ,samples[i+1]);maxZ=Math.max(maxZ,samples[i+1]);}
 const cell=40,grid=new Map();
 for(let i=0;i<samples.length;i+=2){const key=Math.floor(samples[i]/cell)+','+Math.floor(samples[i+1]/cell);if(!grid.has(key))grid.set(key,[]);grid.get(key).push(samples[i],samples[i+1]);}
 // distance from a point to the nearest centre line (good to about 2 units)
 function clearance(px,pz,limit=200){
  const r=Math.ceil(limit/cell),cx=Math.floor(px/cell),cz=Math.floor(pz/cell);let best=Infinity;
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){const list=grid.get((cx+i)+','+(cz+j));if(!list)continue;for(let n=0;n<list.length;n+=2){const d=Math.hypot(list[n]-px,list[n+1]-pz);if(d<best)best=d;}}
  return best;
 }
 // the longest straights, for stands and the start
 const straights=segs.filter(g=>!g.k).sort((a,b)=>b.len-a.len);
 const totalTurn=shape.pieces.reduce((t,p)=>t+p.turn,0);
 const startS=shape.startS??(closed?segs[0].len/2:40);
 return {LEN,closed,scale:S,width,segs,tp,samples,bounds:{minX,maxX,minZ,maxZ},clearance,straights,
  outside:totalTurn>=0?-1:1, // the side away from the infield on a closed track
  squeeze:laid.strength??0,START_S:startS,LAP:closed?LEN:Math.max(200,RACE_LEN-startS-30),kind:shape.kind,name:shape.name};
}

// Jousting lists for the live race: two long straights side by side with a low
// partition between them, joined at each end by a balloon loop. The two turnouts
// run the loop half a lap apart and meet head-on across the partition.
export const JOUST_SEP=31; // centre line to centre line across the partition
export function joustShape(terrain='dirt',L=520,R=34){
 // solve the balloon's opening angle so the straights come back JOUST_SEP apart
 const sep=t=>{const p=buildPath({closed:false,scale:1,pieces:[{len:R*t,turn:-t},{len:R*(Math.PI+2*t),turn:Math.PI+2*t},{len:R*t,turn:-t}]},26),e=p.tp(p.LEN);return Math.abs(e.z);};
 let lo=0,hi=1.4;for(let i=0;i<50;i++){const m=(lo+hi)/2;if(sep(m)>JOUST_SEP)lo=m;else hi=m;}
 const t=(lo+hi)/2,bulb=[{len:R*t,turn:-t,terrain},{len:R*(Math.PI+2*t),turn:Math.PI+2*t,terrain},{len:R*t,turn:-t,terrain}];
 return {kind:'Joust',name:'Jousting Lists',closed:true,scale:1,startS:60,pieces:[{len:L,turn:0,terrain},...bulb,{len:L,turn:0,terrain},...bulb.map(x=>({...x}))]};
}
export const isJoustSetup=setup=>String((typeof setup?.course==='string'?setup.course:setup?.course?.id)??'').startsWith('joust-');

// Laps for an arcade race: open tracks are run once; ovals keep the career's laps;
// circuits run as many laps as make a race of about two and a half minutes.
export function arcadeLapsFor(setup,shape,path=buildPath(shape)){
 const laps=Number(setup?.overrides?.laps);
 if(!shape.closed)return 1;
 if(shape.kind==='Oval')return Number.isInteger(laps)?Math.max(1,Math.min(5,laps)):3;
 return Math.max(1,Math.min(3,Math.round(5500/path.LEN)));
}

// Shapes offered on the race test page.
export const TEST_SHAPES=[
 {id:'joust',label:'Jousting Lists (1 rival)'},
 ...Object.values(ovalPresets).map(o=>({id:o.id,label:o.name})),
 ...Object.values(circuitCatalog).map(c=>({id:c.id,label:c.name})),
 {id:'mixed-rally',label:'Mixed-Terrain Rally'},{id:'technical-rally',label:'Technical Rally'},{id:'drag',label:'Drag Strip'},
];
export function testSetup(shapeId,terrain){
 if(shapeId==='joust'){const shape={id:'joust-test',segments:[{id:'straight-0',terrain:terrain||'dirt'}]};return {course:shape,surfaces:{}};}
 if(shapeId==='drag'){const seg=(id,next)=>({id,length:300,tiles:38,turn:0,terrain:'dirt',next});return {course:{id:'drag',name:'Drag Strip',kind:'Rally',closed:false,segments:[seg('sector-0','sector-1'),seg('sector-1',null)]},surfaces:terrain?{'sector-0':terrain,'sector-1':terrain}:{}};}
 const setup={course:shapeId,surfaces:{}};
 if(terrain){const shape=shapeFromSetup(setup);const ids=ovalPresets[shapeId]?['north','east','south','west']:(circuitCatalog[shapeId]??coursePresets[shapeId]).segments.map(s=>s.id);for(const id of ids)setup.surfaces[id]=terrain;void shape;}
 return setup;
}
