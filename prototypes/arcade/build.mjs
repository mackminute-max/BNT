// Builds the standalone arcade prototype into one offline HTML file.
// Needs three r170:  npm i --no-save three@0.170.0  (then: node prototypes/arcade/build.mjs [out.html])
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const here = new URL('.', import.meta.url);
const require = createRequire(import.meta.url);
const threeSrc = readFileSync(require.resolve('three').replace(/three\.(cjs|module\.js)$/, 'three.cjs'), 'utf8');
const three = '(function(){var module={exports:{}},exports=module.exports;' + threeSrc + ';window.THREE=module.exports;})();';
const out = readFileSync(new URL('shell.html', here), 'utf8')
  .replace('<script>/*THREE*/</script>', () => '<script>' + three + '</script>')
  .replace('<script>/*GAME*/</script>', () => '<script>' + readFileSync(new URL('game.js', here), 'utf8') + '</script>');
const dest = process.argv[2] || 'blood-and-thunder-arcade.html';
writeFileSync(dest, out);
console.log('wrote', dest, (out.length / 1e6).toFixed(2) + ' MB');
