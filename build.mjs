import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';

const pages=process.argv.includes('--pages');
const file=path=>new URL(path,import.meta.url);
const read=async path=>(await readFile(file(path),'utf8')).replaceAll('\r\n','\n');
const write=(path,data)=>writeFile(file(path),data);

// Local demo from cloneyou/ulip-point-lines. Keep the supplied file intact and
// use its actual generators, GLSL and draw loop without a CDN or runtime eval.
const demo=await read('reference/botanical-point-lines.html');
const hash=createHash('sha256').update(demo).digest('hex');
if(hash!=='e970b2fee3b773134a3719b2ea1e6f6e1cc05dc9248bcac7fd7391046db52f7d')
  throw Error('Expected botanical-point-lines.html from cloneyou/ulip-point-lines 8892198');
function section(start,end,within=''){
  const scope=demo.indexOf(within);
  const from=demo.indexOf(start,scope),to=demo.indexOf(end,from);
  if(scope<0 || from<0 || to<0)throw Error('Missing demo section: '+start);
  return demo.slice(from,to);
}
// Keep the demo's stem paths, botanical frames and species-specific petal
// parameters. The local samplers run inside those frames, before upload.
const worker=[
  section('const TAU =','const cv ='),
  section('let _s =','let PTS ='),
  section('function frame(center, axis)', 'function buildLilyScene()')
    .replace('function addStem(', 'function sampleStem('),
  // Keep the archived lily on the original sampler, including its random
  // sequence and the source positions used to connect the fine lines.
  section('function buildLilyScene()', 'function addRose(')
    .replaceAll('addStem(', 'sampleStem('),
  section('function addRose(', '  for (let k = 0; k < 520; k++)'),
  section('  for (let idx = 0; idx < nPetals;', '    const S = petalSurface(o);','function addRose('),
  '    rosePetal(fr,o,t,printRose[variant]??teaRose[variant]??pal,opts.aperture??1);\n  }\n}',
  section('function buildRoseScene()', '  const blooms ='),
  '  const blooms=roseHeads;',
  section('  for (const b of blooms)', '  addLeaf([-0.12, -1.25','function buildRoseScene()'),
  '  roseFoliage();\n}',
  section('function addSpiderFloret(', '    const S = petalSurface(o);','function addSpiderFloret('),
  '    spiderPetal(fr,o);\n  }\n  stamens(fr,L,umbelUpWorld);\n}',
  section('function addSpiderUmbel(', 'function buildSpiderLilyScene()'),
  section('function addSunflower(', '  const nDiscPts ='),
  '  sunflowerDisc(fr,discR,baseAz);',
  section('  for (let k = 0; k < nRay; k++)', '    const S = petalSurface(o);'),
  '    rayPetal(fr,o,layer);\n  }\n}',
  section('function buildSunflowerScene()', '  const blooms ='),
  '  const blooms=sunHeads;',
  section('  for (const b of blooms)', 'function addLavenderSpike(','function buildSunflowerScene()'),
  section('function buildLavenderScene()', 'function addHydrangeaFloret('),
  await read('src/botany.js'),
  section('const FLOWER_META =','const FLOWER_KEYS ='),
  await read('src/reel-worker.js')
].join('\n');
// The opaque pass ignores alpha. Clip waiting lily points before they pile
// up at the stem, leaving line endpoints intact and the open pose unchanged.
const lilyMotion=section('void main()', '\n`;', 'const VS =')
  .replace('void main()', 'void reelLily()')
  .replace('float inv = 1.0 - b;', `if (uAlpha == 1.0 && b <= 0.035) {
    gl_Position = vec4(2., 2., 0., 1.);
    gl_PointSize = 1.;
    vC = vec4(0.);
    return;
  }
  float inv = 1.0 - b;`)
  .replace('0.45 + 0.55 * fade', 'smoothstep(.035, .20, b) * (.45 + .55 * fade)');
// A source checkout has the published ciphertext but never the original pictures.
const sealed=await read('src/letter.sealed').catch(error=>{
  if(error.code!=='ENOENT')throw error;
  return read('docs/letter.sealed');
});
if(sealed.length<60 || Buffer.from(sealed,'base64').toString('base64')!==sealed)
  throw Error('Invalid encrypted letter');
const letter=(await read('src/letter.js')).replace('__SEALED_LETTER__',pages?'':sealed);
const viewer=[
  '// Local build · cloneyou/ulip-point-lines @ 88921985e6ae27ed85f8816439668d229fa58641',
  'try {',
  // Preserve black outside the bouquet via CSS so distant blossoms can pass behind it.
  section('const cv =','let _s =').replace('alpha: false','alpha: true'),
  'const VS='+JSON.stringify(section('attribute vec3 aPos','void main()')+lilyMotion+'\n'+await read('src/unfurl.glsl'))+';',
  'const FS='+JSON.stringify(await read('src/grain.glsl'))+';',
  section('function compileShader(', 'const B = {'),
  section('function bindBuf(', 'const FLOWER_META ='),
  section('const bloom =','function applyFlowerGeometry'),
  section('function frameLoop(now)', '  if (!paused) t += dt;'),
  '  const elapsed=dt*playbackRate; if(!paused)t+=elapsed;',
  '  advanceBloom(elapsed); const {ax,ay}=frameCamera(dt); const B=FLOWER_META[currentFlower].layers;',
  section('  const cy = Math.cos(ay)', '  requestAnimationFrame(frameLoop);')
    .replace('gl.clearColor(0, 0, 0, 1);','gl.clearColor(0, 0, 0, 0);')
    .replace('gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);',
      'gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);')+'}',
  'const workerSource='+JSON.stringify(worker)+';',
  await read('src/reel.js'),
  '} catch(error) { document.querySelector("#status").textContent="Unable to start the bouquet. Check WebGL support in your browser."; console.error(error); }',
  letter
].join('\n');
const css=[section('<style>','  #badge {').slice(7),await read('src/reel.css'),await read('src/letter.css')].join('\n');

// Inline the renderer so both editions work at any project subpath.
const page=(await read('index.html'))
  .replace('<html lang="en">','<html lang="en" data-motion="on">')
  .replace('<link rel="stylesheet" href="studio.css">',()=>`<style>${css}</style>`)
  .replace('<script defer src="bouquet.js"></script>','')
  .replace('</body>',()=>`<script>\n${viewer}\n</script>\n</body>`);
if(pages){
  await mkdir(file('docs/'),{recursive:true});
  const allowed=new Set(['index.html','letter.sealed','.nojekyll']);
  const extras=(await readdir(file('docs/'))).filter(name=>!allowed.has(name));
  if(extras.length)throw Error('Unexpected files in docs/: '+extras.join(', '));
  if(page.includes(sealed) || /__SEALED_LETTER__|src\/notes|data:image\/jpeg;base64,/.test(page))
    throw Error('Unexpected picture data or unresolved template in the Pages entry point');
  await write('docs/letter.sealed',sealed);
  await write('docs/.nojekyll','');
  await write('docs/index.html',page);
  console.log('GitHub Pages ready in docs/. The encrypted pictures load on demand.');
}else{
  await mkdir(file('dist/'),{recursive:true});
  await write('bouquet.js',viewer);
  await write('studio.css',css);
  await write('dist/index.html',page);
  console.log('Offline viewer ready in dist/index.html.');
}
