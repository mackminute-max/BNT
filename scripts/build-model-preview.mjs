// Model preview page for the model upgrade (Mack 2026-12-03): dist/arcade-model-preview.html.
// The turnaround images come from Mack's refs folder (BNT_REFS, default the project files).
import {build} from 'esbuild';import {readFile,writeFile,mkdir} from 'node:fs/promises';
const REFS=process.env.BNT_REFS||'/mnt/project-files/arcade/refs';
const pick={orc:'ancestries/02_Orc/BNT_ART_Turnaround_Orc_Male_Karthen_01.png',horse:'beasts/01_Horse/BNT_ART_Turnaround_Beast_Horse_Base_01.png'};
const refs={};for(const[k,p]of Object.entries(pick)){try{refs[k]='data:image/png;base64,'+(await readFile(REFS+'/'+p)).toString('base64');}catch{refs[k]='';}}
const t=await build({bundle:true,format:'iife',platform:'browser',target:'es2020',write:false,legalComments:'none',minify:true,entryPoints:['src/arcade/model-preview-entry.js']});
const js=t.outputFiles[0].text;if(/\b(?:import\s*\(|fetch\s*\(|new\s+WebSocket\s*\()/m.test(js))throw Error('Preview has an external runtime dependency');
const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Model upgrade sample</title></head><body><script>globalThis.__REFS__='+JSON.stringify(refs)+';</script><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
await mkdir('dist',{recursive:true});await writeFile('dist/arcade-model-preview.html',page);console.log(JSON.stringify({file:'dist/arcade-model-preview.html',bytes:Buffer.byteLength(page)}));
