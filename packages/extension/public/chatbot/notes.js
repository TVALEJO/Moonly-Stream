const $ = (id) => document.getElementById(id);
const get = async (k, d) => (await kstore.get(k))[k] ?? d;
const fmtDT = (t) => new Date(t).toLocaleString('es', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const fmtT = (t) => new Date(t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
let current = null;

// Todo se construye con nodos (createElement + texto): nada de HTML en cadenas.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false && x !== ''));
  return el;
}
const inline = (s) => s.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? h('b', null, p) : p));
function md(text) {
  const box = h('div', { class: 'md' });
  let list = null;
  for (const line of String(text || '').split('\n')) {
    const li = line.match(/^\s*[-*•]\s+(.*)/);
    if (li) { if (!list) box.append((list = h('ul'))); list.append(h('li', null, inline(li[1]))); continue; }
    list = null;
    const hd = line.match(/^(#{1,4})\s+(.*)/);
    if (hd) box.append(h('h' + Math.min(4, hd[1].length + 1), null, inline(hd[2])));
    else if (line.trim()) box.append(h('p', null, inline(line)));
  }
  return box;
}
const mut = (text) => h('p', { class: 'mut' }, text);

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function call(msg, label) {
  $('msg').textContent = label + '…';
  const r = await kmsg(msg).catch((e) => ({ ok: false, error: e.message }));
  $('msg').textContent = r?.ok ? '✓ Listo' : `✗ ${r?.error || 'error'}`;
  setTimeout(() => { $('msg').textContent = ''; }, 4000);
  return r;
}

const personSlug = (n) => String(n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'desconocido';
const hostsOf = (it) => (it.hosts?.length ? it.hosts : [it.name]);

async function loadPeople() {
  const people = await get('people', {});
  const idx = await get('sessIndex', []);
  for (const it of idx) for (const h of hostsOf(it)) {          // por si hay streams sin registrar en el índice
    const k = personSlug(h);
    if (!people[k]) people[k] = { name: h, channels: [it.slug], first: it.start, last: it.start };
  }
  for (const k of Object.keys(people)) people[k].n = idx.filter((it) => hostsOf(it).some((h) => personSlug(h) === k)).length;
  return people;
}

async function renderNav() {
  const people = await loadPeople();
  const list = Object.entries(people).sort((a, b) => (b[1].last || 0) - (a[1].last || 0));
  $('nav').replaceChildren(h('div', { class: 'lbl' }, 'Bitácora · personas'));
  for (const [slug, p] of list) {
    $('nav').append(h('button', { class: slug === current ? 'on' : '', onclick: () => { current = slug; renderNav(); renderPerson(slug); } },
      h('span', { class: 'av' }, p.name.slice(0, 1).toUpperCase()),
      h('span', null, p.name, h('small', null, `${p.n} stream(s) · ${(p.channels || []).map((c) => 'kick/' + c).join(', ')}`))));
  }
  if (!current && list.length) { current = list[0][0]; renderNav(); renderPerson(current); }
}

function splitStory(text) {
  const m = String(text || '').match(/##\s*Quién es\s*\n+([\s\S]*?)(?=\n##|$)/i);
  return m ? { story: m[1].trim(), rest: text.replace(m[0], '').trim() } : { story: '', rest: text || '' };
}

async function renderPerson(slug) {
  const people = await loadPeople();
  const p = people[slug] || { name: slug, channels: [] };
  const prof = await get('prof:' + slug, null);
  const idx = (await get('sessIndex', [])).filter((it) => hostsOf(it).some((h) => personSlug(h) === slug));
  const { story, rest } = splitStory(prof?.text);
  const askBtn = h('button', { class: 'b' }, 'Preguntar');
  const q = h('input', { placeholder: `Ej: ¿qué sabes de ${p.name}?` });
  const answer = h('div', { class: 'answer' });
  const chips = [`Dime todo lo que sabes de ${p.name}`, '¿Qué pasó en su último stream?', '¿Quiénes son sus amigos o su familia?', '¿Qué le gusta?']
    .map((t) => h('button', { onclick: () => ask(t) }, t));
  const rebuild = h('button', { class: 'b g' }, 'Actualizar historia');
  const exportAll = h('button', { class: 'b g' }, 'Exportar (.md)');
  const sessions = idx.map((it) => {
    const others = hostsOf(it).filter((n) => personSlug(n) !== slug);
    return h('div', { class: 'sess', onclick: () => renderSession(it.key) },
      h('b', null, fmtDT(it.start)),
      it.end ? null : h('span', { class: 'tag live' }, 'en curso'),
      others.length ? h('span', { class: 'tag' }, `con ${others.join(', ')}`) : null,
      h('br'), h('span', { class: 'mut' }, it.title || ''));
  });
  $('main').replaceChildren(
    h('div', { class: 'who' }, h('div', { class: 'av big' }, p.name.slice(0, 1).toUpperCase()),
      h('div', null, h('h2', null, p.name),
        h('div', { class: 'mut' }, `${idx.length} stream(s) · ${(p.channels || []).map((c) => 'kick.com/' + c).join(', ')}${prof?.updated ? ' · historia actualizada ' + fmtDT(prof.updated) : ''}`))),
    h('div', { class: 'card story' }, h('h3', null, 'Quién es'),
      story ? md(story) : mut('La historia se escribe sola al terminar cada live en el que aparece. También puedes pulsar «Actualizar historia».')),
    h('div', { class: 'card' }, h('h3', null, 'Pregúntale a la bitácora'),
      h('div', { class: 'ask' }, q, askBtn), h('div', { class: 'chips' }, chips), answer),
    rest ? h('div', { class: 'card' }, md(rest)) : null,
    h('div', { class: 'btns' }, rebuild, exportAll),
    h('h3', { style: 'margin-top:22px' }, 'Streams'),
    h('div', { id: 'list' }, sessions));
  async function ask(text) {
    if (!text.trim()) return;
    q.value = text;
    answer.replaceChildren(mut('Pensando…'));
    const r = await kmsg({ type: 'journalAsk', slug, q: text }).catch((e) => ({ ok: false, error: e.message }));
    answer.replaceChildren(r?.ok ? md(r.answer) : mut(`✗ ${r?.error || 'error'}`));
  }
  askBtn.onclick = () => ask(q.value);
  q.onkeydown = (e) => { if (e.key === 'Enter') ask(q.value); };
  rebuild.onclick = async () => { await call({ type: 'journalProfile', slug }, 'Escribiendo la historia'); renderPerson(slug); };
  exportAll.onclick = async () => {
    let txt = `# ${p.name}\n\n${prof?.text || ''}\n\n---\n`;
    for (const it of idx) {
      const s = await get('sess:' + it.key, null);
      if (s) txt += `\n# Stream ${fmtDT(s.start)} — ${s.title}\n\n${s.summary || '(sin resumen)'}\n`;
    }
    download(`${slug}-bitacora.md`, txt);
  };
}

async function renderSession(key) {
  const s = await get('sess:' + key, null);
  if (!s) return;
  const back = h('button', { class: 'b g' }, '← Volver');
  const sum = h('button', { class: 'b' }, 'Generar resumen ahora');
  const exp = h('button', { class: 'b g' }, 'Exportar (.md)');
  const del = h('button', { class: 'b g' }, 'Borrar');
  $('main').replaceChildren(
    back,
    h('h2', { style: 'margin-top:12px' }, s.title || 'Stream'),
    h('div', { class: 'mut' }, `kick.com/${s.slug} · ${fmtDT(s.start)}${s.end ? ' – ' + fmtT(s.end) : ' (en curso o sin cerrar)'} · ${s.category || ''} · ${s.transcripts.length} min transcritos${s.hosts?.length ? ' · transmitieron: ' + [...new Set(s.hosts.map((x) => x.name))].join(', ') : ''}`),
    h('div', { class: 'btns' }, sum, exp, del),
    h('div', { class: 'card' }, h('h3', null, 'Resumen'),
      s.summary ? md(s.summary) : mut('Se genera al terminar el live, o pulsa “Generar resumen ahora”.')),
    h('div', { class: 'card' }, h('h3', null, 'Cada 10 minutos'),
      s.blocks.length
        ? s.blocks.map((b) => [h('h4', null, `${fmtT(b.from)}–${fmtT(b.to)}${b.host && s.hosts?.length > 1 ? ' · ' + b.host : ''}`), md(b.text)])
        : mut('Aún no hay bloques.')),
    h('div', { class: 'card' }, h('details', null, h('summary', null, 'Transcripción completa'),
      h('div', { class: 'tx' }, s.transcripts.map((x) => `[${fmtT(x.t)}] ${x.text}`).join('\n')))));
  back.onclick = () => (current ? renderPerson(current) : renderNav());
  sum.onclick = async () => { await call({ type: 'journalSummary', key }, 'Generando resumen'); renderSession(key); };
  exp.onclick = () => download(`${s.slug}-${new Date(s.start).toISOString().slice(0, 10)}.md`,
    `# ${s.name} — ${s.title}\n${fmtDT(s.start)}\n\n${s.summary || ''}\n\n## Cada 10 minutos\n${s.blocks.map((b) => `### ${fmtT(b.from)}–${fmtT(b.to)}\n${b.text}`).join('\n\n')}\n\n## Transcripción\n${s.transcripts.map((x) => `[${fmtT(x.t)}] ${x.text}`).join('\n')}\n`);
  del.onclick = async () => {
    if (!confirm('¿Borrar este stream de la bitácora? No se puede deshacer.')) return;
    await call({ type: 'journalDelete', key }, 'Borrando');
    renderNav(); if (current) renderPerson(current);
  };
}

renderNav();
