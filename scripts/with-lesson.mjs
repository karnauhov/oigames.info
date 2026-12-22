// Add reviewed web renditions to a fresh Astro build, or preview a separate pack.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, lstatSync } from 'node:fs';
import { base, origin } from '../src/site.mjs';
import { resolve, join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [pack, target] = process.argv.slice(2);
const release = pack === '--release' && !target;
assert(release || (pack && target), 'Expected --release or a lesson pack and a new preview directory');
const dist = resolve(root, 'dist');
const src = join(root, 'src/lesson');
const out = release ? dist : resolve(target);
const input = release ? join(src,'web') : resolve(pack);
if (!release) assert(!existsSync(out) && !out.startsWith(dist) && !out.startsWith(input));
assert(!existsSync(join(dist,'lesson')), 'Start with a fresh Astro build');
const data = JSON.parse(readFileSync(join(src, 'catalog.json')));
const locales = Object.keys(data.languages);
const files = JSON.parse(readFileSync(join(input, 'files.json')));
const scenes = JSON.parse(readFileSync(join(input, 'chapters.json')));
const toJSON = obj => JSON.stringify(obj).replaceAll('<','\\u003c');
const media = 'lesson/';
const site = locale => locale + '/labyrinth/';
const clock = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0');
const lessonTitle = {es:'Laberinto',en:'Labyrinth',uk:'Лабіринт'};
const css = '<link rel="stylesheet" href="'+base+media+'player.css">';
const script = (obj,name) => '<script type="application/json" id="lesson-data">'+toJSON(obj)+'</script><script defer src="'+base+media+name+'.js"></script>';
const setup = {rooms:data.rooms,rules:data.rules,demo:scenes.find(s=>s.id==='demo').time};
for (const l of locales) setup[l]={watch:data[l].watch,from:data[l].from};
for (const n of [...Object.values(data.rules),...Object.values(data.rooms),...data.chapters.map(c=>c[0])]) {
  assert(scenes.some(s=>s.time===n), 'Missing episode at '+n);
}
for (const p of scenes) {
  assert(/^\{lang\}\/labyrinth\/(turn\/|rules\/#[a-z]+|cards\/([a-g][0-6]\/)?)$/.test(p.path));
}
function output(path,buf) {
  const name=join(out,path);
  mkdirSync(dirname(name),{recursive:true});
  writeFileSync(name,buf,{flag:'wx'});
}
for (const l of locales) {
  const f=files.renditions[l];
  const bytes=readFileSync(join(input,l+'.mp4'));
  assert.equal(bytes.length,f.size);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
  assert(bytes.length<100*1024**2 && bytes.indexOf('moov')>0 && bytes.indexOf('moov')<bytes.indexOf('mdat'));
  const vtt=readFileSync(join(input,l+'.vtt'),'utf8');
  assert(vtt.startsWith('WEBVTT') && vtt.includes('-->'));
  output(media+l+'.vtt',vtt);
  output(media+l+'.mp4',bytes);
}
const poster=readFileSync(join(input,'poster.webp'));
assert.equal(poster.subarray(8,12).toString(),'WEBP');
output(media+'poster.webp',poster);
for (const name of ['entry.js','player.js','player.css']) output(media+name,readFileSync(join(src,name)));
function copySite(dir) {
  for (const name of readdirSync(dir)) {
    const path=join(dir,name);
    const f=lstatSync(path);
    if(f.isDirectory()){if(path!==join(out,'lesson'))copySite(path);continue;}
    assert(f.isFile() && f.nlink===1);
    const rel=relative(dist,path);
    if(name!=='index.html'){if(!release)output(rel,readFileSync(path));continue;}
    let html=readFileSync(path,'utf8');
    const stylesheet = html.includes('data-view="catalog"') ? 'catalog.css' : 'guide.css';
    assert(html.includes('href="'+base+stylesheet+'"'));
    if(/data-view="(home|rules|turn|card|cards)"/.test(html)&&html.includes('data-game="labyrinth"')){
      html=html.replace('</head>',css+script(setup,'entry')+'</head>');
    }
    if(release)writeFileSync(path,html);
    else output(rel,html);
  }
}
copySite(dist);
const videoURL=l=>origin+base+site(l)+'video/';
const alternates=locales.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+videoURL(l)+'">').join('');
const sitemap=join(out,'sitemap.xml');
const links=locales.map(l=>'<url><loc>'+videoURL(l)+'</loc></url>').join('\n');
writeFileSync(sitemap,readFileSync(sitemap,'utf8').replace('</urlset>',links+'\n</urlset>'));
for (const [i,l] of locales.entries()) {
  const t=data[l], path=base+site(l);
  const title=lessonTitle[l]+' · '+t.title;
  const options=locales.map(lang=>'<option value="'+lang+'" lang="'+lang+'">'+data.languages[lang]+'</option>').join('');
  const auto='<option value="auto">'+t.auto+' ('+l.toUpperCase()+')</option>';
  const chapters=data.chapters.map(c=>'<button type="button" data-second="'+c[0]+'"><small>'+clock(c[0])+'</small><span>'+c[i+1]+'</span></button>').join('');
  const language=locales.map(x=>'<a data-film-lang lang="'+x+'" hreflang="'+x+'" href="'+base+site(x)+'video/" '+(x===l?'aria-current="page"':'')+'>'+data.languages[x]+'</a>').join('');
  const settings={edition:data.edition,duration:data.duration,languages:data.languages,[l]:t,
    scenes:scenes.map(c=>[c.time,c.path.split('/labyrinth/')[1]])};
  const page=`<!doctype html><html lang="${l}"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | OI Games</title><meta name="robots" content="noindex,nofollow">
<link rel="canonical" href="${videoURL(l)}">${alternates}
<meta property="og:title" content="${title} | OI Games"><meta property="og:url" content="${videoURL(l)}">
<meta property="og:image" content="${origin+base+media}poster.webp">
<link rel="icon" type="image/png" href="${base}favicon.png">
<link rel="stylesheet" href="${base}guide.css">${css}${script(settings,'player')}</head>
<body><div id="book" class="film-book"><header>
<a class="brand" href="${path}" aria-label="OI Games"><img src="${base}art/oi.webp" alt=""><span>OI Games</span></a>
<nav class="film-langs">${language}</nav></header>
<main><div class="film-heading"><a id="lesson-return" class="back" href="${path}"><i class="chevron" aria-hidden="true"></i>${t.back}</a><h1>${title}</h1></div>
<div class="film-grid"><section class="film-stage" aria-label="${t.title}">
<div class="film-caption"><span>06:22</span><span id="lesson-now">${data.chapters[0][i+1]}</span></div>
<div class="film-view"><div class="film-screen">
<video hidden playsinline preload="none" id="lesson-film" aria-label="${title}"></video>
<button type="button" id="lesson-cover"><img src="${base}${media}poster.webp" alt=""><span class="film-play" id="lesson-when">${t.play}</span></button>
</div><div id="lesson-caption" hidden></div></div>
<p role="alert" id="lesson-message" hidden>${t.error}</p>
<div class="film-settings">
<label>${t.audio}<select id="lesson-audio">${auto}${options}</select></label>
<label>${t.captions}<select id="lesson-cc">${auto}${options}<option value="off">${t.off}</option></select></label>
</div>
<div class="footlinks"><a id="lesson-rules" href="${path}rules/">${t.text}</a><button type="button" id="lesson-restart" hidden>${t.restart}</button></div>
<noscript><a class="btn primary" href="${base}${media}${l}.mp4">${t.watch} · MP4</a></noscript>
</section>
<nav class="film-chapters" aria-label="${t.chapters}"><h2>${t.chapters}<small>06:22</small></h2>${chapters}</nav>
</div></main></div></body></html>`;
  output(site(l)+'video/index.html',page);
}
console.log('Lesson',out,files.mix);
