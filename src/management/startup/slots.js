const M6=typeof BNT_M6_BUILD!=='undefined'&&BNT_M6_BUILD;
const M5D2=typeof BNT_M5_D2_BUILD!=='undefined'&&BNT_M5_D2_BUILD;
const M5=typeof BNT_M5_BUILD!=='undefined'&&BNT_M5_BUILD;
import {requireCurrentM4} from '../../persistence/m4-policy.js';
import {prepareCreation,validateCreationRequest,creationRuntime} from '../creation/model.js';
import {encodeBackup} from '../../persistence/e4/backup.js';
import {recordsDigest} from '../../persistence/e4/indexeddb.js';
import {presentationIdentity} from '../../persistence/e4/presentation.js';
import {InlineWorkerClient,E4Coordinator} from '../../persistence/e4/client.js';
import {IndexedRecords,E4_DISCOVERY} from '../../persistence/e4/indexeddb.js';
import {CareerStore} from '../../persistence/career-store.js';
import {SAVE_KEY} from '../../persistence/envelope.js';
import {createUninitializedCareer} from '../../career/state.js';

const M4=typeof BNT_M4_BUILD!=='undefined'&&BNT_M4_BUILD;
export const CATALOG_DATABASE=M6?'BNT-M6-slots-v1':M5D2?'BNT-M5-D2-slots-v1':M5?'BNT-M5-D1-slots-v1':M4?'BNT-M4-slots-v1':'BNT-E5D-slots-v1';
export const LEGACY_SLOT='legacy';
export function slotDatabase(id){if(id===LEGACY_SLOT)return 'BNT-E4-v1';if(!/^slot-[a-f0-9-]{36}$/.test(id))throw Error('Invalid career slot');return (M6?'BNT-M6-':M5D2?'BNT-M5-D2-':M5?'BNT-M5-D1-':M4?'BNT-M4-':'BNT-E5D-')+id;}
export function memoryStorage(rows=[]){const map=new Map(rows);return {get length(){return map.size;},key:i=>[...map.keys()][i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};}
const result=q=>new Promise((resolve,reject)=>{q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Close other game windows and try again.'));});
const complete=tx=>new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Career list update failed'));tx.onerror=()=>{};});
function deleteDatabase(name){return new Promise((resolve,reject)=>{const q=globalThis.indexedDB.deleteDatabase(name);q.onsuccess=()=>resolve();q.onerror=()=>reject(q.error??Error('Could not delete '+name));q.onblocked=()=>{};});}
function clearLegacyStorage(store){if(!store)return;try{const keys=[];for(let i=0;i<store.length;i++)keys.push(store.key(i));for(const key of keys)if(key===SAVE_KEY||key===E4_DISCOVERY||key?.startsWith('bnt.race.foundation.v1.')||key?.startsWith('bnt.career.'))store.removeItem(key);}catch{}}
export function validateSlot(row){if(!row||row.version!==1||row.database!==slotDatabase(row.id)||!['RESERVED','OBSERVED'].includes(row.status)||Object.keys(row).some(k=>!['version','id','database','status'].includes(k)))throw Error('The career list needs recovery. No saves were changed.');return row;}
export function continueChoice(rows){const invalid=rows.find(r=>!r.valid);if(invalid)return {slot:null,reason:'A listed career needs attention. Choose a career explicitly in Load Game; none was substituted.'};if(rows.length>1&&rows.some(r=>r.savedAt===null))return {slot:null,reason:'An older career has no verified save time. Choose a career explicitly in Load Game.'};const saved=rows.filter(r=>r.valid&&r.savedAt!==null).sort((a,b)=>b.savedAt-a.savedAt||a.id.localeCompare(b.id));if(saved.length>1&&saved[0].savedAt===saved[1].savedAt)return {slot:null,reason:'Two careers share the latest recorded save time. Choose one explicitly in Load Game.'};if(saved.length)return {slot:saved[0],reason:''};if(rows.length===1&&rows[0].valid)return {slot:rows[0],reason:'This older save has no recorded save time.'};return {slot:null,reason:rows.length?'Choose an older career in Load Game; its last save time is unknown.':'No saved career yet. Choose New Career to begin.'};}
export class CareerSlots {
 static async open({indexedDB=globalThis.indexedDB,legacyStorage}={}){if(!indexedDB)throw Error('Browser save storage is unavailable. Enable local storage permissions and reopen the game.');const q=indexedDB.open(CATALOG_DATABASE,1);q.onupgradeneeded=()=>q.result.createObjectStore('slots',{keyPath:'id'});const db=await result(q);db.onversionchange=()=>db.close();let legacy=legacyStorage;try{legacy??=globalThis.localStorage;}catch{}return new CareerSlots(db,legacy);}
 constructor(db,legacy){this.db=db;this.legacy=legacy;}
 close(){this.db.close();}
 async rows(){const tx=this.db.transaction('slots','readonly'),done=complete(tx),rows=await result(tx.objectStore('slots').getAll());await done;return rows.map(validateSlot);}
 async put(row){validateSlot(row);const tx=this.db.transaction('slots','readwrite',{durability:'strict'}),done=complete(tx);tx.objectStore('slots').put(row);await done;}
 async adoptLegacy(){if(M4)return;let backend;try{backend=await IndexedRecords.open();if(await backend.retirement())return;const snapshot=await backend.snapshot();let legacy=false;try{legacy=!!(this.legacy?.getItem(SAVE_KEY)||this.legacy?.getItem(E4_DISCOVERY));}catch{}if(snapshot.generation||snapshot.migration||snapshot.migrationStage||snapshot.restoreStage||legacy){if(!(await this.rows()).some(r=>r.id===LEGACY_SLOT))await this.put({version:1,id:LEGACY_SLOT,database:slotDatabase(LEGACY_SLOT),status:'OBSERVED'});}}finally{backend?.close();}}
 context(row){validateSlot(row);return {id:row.id,databaseOptions:{name:row.database,navigation:true},storage:row.id===LEGACY_SLOT?this.legacy:memoryStorage()};}
 async find(id){return (await this.rows()).find(r=>r.id===id)??null;}
 async inspect(row){let coordinator;try{coordinator=await E4Coordinator.open({name:row.database});const deleted=await coordinator.backend.retirement();if(deleted)return {...row,canOpen:false,valid:false,pendingDeletion:true,name:deleted.name,owner:deleted.owner,profileId:deleted.profileId,careerId:deleted.careerId,generation:deleted.fromGeneration,savedAt:null,reason:'Deletion committed; finish removing this career from the list.'};const discovery=await coordinator.backend.discover(this.context(row).storage);let state,reason=null,runtime=null;
   if(discovery.backend==='uninitialized'&&row.id===LEGACY_SLOT){const old=new CareerStore(this.legacy);old.open();state=old.state;if(!state||['blocked','recovery-required'].includes(old.mode))throw Error('The older career needs explicit save recovery.');}
   else{const view=await coordinator.inspect();state=view.state;runtime=view.runtime;reason=view.reason??(view.restoreStage?.state==='PREPARED'?'Backup restoration is pending.':null);}
   if((M5||M6)&&coordinator&& !state){const view=await coordinator.inspect();if(view.previousRecoveryAvailable)return {...row,canOpen:true,valid:false,...view.recoveryIdentity,savedAt:null,generation:(await coordinator.backend.recoverySource()).generation,reason:'This career needs explicit previous-save recovery in Options.'};}if(globalThis.__BNT_M4__)requireCurrentM4(state);if(!state)throw Error('Career creation was interrupted or its saved authority is missing.');const n=await coordinator.backend.navigationStatus(),f=state.championshipFoundation,x=f?.instances[f.activeId];
   return {...row,canOpen:true,valid:!reason,presentation:runtime?.version===2?runtime.presentation:null,name:state.career.name||'Saved stable',owner:state.profile.name,careerId:state.career.id,profileId:state.profile.id,savedAt:n.savedAt,generation:n.generation,summary:x?x.offer.value.name+' · event '+(x.raceIndex+1)+' of '+x.offer.value.schedule.length:'Home Stable',reason:reason?'Saved progress needs recovery. Open this career to review safe actions.':null};
  }catch(e){return {...row,canOpen:globalThis.__BNT_M4__?false:row.id===LEGACY_SLOT,valid:false,name:row.id===LEGACY_SLOT?'Existing career':'Career needing attention',savedAt:null,reason:'This slot could not be validated. Other careers remain unchanged.',diagnostic:e.message};}finally{coordinator?.close();}}
 async list(){await this.adoptLegacy();const rows=await this.rows();return Promise.all(rows.map(row=>this.inspect(row)));}
 async resumeCreation(id){const row=await this.find(id);if(!row||row.status!=='RESERVED'||row.id===LEGACY_SLOT)throw Error('No pending creation');let c;try{c=await E4Coordinator.open({name:row.database,navigation:true});const snapshot=await c.backend.snapshot();if(snapshot.generation)throw Error('Existing committed authority cannot be replaced by creation recovery');if(snapshot.restoreStage?.state==='PREPARED'){await c.resumeRestore({confirmed:true,legacy:memoryStorage()});return await c.inspect();}if(!snapshot.migrationStage)throw Error('No pending creation stage');const tx=c.backend.db.transaction('authority','readonly'),done=complete(tx),stage=await result(tx.objectStore('authority').get('migration-stage'));await done;if(!stage?.records||stage.state!=='PREPARED')throw Error('No retained creation authority');await c.migrate(memoryStorage(stage.records),{confirmed:true});return await c.inspect();}finally{c?.close();}}
 async importComplete(text,{confirmed=false}={}){if(!confirmed)throw Error('Explicit import confirmation required');const worker=new InlineWorkerClient();let plan;try{plan=await worker.call({type:'prepareRestore',snapshot:{generation:0,records:[],migration:null,restoreReceipts:[]},baseline:[],text});}finally{worker.close();}const existing=await this.list();if(existing.some(r=>!r.valid||r.profileId===plan.profileId||r.careerId===plan.careerId))throw Error('An existing or unavailable career may share this identity. Restore through its own Save & Recovery workflow instead.');const id='slot-'+crypto.randomUUID(),row={version:1,id,database:slotDatabase(id),status:'RESERVED'};await this.put(row);let c;try{c=await E4Coordinator.open({name:row.database,navigation:true});await c.restore(text,{confirmed:true,legacy:memoryStorage()});await c.inspect();return row;}finally{c?.close();}}
 async deleteCareer(expected,{confirmed=false,locks=globalThis.navigator?.locks}={}){
  if(!confirmed)throw Error('Explicit career deletion confirmation required');if(!locks?.request)throw Error('Career deletion requires the existing writer lock');
  return locks.request('bnt.career.save.v1.writer',{mode:'exclusive'},async()=>{
   const row=await this.find(expected.id);if(!row)throw Error('Stale career selection');let c;
   try{c=await E4Coordinator.open({name:row.database});let deleted=await c.backend.retirement();
    if(deleted){if(deleted.profileId!==expected.profileId||deleted.careerId!==expected.careerId||deleted.fromGeneration!==expected.generation)throw Error('Stale deletion ownership');}
    else{const checked=await this.inspect(row);if(!checked.valid||checked.profileId!==expected.profileId||checked.careerId!==expected.careerId||checked.generation!==expected.generation)throw Error('Stale or unverifiable career deletion selection');const snapshot=await c.backend.snapshot();await c.backend.retire({expectedGeneration:expected.generation,readSet:snapshot.records,profileId:expected.profileId,careerId:expected.careerId,name:checked.name,owner:checked.owner});deleted=await c.backend.retirement();}
    if(row.id===LEGACY_SLOT&&this.legacy){const raw=this.legacy.getItem(SAVE_KEY);if(raw!==null){const old=new CareerStore(this.legacy);old.open();if(!old.state||old.state.profile.id!==expected.profileId||old.state.career.id!==expected.careerId)throw Error('Legacy cleanup ownership conflict; deletion remains pending');this.legacy.removeItem(SAVE_KEY);}const keys=[];for(let i=0;i<this.legacy.length;i++)keys.push(this.legacy.key(i));for(const key of keys)if(key?.startsWith('bnt.race.foundation.v1.')){const value=JSON.parse(this.legacy.getItem(key)),identity=value.authority?.value?.identity;if(identity?.profileId===expected.profileId&&identity.careerId===expected.careerId)this.legacy.removeItem(key);}const witness=this.legacy.getItem(E4_DISCOVERY);if(witness&&JSON.parse(witness).database===row.database)this.legacy.removeItem(E4_DISCOVERY);}
    const tx=this.db.transaction('slots','readwrite',{durability:'strict'}),done=complete(tx),s=tx.objectStore('slots');try{const actual=await result(s.get(row.id));if(JSON.stringify(actual)!==JSON.stringify(row))throw Error('Career list changed during deletion');s.delete(row.id);}catch(e){tx.abort();await done.catch(()=>{});throw e;}await done;return {deleted:true,durable:true,id:row.id};
   }finally{c?.close();}
  });
 }
 // Removes one career slot without opening or validating it, so a slot from an
 // older build (or a broken one) can always be deleted. Mack 2026-12-01.
 async forceDelete(id){
  const row=await result(this.db.transaction('slots','readonly').objectStore('slots').get(id));
  const database=row?.database??(id===LEGACY_SLOT?'BNT-E4-v1':slotDatabase(id));
  await deleteDatabase(database);
  if(id===LEGACY_SLOT)clearLegacyStorage(this.legacy);
  const tx=this.db.transaction('slots','readwrite',{durability:'strict'}),done=complete(tx);tx.objectStore('slots').delete(id);await done;return {deleted:true,id};
 }
 // Developer tool: wipes every career slot, the older single-career store and any
 // BNT save database left by earlier builds. The current career list is emptied in
 // place because this window still has it open.
 async clearAll(){
  const all=await result(this.db.transaction('slots','readonly').objectStore('slots').getAll());
  const names=new Set(all.map(r=>r.database).filter(Boolean));names.add('BNT-E4-v1');
  try{for(const d of await (globalThis.indexedDB.databases?.()??[]))if(d.name?.startsWith('BNT-')&&d.name!==CATALOG_DATABASE)names.add(d.name);}catch{}
  for(const name of names)await deleteDatabase(name);
  clearLegacyStorage(this.legacy);
  const tx=this.db.transaction('slots','readwrite',{durability:'strict'}),done=complete(tx);tx.objectStore('slots').clear();await done;return {cleared:names.size};
 }
 async createInitialized(request,{confirmed=false,onBoundary=()=>{}}={}){
  if(!confirmed)throw Error('Explicit final creation confirmation required');const r=validateCreationRequest(request);let candidate;if(M5||M6){const preparer=new InlineWorkerClient();try{candidate=await preparer.call({type:'creationCandidate',request:r});}finally{preparer.close();}}else candidate=prepareCreation(r);const row={version:1,id:r.slotId,database:slotDatabase(r.slotId),status:'RESERVED'},prior=await this.find(r.slotId);if(prior&&prior.database!==row.database)throw Error('Conflicting creation slot');if(!prior)await this.put(row);let c;
  try{c=await E4Coordinator.open({name:row.database,navigation:true});const snapshot=await c.backend.snapshot();
   if(snapshot.generation){const v=await c.inspect();if((r.version===3&&v.state?.schema!==6)||(r.version===4&&v.state?.e5?.version!==2))throw Error('This older career requires its explicit upgrade workflow; creation cannot replace it.');if(JSON.stringify(v.presentation)!==JSON.stringify((()=>{const e=JSON.parse(candidate.records.find(([k])=>k===SAVE_KEY)[1]);return M5||M6?e.presentation:e.presentation?.value??null;})()))throw Error('Conflicting initialized presentation choice');if(!v.state||v.reason||v.state.profile.id!==r.profileId||v.state.career.id!==r.careerId||v.state.profile.name!==r.ownerName||v.state.career.name!==r.careerName||!v.state.management.initialized||presentationIdentity(v.runtime?.presentation)!==presentationIdentity(creationRuntime(r).presentation))throw Error('Conflicting initialized creation request');return {...row,duplicate:true};}
   const root=await recordsDigest(candidate.records),text=await encodeBackup({generation:1,records:candidate.records,runtime:candidate.runtime,migration:{digest:root}},candidate.state),stage=await c.backend.restoreStage();if(stage?.state==='PREPARED'&&stage.text!==text)throw Error('Conflicting staged creation request');
   await c.restore(text,{confirmed:true,legacy:memoryStorage(),onBoundary});const view=await c.inspect();if(!view.state?.management.initialized||view.reason)throw Error('Initialized creation requires recovery');return {...row,duplicate:false};
  }finally{c?.close();}
 }

}
