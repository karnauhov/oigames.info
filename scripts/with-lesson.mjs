// Add reviewed web renditions to a fresh Astro build, or preview a separate pack.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, lstatSync } from 'node:fs';
import { base, origin, editions } from '../src/site.mjs';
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
const book = editions[data.edition];
const episodes = {};
for (const scene of scenes) episodes[scene.rule] ??= scene.time;
// Some rules have their own explanation within a longer scene.
Object.assign(episodes, {
  F0:data.rooms.F0, 'STEP.BLOCKED':episodes['STEP.RETURN'], 'STEP.ALL':episodes['STEP.RETURN'],
  'SIGN.GAME':episodes.D5, 'SIGN.TOKEN':episodes.A1, 'GATE.MISS':171
});
const rules = {};
for (const key of Object.values(book.chapters).flat()) {
  const example = data.examples[key];
  const time = episodes[example || key];
  assert(Number.isFinite(time), 'Missing rule example ' + key);
  rules[key] = {time, example};
}
const rooms = {};
for (const [code, room] of Object.entries(book.cards)) {
  const example = room.effect ? rules[room.effect].example : 'GATE.CROSS';
  rooms[code] = code in data.rooms ? {time:data.rooms[code]} : {time:episodes[example], example};
  assert(Number.isFinite(rooms[code].time), 'Missing room example ' + code);
}
function entry(view, lang) {
  const props = {demo:episodes.S5};
  if (view === 'rules') Object.assign(props, {sections:data.rules, rules});
  if (view === 'card' || view === 'cards') props.rooms = rooms;
  for (const l of lang ? [lang] : locales) {
    const {watch,from,related} = data[l];
    const names = {};
    for (const {example} of Object.values(props.rules || props.rooms || {})) {
      if (example) names[example] = book.translations[l].text[example].short;
    }
    props[l] = {watch,from,related,names};
  }
  return script(props,'entry');
}
for (const n of [...Object.values(data.rules),...Object.values(data.rooms),...data.chapters.map(c=>c.start)]) {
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
    const view=html.match(/data-view="(home|rules|turn|card|cards)"/)?.[1];
    if(view && html.includes('data-game="labyrinth"')){
      html=html.replace('</head>',css+entry(view,html.match(/data-lang="([a-z]+)"/)?.[1])+'</head>');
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
for (const l of locales) {
  const t=data[l], path=base+site(l);
  const title=lessonTitle[l]+' · '+t.title;
  const options=locales.map(lang=>'<option value="'+lang+'" lang="'+lang+'">'+data.languages[lang]+'</option>').join('');
  const auto='<option value="auto">'+t.auto+' ('+l.toUpperCase()+')</option>';
  const id=data.youtube.byLanguage[l] ?? data.youtube.videoId;
  assert(/^[a-zA-Z0-9_-]{11}$/.test(id));
  const youtube='https://youtu.be/'+id;
  const chapters=data.chapters.map(c=>{
    assert(Number.isInteger(c.seek) && Math.abs(c.start-c.seek)<1 && c[l]);
    return '<button type="button" data-second="'+c.start+'" data-seek="'+c.seek+'"><small>'+clock(c.start)+'</small><span>'+c[l]+'</span></button>';
  }).join('');
  const language=locales.map(x=>'<a data-film-lang lang="'+x+'" hreflang="'+x+'" href="'+base+site(x)+'video/" '+(x===l?'aria-current="page"':'')+'>'+data.languages[x]+'</a>').join('');
  const settings={edition:data.edition,duration:data.duration,languages:data.languages,[l]:t,
    scenes:[...scenes, {time:episodes['GATE.MISS'],rule:'GATE.MISS',path:'{lang}/labyrinth/rules/#teleports'}]
    .sort((a,b)=>a.time-b.time).map(c=>{
      const path=c.path.split('/labyrinth/')[1];
      const rule='rule-'+c.rule.toLowerCase().replaceAll('.','-');
      const card=data.chapters.findLast(ch=>ch.start<=c.time).card;
      return [c.time,path.startsWith('rules/') ? 'rules/#'+rule : path,card?.toLowerCase()];
    })};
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
<div class="film-caption"><span>06:22</span><span id="lesson-now">${data.chapters[0][l]}</span></div>
<div class="film-view"><div class="film-screen">
<video hidden playsinline preload="none" id="lesson-film" aria-label="${title}"></video>
<button type="button" id="lesson-cover"><img src="${base}${media}poster.webp" alt=""><span class="film-play" id="lesson-when">${t.play}</span></button>
</div><div id="lesson-caption" hidden></div></div>
<p role="alert" id="lesson-message" hidden>${t.error}</p>
<div class="film-settings">
<label>${t.audio}<select id="lesson-audio">${auto}${options}</select></label>
<label>${t.captions}<select id="lesson-cc">${auto}${options}<option value="off">${t.off}</option></select></label>
</div>
<div class="footlinks"><a id="lesson-rules" href="${path}rules/">${t.text}</a><a id="lesson-card" hidden></a><button type="button" id="lesson-restart" hidden>${t.restart}</button></div>
<div class="film-youtube">
<div><a id="lesson-full" href="${youtube}" target="_blank" rel="noopener noreferrer"><img src="${base}art/youtube.png" alt="YouTube" width="29" height="20">${t.youtube}</a>
<a id="lesson-moment" hidden target="_blank" rel="noopener noreferrer"></a></div>
<p>${t.trackHint}</p>
</div>
<noscript><a class="btn primary" href="${base}${media}${l}.mp4">${t.watch} · MP4</a></noscript>
</section>
<nav class="film-chapters" aria-label="${t.chapters}"><h2>${t.chapters}<small>06:22</small></h2>${chapters}</nav>
</div></main></div></body></html>`;
  output(site(l)+'video/index.html',page);
}
console.log('Lesson',out,files.mix);
