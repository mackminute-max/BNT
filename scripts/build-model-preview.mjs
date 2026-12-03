// Model preview page for the model upgrade (Mack 2026-12-03): dist/arcade-model-preview.html.
// Turnaround thumbnails (JPEG, named like Orc_Male_Karthen.jpg) come from BNT_REF_THUMBS,
// by default the project files' arcade/model-upgrade/refthumbs folder.
import {build} from 'esbuild';import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
const DIR=process.env.BNT_REF_THUMBS||'/mnt/project-files/arcade/model-upgrade/refthumbs';
const refs={};try{for(const f of await readdir(DIR))if(f.endsWith('.jpg'))refs[f.slice(0,-4)]='data:image/jpeg;base64,'+(await readFile(DIR+'/'+f)).toString('base64');}catch{}
const t=await build({bundle:true,format:'iife',platform:'browser',target:'es2020',write:false,legalComments:'none',minify:true,entryPoints:['src/arcade/model-preview-entry.js']});
const js=t.outputFiles[0].text;if(/\b(?:import\s*\(|fetch\s*\(|new\s+WebSocket\s*\()/m.test(js))throw Error('Preview has an external runtime dependency');
const page='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Model upgrade</title></head><body><script>globalThis.__REFS__='+JSON.stringify(refs)+';</script><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
await mkdir('dist',{recursive:true});await writeFile('dist/arcade-model-preview.html',page);console.log(JSON.stringify({file:'dist/arcade-model-preview.html',bytes:Buffer.byteLength(page)}));
