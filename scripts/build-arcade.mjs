// Arcade build: the full game (same management layer and saves code) with live,
// controller-driven races. Writes dist/blood-and-thunder-arcade.html.
// It runs the normal build with arcade art (assets-arcade/ over assets/), then
// embeds the arcade race viewer next to it.
import {build} from 'esbuild';import {readFile,writeFile} from 'node:fs/promises';import {execFileSync} from 'node:child_process';import {verifyOffline} from './p2/assets.mjs';
// Venue lettering for the start gantry (Mack 2026-11-29): one typeface per nation, embedded.
const FONTS=[['Bangers','bangers'],['New Rocker','new-rocker'],['Cinzel','cinzel',700],['Uncial Antiqua','uncial-antiqua'],['Germania One','germania-one'],['Cinzel Decorative','cinzel-decorative',700],['Metal Mania','metal-mania'],['Marcellus SC','marcellus-sc'],['Almendra','almendra',700]];
const fontCss=(await Promise.all(FONTS.map(async([family,pkg,w=400])=>`@font-face{font-family:'${family}';font-weight:${w};src:url(data:font/woff2;base64,${(await readFile(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`)).toString('base64')}) format('woff2')}`))).join('');
const fontTag='<style>'+fontCss+'</style>';
// Dev Tools tune (item 46): read the saved tune before any game code runs.
const TUNE_BOOT='try{globalThis.__BNT_TUNE__=JSON.parse(localStorage.getItem("bnt-tuning")||"null")}catch(e){}\n';

// Standalone race test page (no career): dist/arcade-race-test.html.
{const t=await build({bundle:true,format:'iife',platform:'browser',target:'es2020',write:false,legalComments:'none',minify:true,entryPoints:['src/arcade/test-entry.js']});
 const tj=t.outputFiles[0].text;if(/\b(?:import\s*\(|fetch\s*\(|new\s+WebSocket\s*\()/m.test(tj))throw Error('Arcade test page has an external runtime dependency');
 const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+fontTag+'</head><body style="margin:0;background:#120c08"><script>'+TUNE_BOOT+tj.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
 await writeFile('dist/arcade-race-test.html',page);console.log(JSON.stringify({file:'dist/arcade-race-test.html',bytes:Buffer.byteLength(page)}));
 if(process.argv.includes('--test-only'))process.exit(0);}
if(!process.argv.includes('--skip-base'))execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit',env:{...process.env,BNT_ART:'arcade',BNT_OUT:'dist/arcade-base.html'}});
const out=await build({bundle:true,format:'iife',platform:'browser',target:'es2020',write:false,legalComments:'none',minify:true,entryPoints:['src/arcade/viewer-entry.js']});
const js=out.outputFiles[0].text;
if(/\b(?:import\s*\(|fetch\s*\(|new\s+WebSocket\s*\()/m.test(js))throw Error('Arcade viewer has an external runtime dependency');
const viewer=('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arcade race</title>'+fontTag+'<!-- CAREER TOKEN --></head><body><script>'+TUNE_BOOT+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>');
let html=await readFile('dist/arcade-base.html','utf8');
const inject='<script>globalThis.__BNT_ARCADE_VIEWER_HTML__='+JSON.stringify(viewer).replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--')+';</script>';
html=html.replace('<title>Blood and Thunder</title>','<title>Blood and Thunder Arcade</title>').replace('</head>',()=>inject+'</head>');
verifyOffline(html,js);
await writeFile('dist/blood-and-thunder-arcade.html',html);
console.log(JSON.stringify({file:'dist/blood-and-thunder-arcade.html',bytes:Buffer.byteLength(html),arcadeViewerBytes:Buffer.byteLength(viewer)}));
