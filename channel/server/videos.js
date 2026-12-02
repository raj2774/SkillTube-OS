// Videos on the content board: create, edit, move between stages, keep versions of long text.
import * as store from './store.js';
import { uid, now, str, num, bad, fromBase64 } from './util.js';

const CHECKLIST = {
  idea: [['idea_angle', 'Angle is clear'], ['idea_offer', 'Knows what it leads to']],
  outline: [['out_hook', 'Hook written'], ['out_chapters', 'Chapters set'], ['out_cta', 'Call to action placed']],
  script: [['scr_draft', 'Full draft'], ['scr_stories', 'Placeholders filled with real stories'], ['scr_read', 'Read out loud once']],
  filming: [['film_script', 'Script final'], ['film_broll', 'B-roll list ready'], ['film_recorded', 'Recorded']],
  editing: [['edit_rough', 'Rough cut'], ['edit_captions', 'Captions'], ['edit_final', 'Final cut exported']],
  packaging: [['pack_title', 'Title picked'], ['pack_thumb', 'Thumbnail done'], ['pack_desc', 'Description and tags'], ['pack_end', 'End screen and cards']],
  scheduled: [['sched_uploaded', 'Uploaded'], ['sched_time', 'Publish time set'], ['sched_pinned', 'Pinned comment ready']],
  published: [['pub_pinned', 'Pinned comment posted'], ['pub_shared', 'Shared with the list'], ['pub_review', 'Checked the numbers after 48 hours']],
};
const TEXT = { title: 200, angle: 2000, hook: 1500, pillar: 80, format: 80, cta: 500, why: 1500, notes: 20000, outline: 40000, script: 120000, description: 5000, pinned: 800, chapters: 3000 };
const LONG = ['outline', 'script', 'description', 'notes'];
const FILE_RE = /^[a-z0-9_]+\.(png|jpg|webp)$/;

const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const isUrl = (s) => /^https?:\/\/[^\s]+$/i.test(s);
const bool = (v) => v === true;

function cleanTitles(list) {
  return (Array.isArray(list) ? list : []).slice(0, 40).map((t) => ({ id: str(t && t.id, 20) || uid('t_'), text: str(t && t.text, 160), framework: str(t && t.framework, 120), why: str(t && t.why, 300), picked: bool(t && t.picked), at: str(t && t.at, 40) || now() })).filter((t) => t.text);
}
function cleanHooks(list) {
  return (Array.isArray(list) ? list : []).slice(0, 12).map((h) => ({ id: str(h && h.id, 20) || uid('h_'), text: str(h && h.text, 900), type: str(h && h.type, 60), why: str(h && h.why, 300), picked: bool(h && h.picked) })).filter((h) => h.text);
}
function cleanThumbs(list) {
  return (Array.isArray(list) ? list : []).slice(0, 16).map((t) => {
    const images = (Array.isArray(t && t.images) ? t.images : []).filter((f) => FILE_RE.test(f)).slice(0, 6);
    const image = t && FILE_RE.test(t.image || '') ? t.image : images[0] || null;
    return { id: str(t && t.id, 20) || uid('th_'), concept: str(t && t.concept, 900), focal: str(t && t.focal, 200), emotion: str(t && t.emotion, 160), composition: str(t && t.composition, 400), colors: str(t && t.colors, 200), pairs: str(t && t.pairs, 200), image, images: image && !images.includes(image) ? [image, ...images].slice(0, 6) : images, picked: bool(t && t.picked), uploaded: bool(t && t.uploaded), at: str(t && t.at, 40) || now() };
  }).filter((t) => t.concept || t.image);
}
function cleanSources(list) {
  return (Array.isArray(list) ? list : []).slice(0, 6).map((s) => ({ kind: str(s && s.kind, 20), id: str(s && s.id, 40), title: str(s && s.title, 200), channel: str(s && s.channel, 120), outlier: Number(s && s.outlier) || null, views: Number(s && s.views) || 0, thumb: str(s && s.thumb, 400), url: str(s && s.url, 400) })).filter((s) => s.title);
}

function blank(fields = {}) {
  const stage = store.STAGES.includes(fields.stage) ? fields.stage : 'idea';
  const v = {
    id: uid('v_'), title: '', stage, angle: '', hook: '', pillar: '', format: '', cta: '', why: '', notes: '', outline: '', script: '', length: store.get().settings.defaultLength || 10,
    titles: [], thumbs: [], hooks: [], description: '', tags: [], pinned: '', chapters: '', due: '', publishAt: '', publishedUrl: '', publishedAt: null,
    sourceIdea: null, sources: [], checklist: {}, versions: {}, order: 0, createdAt: now(), updatedAt: now(),
  };
  apply(v, fields, { initial: true });
  return v;
}

// Copies allowed fields onto a video. Long text keeps the previous value as a version every 20 minutes of editing.
function apply(v, b, { initial = false } = {}) {
  for (const [k, n] of Object.entries(TEXT)) {
    if (b[k] === undefined) continue;
    const next = str(b[k], n);
    if (!initial && LONG.includes(k) && next !== v[k] && String(v[k] || '').trim()) {
      const list = (v.versions[k] = v.versions[k] || []);
      const last = list[0] && Date.parse(list[0].at);
      if (!last || Date.now() - last > 20 * 60000) { list.unshift({ at: now(), by: 'Autosave', text: v[k] }); v.versions[k] = list.slice(0, 10); }
    }
    v[k] = k === 'title' ? next.replace(/\s+/g, ' ') : next;
  }
  if (b.stage !== undefined && store.STAGES.includes(b.stage) && b.stage !== v.stage) {
    v.stage = b.stage;
    if (!initial) v.order = Math.max(0, ...store.get().videos.filter((x) => x.stage === b.stage && x.id !== v.id).map((x) => x.order || 0)) + 1;
    if (b.stage === 'published' && !v.publishedAt) v.publishedAt = now();
  }
  if (b.length !== undefined) v.length = num(b.length, 1, 180, v.length || 10);
  if (b.due !== undefined) v.due = isDay(str(b.due, 10)) ? str(b.due, 10) : '';
  if (b.publishAt !== undefined) { const s = str(b.publishAt, 30); v.publishAt = s && !Number.isNaN(Date.parse(s)) ? s : ''; }
  if (b.publishedUrl !== undefined) { const s = str(b.publishedUrl, 400); v.publishedUrl = isUrl(s) ? s : ''; }
  if (b.tags !== undefined) v.tags = (Array.isArray(b.tags) ? b.tags : String(b.tags).split(',')).map((t) => str(t, 80).replace(/^#/, '')).filter(Boolean).slice(0, 30);
  if (b.titles !== undefined) v.titles = cleanTitles(b.titles);
  if (b.hooks !== undefined) v.hooks = cleanHooks(b.hooks);
  if (b.shots !== undefined) {
    const KINDS = ['a-roll', 'b-roll', 'screen', 'graphic', 'insert'];
    v.shots = (Array.isArray(b.shots) ? b.shots : []).slice(0, 120).map((s) => ({ id: str(s && s.id, 20) || uid('s_'), section: str(s && s.section, 120), kind: KINDS.includes(s && s.kind) ? s.kind : 'b-roll', shot: str(s && s.shot, 500), line: str(s && s.line, 200), props: str(s && s.props, 200), done: bool(s && s.done), mine: bool(s && s.mine) })).filter((s) => s.shot);
  }
  if (b.thumbs !== undefined) {
    // Keeps any image drawn while this edit was on its way, so picking a concept never drops a fresh drawing.
    const prev = new Map((v.thumbs || []).map((t) => [t.id, t]));
    v.thumbs = cleanThumbs(b.thumbs).map((t) => {
      const p = prev.get(t.id); if (!p) return t;
      const fresh = (p.images || []).filter((f) => !t.images.includes(f));
      if (!fresh.length) return t;
      const images = [...fresh, ...t.images].slice(0, 6);
      return { ...t, images, image: p.image && images.includes(p.image) ? p.image : images[0] };
    });
  }
  if (b.sources !== undefined) v.sources = cleanSources(b.sources);
  if (b.checklist && typeof b.checklist === 'object') { const all = Object.values(CHECKLIST).flat().map((x) => x[0]); v.checklist = {}; for (const k of all) if (b.checklist[k] === true) v.checklist[k] = true; }
  if (b.sourceIdea !== undefined) v.sourceIdea = str(b.sourceIdea, 20) || null;
  if (b.order !== undefined) v.order = num(b.order, 0, 1e6, v.order || 0);
  v.updatedAt = now();
  return v;
}

function find(d, id) { const v = d.videos.find((x) => x.id === id); if (!v) throw bad('That video is no longer on your board. It may have been deleted in another tab.', 404, { label: 'Open the board', href: '#videos' }); return v; }

function create(fields) {
  if (!str(fields.title, 200)) throw bad('Give the video a working title first.', 400);
  return store.mutate((d) => {
    const v = blank(fields);
    v.order = Math.max(0, ...d.videos.filter((x) => x.stage === v.stage).map((x) => x.order || 0)) + 1;
    d.videos.push(v);
    return v;
  });
}
const patch = (id, body) => store.mutate((d) => apply(find(d, id), body || {}));

function reorder(stage, ids) {
  if (!store.STAGES.includes(stage)) throw bad('Unknown stage.', 400);
  return store.mutate((d) => {
    (Array.isArray(ids) ? ids : []).slice(0, 500).forEach((id, i) => {
      const v = d.videos.find((x) => x.id === id); if (!v) return;
      if (v.stage !== stage) { v.stage = stage; if (stage === 'published' && !v.publishedAt) v.publishedAt = now(); }
      v.order = i + 1; v.updatedAt = now();
    });
    return d.videos;
  });
}

function restore(id, field, index) {
  if (!LONG.includes(field)) throw bad('Only outlines, scripts, descriptions and notes have versions.', 400);
  return store.mutate((d) => {
    const v = find(d, id); const list = (v.versions[field] = v.versions[field] || []);
    const pick = list[Number(index)]; if (!pick) throw bad('That version is gone. Reload the page to see the current list.', 404);
    const cur = v[field];
    list.splice(Number(index), 1);
    if (String(cur || '').trim()) list.unshift({ at: now(), by: 'Before restore', text: cur });
    v.versions[field] = list.slice(0, 10);
    v[field] = pick.text; v.updatedAt = now();
    return v;
  });
}

function remove(id) {
  return store.mutate((d) => {
    const v = find(d, id);
    d.videos = d.videos.filter((x) => x.id !== id);
    for (const i of d.ideas) if (i.videoId === id) { i.videoId = null; i.status = 'saved'; }
    for (const c of d.chats) if (c.videoId === id) c.videoId = null;
    // Drawn or uploaded images only this video used.
    const used = new Set(d.videos.flatMap((x) => (x.thumbs || []).flatMap((t) => t.images || (t.image ? [t.image] : []))));
    // They are removed from Cloud storage once the board without them is saved.
    store.dropMedia((v.thumbs || []).flatMap((t) => t.images || (t.image ? [t.image] : [])).filter((f) => !used.has(f)));
    return { deleted: id };
  });
}

// Turns an idea into a video on the board.
function fromIdea(ideaId) {
  return store.mutate((d) => {
    const i = d.ideas.find((x) => x.id === ideaId);
    if (!i) throw bad('That idea is gone. Reload the page to see the current list.', 404);
    if (i.videoId && d.videos.some((v) => v.id === i.videoId)) return { video: d.videos.find((v) => v.id === i.videoId), idea: i, existed: true };
    // The idea's bullet points go into the notes, where the outline and script read them.
    const pts = Array.isArray(i.points) ? i.points.filter(Boolean) : [];
    const v = blank({ title: i.title, angle: i.angle, hook: i.hook, why: i.why, pillar: i.pillar, format: i.format, cta: i.cta, sources: i.sources, sourceIdea: i.id, notes: pts.length ? 'Points to cover:\n' + pts.map((p) => '- ' + p).join('\n') : '' });
    v.titles = cleanTitles([{ text: i.title, framework: i.framework, why: 'From the idea', picked: true }, ...(i.alt_titles || []).map((t) => ({ text: t, framework: '', why: 'Alternative from the idea' }))]);
    if (i.thumbnail) v.thumbs = cleanThumbs([{ concept: i.thumbnail }]);
    if (i.hook) v.hooks = cleanHooks([{ text: i.hook, type: 'From the idea', picked: true }]);
    v.order = Math.max(0, ...d.videos.filter((x) => x.stage === 'idea').map((x) => x.order || 0)) + 1;
    d.videos.push(v);
    i.status = 'added'; i.videoId = v.id; i.addedAt = now();
    return { video: v, idea: i };
  });
}

// Saves an uploaded thumbnail (data URL) in Cloud storage under media/.
async function upload(id, dataUrl, label) {
  const m = String(dataUrl || '').match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw bad('Upload a PNG, JPG or WebP image.', 400);
  const buf = fromBase64(m[2]);
  if (buf.length > 6 * 1024 * 1024) throw bad('That image is over 6 MB. Export it smaller (1280 by 720 is plenty) and upload again.', 413);
  find(store.get(), id);
  const file = uid('up_') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
  await store.putMedia(file, buf, 'image/' + m[1]);
  try {
    return store.mutate((d) => {
      const v = find(d, id);
      v.thumbs = [{ id: uid('th_'), concept: str(label, 120) || 'Uploaded thumbnail', focal: '', emotion: '', composition: '', colors: '', pairs: '', image: file, images: [file], picked: !(v.thumbs || []).some((t) => t.picked), uploaded: true, at: now() }, ...(v.thumbs || [])].slice(0, 16);
      v.updatedAt = now();
      return v;
    });
  } catch (e) { store.dropMedia([file]); throw e; }
}

export { CHECKLIST, create, patch, reorder, restore, remove, fromIdea, upload, FILE_RE, LONG };
