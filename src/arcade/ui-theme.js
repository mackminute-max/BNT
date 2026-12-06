// Management look for the arcade race screens (Stage 1a, 2026-12-06).
// Loaded after ARCADE_CSS, so it overrides it. The palette, fonts and frames match the
// management ledgers and the Race Day theme (src/presentation/frame/race-theme.css):
// dark umber panels, bronze rules, oxblood stamp buttons, gold headings, ivory text.
// Every race that uses the viewer (career, practice, Den spectator, Arcade Mode) gets it.
export const ARCADE_THEME_CSS = `
:root{--bt-bronze:#B88742;--bt-oxblood:#540F19;--bt-crimson:#A61924;--bt-ivory:#FFF5E6;--bt-hover:#E99A51;--bt-charcoal:#171A20;--bt-gray:#8a8a8a;
 --bt-display:'Bangers','Impact',sans-serif;--bt-heading:'IM Fell English','Georgia',serif;--bt-body:'Helvetica Neue',Helvetica,Arial,sans-serif;
 --ink:#FFF5E6;--dim:#cdb48a;--gold:#FFBC19;--blood:#A61924;--edge:#B88742;--panel:linear-gradient(180deg,#2d1d15f2,#1c120df2);--plate:rgba(28,18,13,.82)}
html,body{font-family:var(--bt-display);letter-spacing:.04em}
/* ledger-style panels */
.panel{background:var(--panel);border:2px solid var(--bt-bronze);border-top:3px solid var(--bt-bronze);border-radius:2px;
 box-shadow:0 0 0 1px #000,inset 0 0 0 4px #1c120d,inset 0 0 0 5px #6b4a2699,0 14px 40px #000c;padding:24px 30px;position:relative}
.panel::before,.panel::after{content:'';position:absolute;width:14px;height:14px;border:2px solid var(--gold);pointer-events:none}
.panel::before{left:7px;top:7px;border-right:0;border-bottom:0}
.panel::after{right:7px;bottom:7px;border-left:0;border-top:0}
/* a tall card scrolls inside itself rather than running off the screen */
.screen>.panel{max-height:calc(100vh - 24px);overflow:auto;padding:20px 28px}
#intro .help{font-size:11.5px;line-height:1.5;margin-top:10px}
#intro td{padding:3px 8px}
h1{font-family:var(--bt-display);color:var(--bt-crimson);text-shadow:0 2px 0 #000}
h1 small{color:var(--gold)}
h2{font-family:var(--bt-heading);font-weight:400;letter-spacing:.01em;color:var(--gold);font-size:32px;border-bottom:1px solid #6b4a26;padding-bottom:8px;margin-bottom:14px}
.help{font-family:var(--bt-body);color:var(--dim)}
.help b{color:var(--gold);font-family:var(--bt-display);font-weight:400;letter-spacing:.05em}
/* stamp buttons (menu rows) */
.opt{font-family:var(--bt-display);letter-spacing:.05em;font-size:22px;color:var(--bt-ivory);text-shadow:0 1px 0 #000a;
 background:linear-gradient(180deg,#7a1420,var(--bt-oxblood) 60%,#3d0a12);border:2px solid var(--bt-bronze);border-radius:3px;margin:7px 0}
.opt .val{color:var(--bt-ivory)}
.opt .arrow{color:var(--gold)}
.opt.focus{border-color:var(--gold);background:linear-gradient(180deg,#9a1a28,var(--bt-crimson) 60%,#5a0f19);box-shadow:inset 0 0 0 1px var(--gold)}
.opt:hover{border-color:var(--bt-hover)}
.opt.go{background:linear-gradient(180deg,#c31e2c,var(--bt-crimson) 55%,#6d0f18);border:3px solid var(--gold);font-size:28px;color:var(--bt-ivory)}
.opt.go.focus{border-color:var(--bt-ivory);background:linear-gradient(180deg,#d8322a,#b0202c 55%,#7a1220)}
/* tables */
#intro table,#results table{font-family:var(--bt-body);letter-spacing:0;font-size:16px}
#intro td,#results td{border-bottom:1px solid #4a3626;color:var(--bt-ivory)}
#intro tr.me td,#results tr.me td{color:var(--gold);background:#ffbc1926}
#results tr.hd td{font-family:var(--bt-heading);color:var(--gold);font-size:14px;border-bottom:2px solid var(--bt-bronze)}
#results td.n{color:var(--dim)}
#introSub{font-family:var(--bt-heading);color:var(--dim);font-size:20px}
#resStatus,#resHigh{font-family:var(--bt-body);color:var(--bt-ivory)}
#resHigh b{color:var(--gold)}
/* HUD plaques */
.out{text-shadow:2px 2px 0 #000,-2px 2px 0 #000,2px -2px 0 #000,-2px -2px 0 #000}
#hud .lbl{font-family:var(--bt-heading);color:var(--gold);font-size:14px;letter-spacing:.06em}
#posBox,#lapBox,#timeBox,#speedBox,#dmg,#board{background:var(--plate);border:2px solid var(--bt-bronze);border-top-width:3px;border-radius:2px;box-shadow:0 0 0 1px #000,0 6px 14px #0008}
#posBox{left:14px;top:10px;padding:2px 14px 4px}
#lapBox{top:10px;padding:4px 18px 6px;font-size:30px}
#timeBox{right:14px;top:10px;padding:4px 14px 6px;font-size:26px}
#board{right:14px;top:104px;padding:6px 12px;font-family:var(--bt-body);letter-spacing:0;font-size:14px}
#board .chip{border-color:#000}
#board .me{color:var(--gold)}
#speedBox{left:14px;bottom:14px;padding:6px 12px 8px;width:216px}
#dmg{left:14px;bottom:166px;width:216px;padding:6px 10px 6px}
#dmg .row span{font-family:var(--bt-heading);color:var(--bt-ivory)}
#dmg .legend{font-family:var(--bt-body);letter-spacing:0;color:var(--dim)}
.bar{border:2px solid #000;background:#150d08;box-shadow:0 0 0 1px var(--bt-bronze)}
#dmg .bar{border-width:1px}
#map{border:2px solid var(--bt-bronze);border-radius:2px;background:var(--plate);box-shadow:0 0 0 1px #000,0 6px 14px #0008;right:14px;bottom:14px}
#big{font-family:var(--bt-display);color:var(--gold)}
#alerts{left:14px;bottom:250px}
#alerts div span{font-family:var(--bt-body)}
#radio{font-family:var(--bt-body);background:var(--plate);border:2px solid var(--bt-bronze);border-left:5px solid var(--gold);border-radius:2px;color:var(--bt-ivory)}
#radio b{font-family:var(--bt-display);color:var(--gold)}
/* ready pips, ability and strategy slots as bronze-framed tiles */
.pip,.abSlot,#stratIcon{border:2px solid #000;border-radius:3px;box-shadow:0 0 0 2px var(--bt-bronze),3px 3px 0 #000}
.pip.ready{box-shadow:0 0 0 2px var(--c),0 0 14px var(--c),3px 3px 0 #000}
.abSlot.sel{box-shadow:0 0 0 2px var(--c),0 0 0 4px #000}
.abSlot.on{box-shadow:0 0 0 2px var(--c),0 0 16px var(--c)}
.abSlot.ready{box-shadow:0 0 0 2px var(--c),0 0 12px var(--c)}
#ability{background:var(--plate);border:2px solid var(--bt-bronze);border-radius:3px;box-shadow:0 0 0 1px #000,3px 3px 0 #000}
.pip b,.abSlot b{font-family:var(--bt-display);color:var(--bt-ivory)}
/* consumable art in the item slot */
.pip.art{padding:0;background:#150d08;--c:var(--gold)}
.pip.art::before{display:none}
.pip.art img{position:relative;display:block;width:100%;height:100%;object-fit:cover;border-radius:1px}
.pip.art.wait img{opacity:.55;filter:grayscale(.6)}
.pip.art::after{content:'';position:absolute;inset:0;background:conic-gradient(transparent var(--f),#000a 0);pointer-events:none}
/* toast, photo help */
#toast,#photoHelp{background:var(--panel);border:2px solid var(--bt-bronze);border-radius:2px;box-shadow:0 0 0 1px #000,0 6px 14px #000a;font-family:var(--bt-body);letter-spacing:.02em;color:var(--bt-ivory)}
#toast{font-family:var(--bt-heading);font-size:18px;color:var(--gold)}
/* control layout */
#ctlRows .grp{font-family:var(--bt-heading);color:var(--gold);border-bottom:1px solid #6b4a26}
#ctlRows .row{font-family:var(--bt-heading);color:var(--bt-ivory)}
#ctlRows .cell{font-family:var(--bt-body);background:#140c08;border:2px solid #6b5235;border-radius:2px}
#ctlRows .cell.focus{border-color:var(--gold);background:#3a2612}
#ctlRows .cell.wait{background:var(--bt-crimson);border-color:var(--bt-ivory);color:var(--bt-ivory)}
:focus-visible{outline:3px solid var(--gold);outline-offset:2px}
`;
