// Short tracks designed for the arcade race (Mack 2026-11-30): laid out around the driving,
// in arcade units (no scaling). Each piece is {len, turn (radians, + = left), terrain},
// and may rise or fall (rise, units over the piece), be banked (bank, sideways tilt on a
// bend) or be a bridge. Names and descriptions are listed for the management layer.
const PI=Math.PI;

// A small banked circle: one long bend tilted inward, so it holds more speed than a flat one.
function bankedCircle(R=62,bank=0.3,terrain='dirt'){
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

export const SHORT_TRACKS=[
 {id:'st-sunken-bowl',name:'The Sunken Bowl',desc:'A small round bowl with steep earthen banks. The tilt holds you in, so you can stay on the reins far harder than on flat ground.',build:()=>bankedCircle()},
 {id:'st-crossed-bridges',name:'Crossed Bridges',desc:'A tight figure 8. The road climbs through the first loop and crosses over itself on a timber bridge, then drops back down to the start.',build:()=>figureEight()},
];
export const shortTrack=id=>SHORT_TRACKS.find(t=>t.id===id);
export function shortTrackShape(id,terrain){
 const t=shortTrack(id);if(!t)return null;
 const sh=t.build();
 if(terrain)sh.pieces=sh.pieces.map(p=>({...p,terrain}));
 return {...sh,name:t.name,id:t.id};
}
