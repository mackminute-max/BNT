// Track sheet (track rebuild, 2026-12-10): draws every arcade track at one scale into a PNG and
// prints its numbers (length, lap estimate, tightest bend, longest straight, crossings, any place
// where two parts of the road run too close). Reusable check for layout work:
//   node scripts/tools/track-sheet.mjs [out.png] [--only id,id] [--reverse]
import {buildPath,shapeFromSetup,testSetup,TEST_SHAPES,lapEstimate} from '../../src/arcade/tracks.js';
import {chromium} from 'playwright-core';
const args=process.argv.slice(2),out=args.find(a=>a.endsWith('.png'))??'/tmp/track-sheet.png';
const only=(args.includes('--only')?args[args.indexOf('--only')+1]:'').split(',').filter(Boolean),rev=args.includes('--reverse');
const ids=TEST_SHAPES.map(t=>t.id).filter(id=>!/^(joust|mixed-rally|technical-rally|hill-rally|drag)$/.test(id)).filter(id=>!only.length||only.includes(id));
const cells=[];
for(const id of ids){
 const setup={...testSetup(id,null),...(rev?{reverse:true}:{})},shape=shapeFromSetup(setup),p=buildPath(shape);
 const pts=[];for(let s=0;s<p.LEN;s+=3){const q=p.tp(s);pts.push([q.x,q.z,p.yAt(s,0)]);}
 const radii=p.segs.filter(g=>g.k).map(g=>1/Math.abs(g.k)),straight=Math.max(...p.segs.filter(g=>!g.k).map(g=>g.len));
 const turn=p.segs.reduce((t,g)=>t+g.k*g.len,0)*180/Math.PI;
 // too close: two points far apart along the road, closer than a road and a verge, not at a crossing
 const near=(a,b)=>{const d=Math.abs(a-b)%p.LEN;return Math.min(d,p.LEN-d)<70;},close=[];for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const ds=Math.min((j-i)*3,p.LEN-(j-i)*3);if(ds<90)continue;const d=Math.hypot(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]);if(d<p.width+12&&!(p.crossings??[]).some(c=>near(c.s1,i*3)&&near(c.s2,j*3)||near(c.s2,i*3)&&near(c.s1,j*3)))close.push([i*3,j*3,d]);}
 const st={id,name:p.name,len:Math.round(p.LEN),lap:+lapEstimate(p).toFixed(1),minR:Math.round(Math.min(...radii)),longest:Math.round(straight),turn:Math.round(turn),cross:(p.crossings??[]).map(c=>(c.level?'level':'over')+'@'+Math.round(c.s1)+'/'+Math.round(c.s2)).join(' '),close:close.length?close.length+' pts, min '+Math.min(...close.map(c=>c[2])).toFixed(0)+' at s '+close[0][0]+'/'+close[0][1]:''};
 console.log(JSON.stringify(st));
 cells.push({st,pts,start:p.tp(p.START_S),w:p.width});
}
const S=0.32,size=360;
const svg=cells.map(({st,pts,start,w})=>{
 const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2,ys=pts.map(p=>p[2]),y0=Math.min(...ys),y1=Math.max(...ys)||1;
 const P=([x,z])=>[(x-cx)*S+size/2,(z-cz)*S+size/2+10];
 const d=pts.map((p,i)=>(i?'L':'M')+P(p).map(v=>v.toFixed(1)).join(',')).join('')+'Z';
 const dots=pts.filter((_,i)=>i%4===0).map(p=>{const [x,z]=P(p),t=(p[2]-y0)/((y1-y0)||1);return `<circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="1.6" fill="hsl(${(1-t)*220},80%,45%)"/>`;}).join('');
 const [sx,sz]=P([start.x,start.z]),[ax,az]=P([start.x+start.tx*40,start.z+start.tz*40]);
 return `<div class="c"><svg width="${size}" height="${size+20}"><path d="${d}" fill="none" stroke="#cbb" stroke-width="${w*S}" stroke-linejoin="round"/>${dots}<line x1="${sx}" y1="${sz}" x2="${ax}" y2="${az}" stroke="#c00" stroke-width="3"/><circle cx="${sx}" cy="${sz}" r="4" fill="#c00"/></svg><b>${st.id} ${st.name}</b><br>${st.len} u · lap ${st.lap} s · R${st.minR} · straight ${st.longest} · turn ${st.turn}${st.cross?'<br>'+st.cross:''}${st.close?'<br><span style="color:#c00">close: '+st.close+'</span>':''}</div>`;}).join('');
const html=`<html><body style="margin:0;font:12px sans-serif;background:#fff"><style>.c{display:inline-block;width:${size}px;margin:4px;vertical-align:top}</style>${svg}</body></html>`;
const b=await chromium.launch({executablePath:process.env.CHROMIUM??'/opt/pw-browsers/chromium',args:['--no-sandbox']}),pg=await b.newPage({viewport:{width:(size+8)*5,height:800},deviceScaleFactor:1});await pg.setContent(html);await pg.screenshot({path:out,fullPage:true});await b.close();
console.log('sheet',out);
