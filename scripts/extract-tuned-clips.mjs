// One-off helper (2026-12-05): pulls tuned candidate clips out of the sound-tuning test page into
// assets-arcade/sfx and the manifest. Usage: node scripts/extract-tuned-clips.mjs TUNING_PAGE.html clip1 clip2 ...
import {readFile,writeFile} from 'node:fs/promises';
const [,,page,...names]=process.argv;const t=await readFile(page,'utf8');
const man=JSON.parse(await readFile('assets-arcade/sfx/sfx-manifest.json','utf8'));
for(const n of names){
  const b=t.match(new RegExp('[,{]'+n+':"([A-Za-z0-9+/=]+)"'));
  const m=t.match(new RegExp('[,{]'+n+':\\{pack:"([^"]*)",src:"([^"]*)",dur:([0-9.]+),lic:"([^"]*)"\\}'));
  if(!b||!m)throw Error('missing '+n);
  await writeFile(`assets-arcade/sfx/${n}.mp3`,Buffer.from(b[1],'base64'));
  man[n]={kind:'shot',dur:+m[3],src:m[2],lic:m[4],pack:m[1]};
  console.log(n,m[1],m[3],m[4]);
}
await writeFile('assets-arcade/sfx/sfx-manifest.json',JSON.stringify(man,null,1));
