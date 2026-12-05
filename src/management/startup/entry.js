if(typeof BNT_M6_BUILD!=='undefined'&&BNT_M6_BUILD){globalThis.__BNT_M6__=true;globalThis.__BNT_M5__=true;}
if(typeof BNT_M5_BUILD!=='undefined'&&BNT_M5_BUILD)globalThis.__BNT_M5__=true;
if(typeof BNT_M4_BUILD!=='undefined'&&BNT_M4_BUILD)globalThis.__BNT_M4__=true;
if(typeof BNT_M3UIP1_BUILD!=='undefined'&&BNT_M3UIP1_BUILD)globalThis.__BNT_M3_UI_P1__=true;
if(typeof BNT_M3UI_BUILD!=='undefined'&&BNT_M3UI_BUILD)globalThis.__BNT_M3_UI__=true;
import {installWbnt} from '../hq/wbnt.js';
import {installIconRows} from '../hq/iconrows.js';
import {mountPlayableStable} from '../playable.js';
import {installTips} from '../../presentation/frame/tips.js';
import {installMusic} from '../../presentation/media/music.js';
import {startShell} from './shell.js';
import {installFrame} from '../../presentation/frame/frame.js';
import {installGuide} from '../../presentation/frame/guide.js';
import {installGamepad} from '../../presentation/frame/gamepad.js';
globalThis.__BNT_E5_C__=true;
if(typeof BNT_M3BC_P1_BUILD!=='undefined'&&BNT_M3BC_P1_BUILD)globalThis.__BNT_BOUNDARY_RACES__=true;
if(typeof BNT_M2_BUILD!=='undefined'&&BNT_M2_BUILD)globalThis.__BNT_E5_D_M2__=true;
// Preserve original workbench nodes for the existing mounting code. The title
// does not initialize or mutate a career; the app mounts only after selection.
const legacy=document.createElement('div');legacy.id='legacyWorkbench';for(const n of [...document.body.children])legacy.append(n);document.body.append(legacy);legacy.style.display='none';
globalThis.__BNT_HOME_STABLE_MOUNT__=mountPlayableStable;
installFrame();
installTips(document);
// Page guide button (Mack 2026-11-28). The small "?" tips are off in management (Mack 2026-12-03).
const shown=el=>!!el&&el.getClientRects().length>0;
installGuide(document,()=>{
  if([...document.querySelectorAll('#careerRaceFrame,#hs-practice-frame iframe')].some(shown))return null;
  const creation=document.getElementById('m2-creation');if(shown(creation))return {page:'creation',roots:[creation],corner:'top'};
  const content=document.getElementById('hs-content');
  if(shown(content)){const nav=document.getElementById('hs-nav');const page=nav?.querySelector('[aria-current=true]')?.dataset.page??'overview';const tab=document.querySelector('#bt-subtabs .bt-active')?.textContent.trim()??null;return {page,tab,roots:[content]};}
  if(shown(document.getElementById('m1-title-actions')))return {page:'title',roots:[]};
  return null;
},{tips:false});
installMusic(document);
globalThis.__BNT_WBNT__=installWbnt(document);
globalThis.__BNT_ICON_ROWS__=installIconRows(document);
// Controller support for every management screen (Step 2 phase 6).
globalThis.__BNT_PAD__=installGamepad(document);
startShell(()=>import('../../ui/app.js'));
