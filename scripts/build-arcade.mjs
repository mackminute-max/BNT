// Arcade build: the full game (same management layer and saves code) with live,
// controller-driven races. Writes dist/blood-and-thunder-arcade.html.
// It runs the normal build with arcade art (assets-arcade/ over assets/), then
// embeds the arcade race viewer next to it.
import {build} from 'esbuild';import {readFile,writeFile} from 'node:fs/promises';import {execFileSync} from 'node:child_process';import {verifyOffline} from './p2/assets.mjs';
// Standalone race test page (no career): dist/arcade-race-test.html.
{const t=await build({bundle:true,format:'iife',platform:'browser',target:'es2020',write:false,legalComments:'none',minify:true,entryPoints:['src/arcade/test-entry.js']});
 const tj=t.outputFiles[0].text;if(/\b(?:import\s*\(|fetch\s*\(|new\s+WebSocket\s*\()/m.test(tj))throw Error('Arcade test page has an external runtime dependency');
 const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#120c08"><script>'+tj.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
 await writeFile('dist/arcade-race-test.html',page);console.log(JSON.stringify({file:'dist/arcade-race-test.html',bytes:Buffer.byteLength(page)}));
 if(process.argv.includes('--test-only'))process.exit(0);}
if(!process.argv.includes('--skip-base'))execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit',env:{...process.env,BNT_ART:'arcade',BNT_OUT:'dist/arcade-base.html'}});
const out=await build({bundle:true,format:'iife',platform:'browser',target:'es2020',write:false,legalComments:'none',minify:true,entryPoints:['src/arcade/viewer-entry.js']});
const js=out.outputFiles[0].text;
if(/\b(?:import\s*\(|fetch\s*\(|new\s+WebSocket\s*\()/m.test(js))throw Error('Arcade viewer has an external runtime dependency');
const viewer=('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arcade race</title><!-- CAREER TOKEN --></head><body><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>');
let html=await readFile('dist/arcade-base.html','utf8');
const inject='<script>globalThis.__BNT_ARCADE_VIEWER_HTML__='+JSON.stringify(viewer).replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--')+';</script>';
html=html.replace('<title>Blood and Thunder</title>','<title>Blood and Thunder Arcade</title>').replace('</head>',()=>inject+'</head>');
verifyOffline(html,js);
await writeFile('dist/blood-and-thunder-arcade.html',html);
console.log(JSON.stringify({file:'dist/blood-and-thunder-arcade.html',bytes:Buffer.byteLength(html),arcadeViewerBytes:Buffer.byteLength(viewer)}));
