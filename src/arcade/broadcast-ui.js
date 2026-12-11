// The WBNT broadcast graphics over the race view: the WBNT mark in the top-left corner and a small
// camera tag ("TRACKSIDE 4", "BLIMP", "ROCKFALL!") that fades after each cut. Own markup and styles;
// nothing in the race rules reads or writes it.
import {WBNT_LOGO} from './wbnt-logo.js';
const CSS = `#wbnt{position:absolute;left:16px;top:12px;width:132px;pointer-events:none;filter:drop-shadow(0 3px 6px rgba(0,0,0,.6))}
#wbnt img{display:block;width:100%}
#wbnt .live{position:absolute;left:8px;bottom:-14px;font:700 11px Verdana,sans-serif;letter-spacing:.14em;color:#fff;background:#c0241e;padding:2px 7px 1px;border-radius:2px}
#wbnt .live:before{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:#fff;margin-right:5px;animation:wbntBlink 1.2s infinite}
@keyframes wbntBlink{50%{opacity:.25}}
#wbntCam{position:absolute;left:16px;bottom:22px;font:700 13px Verdana,sans-serif;letter-spacing:.12em;color:#f6e8c8;background:rgba(10,6,4,.78);border-left:4px solid #f0b030;padding:4px 12px 3px;opacity:0;transition:opacity .5s;pointer-events:none}
#wbntCam.on{opacity:1;transition:opacity .08s}
#hud.bc #posBox,#hud.bc #speedBox,#hud.bc #dmg,#hud.bc #midbar,#hud.bc #ready,#hud.bc #ability{display:none!important}`;
export function mountBroadcastUI() {
  document.head.insertAdjacentHTML('beforeend', '<style>' + CSS + '</style>');
  const root = document.getElementById('arcade-root') || document.body;
  root.insertAdjacentHTML('beforeend', '<div id="wbnt"><img alt="WBNT" src="' + WBNT_LOGO + '"><span class="live">LIVE</span></div><div id="wbntCam"></div>');
  const hud = document.getElementById('hud'), cam = document.getElementById('wbntCam'), logo = document.getElementById('wbnt');
  let timer = 0;
  return {
    on(v) { hud && hud.classList.toggle('bc', v); logo.style.display = v ? '' : 'none'; if (!v) cam.classList.remove('on'); },
    tag(text) { cam.textContent = text; cam.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => cam.classList.remove('on'), 2600); },
  };
}
