// The arcade race packet (what careerRaceOptions in arcade/career-options.js turns into race options), built from
// the career state alone, with no screen: the career race host uses it for the live race, and the bookmaker (plan
// B1) uses the same packet to sample your race and the Gambling Den's spectator races on the arcade engine.
import {personFacts} from '../../presentation/media/portraits.js';
import {raceLoadout} from './gear-state.js';
import {pickSeriesRace,ownCourseId} from '../../arcade/series-tracks.js';
import {arcadeSetting} from '../../management/career-race/arcade-setting.js';
import {raceCircumstances} from '../../management/career-race/circumstances.js';
import {radioContext} from './rivalry.js';
import {shadowPackage,shadowFocus} from './rival-shadow.js';
import {CONTEXTS} from './world.js';
import {hash} from '../../core/determinism.js';

export function arcadeDisplayFor(state,x,setup,look={}){const names=x.m6?.names??{};
 const event=x.m6?.competition?.events?.[x.raceIndex],nationId=x.m6?.competition?.nationId??event?.nationId??x.m6?.nationId??null; // Mack 2026-11-29: the Series' own nation tag sets the venue for every race in it
 return {...Object.fromEntries(setup.entrants.map(e=>{const id=e.ru.id,n=names[id]??{},player=id===x.playerId;const ent=(x.entrants??[]).find(a=>a.native?.id===id||a.id===id),f=ent?.assetIds?.driver?personFacts(state,ent.assetIds.driver,'driver'):null;return [id,{driver:n.driver??null,species:typeof n.speciesId==='string'?n.speciesId:null,coat:Number.isInteger(n.coatIndex)?n.coatIndex:null,ancestry:f?.ancestry??n.ancestryId??null,sex:f?.sex??null,...(player?gearFor(state):{}),...(player&&ent?.assetIds?.driver&&Number.isFinite(state?.management?.registries?.personnel?.[ent.assetIds.driver]?.fatigue)?{driverFatigue:state.management.registries.personnel[ent.assetIds.driver].fatigue}:{}),...(!player&&x.m6?.shadow?.[id]?{shadow:{mods:x.m6.shadow[id].mods,staff:x.m6.shadow[id].staff,...(x.m6.shadow[id].item?{item:x.m6.shadow[id].item}:{})}}:{}),...(player&&look.emblem?{emblem:look.emblem}:{}),...(player&&look.primary?{primary:look.primary,secondary:look.secondary??'#dfb863'}:{})}];})),$venue:{nationId:typeof nationId==='string'?nationId:null,series:x.m6?.competition?.name??x.offer?.value?.name??null,
  // Mack 2026-12-05 (item 6): the career picks the setting, caverns for Ironhold and prestige sets for Sundaran included (arcade-setting.js). Time of day is random until management adds it.
  setting:arcadeSetting(x,event,nationId),tod:event?.timeOfDay??'random',course:arcadeCourse(x,event),arenaId:typeof event?.arenaId==='string'?event.arenaId:null,prestige:/^m6-prestige-/.test(x.offer?.value?.templateId??''),flags:{...(x.m6?.events?.flags??{})},circumstances:raceCircumstances(x,event,nationId)},$mods:x.m4?.terms?.race??{},$staff:x.m6?.staff?.race??{},$difficulty:x.m6?.difficulty??'easy'};}
// Series races on ovals and circuits draw from the full pool: the 15 originals (the event's own course) and the 15 short circuits (the opening cup keeps its plain oval; rally, drag and joust keep theirs).
// Mack 2026-12-10: each also draws its race length (Short/Medium/Long/Epic) and its direction (reverse or not); series-tracks.js.
const arcadeCourse=(x,event)=>{if(event?.arenaId)return null;if(event?.arcadeCourse)return {id:event.arcadeCourse};const kind=event?.geometryKind;if(x.m6?.type==='intro'||x.m6?.competition?.special||!['Oval','Circuit'].includes(kind))return null;const t=pickSeriesRace(x.id+':'+(x.raceIndex??0),ownCourseId(event));return {...(t.id?{id:t.id,name:t.name,desc:t.desc}:{}),reverse:t.reverse,length:t.length};};
const gearFor=state=>{try{const l=raceLoadout(state);return {weapon:l.weapon,item:l.item};}catch{return {};}};

// The packet for your next Series race (the bookmaker's samples). look (emblem, colours) is cosmetic and left out.
export function ownRacePacket(state,x,setup){
 const names=x.m6?.names??{};
 return {setup,frames:[{tick:0,time:0}],display:{radio:state.schema===8?radioContext(state,x):null,arcade:arcadeDisplayFor(state,x,setup),
  entries:setup.entrants.map(e=>({id:e.ru.id,stableName:names[e.ru.id]?.organization??e.ru.id}))}};
}

// A Gambling Den spectator race on the arcade engine. The event (den.js) keeps its frozen field and venue; the
// race runs on an arcade track drawn from the event id (Short or Medium length, so a spectator race stays short),
// with every turnout raced by the AI. Rivals carry a hidden Staff, Fittings and Mastery package for the event's
// tier (rival-shadow.js, at the neutral Hard scale): the first slot, which the core calls the player, gets its
// package through $mods and $staff. follow only moves the camera; it never changes the race.
const DEN_SETTINGS=['wild','rural','urban'];
export function denShadow(event,id,i){
 const persistent=(event.source?.persistentIds??[]).length>i;
 return shadowPackage({tier:event.tier===6?'thunder-crown':CONTEXTS[event.tier-1],difficulty:'hard',focus:shadowFocus(id),kind:persistent?'signature':'local'});
}
export function denCourse(event){
 const kind=['Oval','Circuit','Rally'][event.source?.index];
 if(!['Oval','Circuit'].includes(kind))return null;
 const t=pickSeriesRace(event.id,ownCourseId({course:event.setup.course})),length=['short','medium'][hash([event.id,'den-length'])%2];
 return {...(t.id?{id:t.id,name:t.name,desc:t.desc}:{}),reverse:t.reverse,length};
}
export function denRacePacket(event){
 const setup=event.setup,first=setup.entrants[0].ru.id,shadow=Object.fromEntries(setup.entrants.map((e,i)=>[e.ru.id,denShadow(event,e.ru.id,i)]));
 const arcade=Object.fromEntries(setup.entrants.map(e=>{const id=e.ru.id,n=event.names[id]??{},sh=shadow[id];
  return [id,{driver:n.driver??null,species:typeof n.speciesId==='string'?n.speciesId:null,coat:Number.isInteger(n.coatIndex)?n.coatIndex:null,ancestry:n.ancestryId??null,
   ...(id===first?(sh.item?{item:sh.item}:{}):{shadow:{mods:sh.mods,staff:sh.staff,...(sh.item?{item:sh.item}:{})}})}];}));
 return {setup,frames:[{tick:0,time:0}],display:{radio:null,entries:setup.entrants.map(e=>({id:e.ru.id,stableName:event.names[e.ru.id]?.organization??e.ru.id,trackName:event.names[e.ru.id]?.organization??e.ru.id})),
  trackName:event.venue?.venueName,raceKind:'Spectator race · Gambling Den',
  arcade:{...arcade,$venue:{nationId:event.nationId,series:event.name,setting:DEN_SETTINGS[hash([event.id,'den-setting'])%3],tod:'random',course:denCourse(event),arenaId:null,prestige:false,flags:{}},
   $mods:shadow[first].mods,$staff:shadow[first].staff,$difficulty:'easy'}}};
}
