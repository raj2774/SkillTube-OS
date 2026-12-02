// Settings: you, daily ideas, scripts, writing rules and your data.
import { brand, isAppBackup } from '../brand.js';
import { S, bus, emit, go, refresh, Study, connectMine, isMyChannel } from '../core.js';
import { api, inDemo } from '../api.js';
import { esc, debounce, toast, toastErr, confirmBox, download, readFile, modal, errHTML } from '../ui.js';
import { icon } from '../icons.js';

const RULES = [
  ['dashes', 'No long dashes', 'Commas, colons and full stops instead.'],
  ['exclaim', 'No exclamation marks', 'Calm and confident reads better on camera.'],
  ['emoji', 'No emojis', 'In titles, descriptions and scripts.'],
  ['hype', 'No hype words', 'Skips words like game changer, unlock and supercharge.'],
  ['contrast', 'No "not this, but that" lines', 'The pattern that makes writing sound machine made.'],
  ['oneCta', 'One call to action per video', 'Each script points at a single next step.'],
];
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;

export const title = () => 'Settings';

export function render(el) {
  const root = document.createElement('div');
  root.className = 'page';
  el.append(root);
  let savedTimer = null;

  const zones = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return []; } })();

  function draw() {
    const s = S.st.settings;
    const acct = S.st.account || {}; const demo = inDemo();
    const zoneList = zones.length ? (zones.includes(s.tz) ? zones : [s.tz, ...zones]) : [];
    root.innerHTML = `<div class="pagehead"><div><h1>Settings</h1><p>Changes save as you make them. <span class="savest" data-save aria-live="polite"></span></p></div></div>
      <section class="set"><div><h3>You</h3><p>Shown in the app and used when the AI talks to you.</p></div><div class="opts2">
        <label class="field"><span>Your name</span><input class="in" data-k="name" value="${esc(s.name)}" placeholder="First name" maxlength="80" autocomplete="given-name"></label>
        <label class="field"><span>Channel link</span><input class="in" data-k="channel" value="${esc(s.channel)}" placeholder="https://www.youtube.com/@yourchannel" maxlength="300" inputmode="url"><em data-chst></em></label>
      </div></section>
      <section class="set"><div><h3>Look</h3><p>Light or dark. The top bar switch does the same.</p></div><div class="opts2">
        <div class="row" role="group" aria-label="Theme"><button type="button" class="chip" data-look="light" aria-pressed="${s.theme !== 'dark'}">${icon('sun')}Light</button><button type="button" class="chip" data-look="dark" aria-pressed="${s.theme === 'dark'}">${icon('moon')}Dark</button></div>
      </div></section>
      <section class="set"><div><h3>Daily ideas</h3><p>Once a day the AI reads the outliers and your Channel DNA, then leaves fresh ideas on Today.</p></div><div class="opts2">
        <label class="line"><span>Make ideas every morning<em>${S.st.profile ? 'Written the first time you open ' + brand.name + ' after the Ready from hour.' : 'Starts once your Channel DNA is built.'}</em></span><span class="switch"><input type="checkbox" data-k="autoIdeas" ${s.autoIdeas ? 'checked' : ''} aria-label="Make ideas every morning"><i></i></span></label>
        <div class="grid2">
          <label class="field"><span>Ideas per day</span><select class="in" data-k="ideasPerDay" data-num>${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === s.ideasPerDay ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="field"><span>Ready from</span><select class="in" data-k="ideasHour" data-num>${Array.from({ length: 24 }, (_, i) => i).map((h) => `<option value="${h}" ${h === s.ideasHour ? 'selected' : ''}>${hourLabel(h)}</option>`).join('')}</select></label>
        </div>
        <label class="field"><span>Timezone</span>${zoneList.length ? `<select class="in" data-k="tz">${zoneList.map((z) => `<option value="${esc(z)}" ${z === s.tz ? 'selected' : ''}>${esc(z.replace(/_/g, ' '))}</option>`).join('')}</select>` : `<input class="in" data-k="tz" value="${esc(s.tz)}" placeholder="Europe/Helsinki">`}<em>Decides when a new day starts for ideas and the calendar.</em></label>
      </div></section>
      <section class="set"><div><h3>Scripts and thumbnails</h3><p>Used for read times, the teleprompter, script length and thumbnail ideas.</p></div><div class="opts2">
        <div class="grid2">
          <label class="field"><span>Speaking pace (words per minute)</span><input class="in" type="number" min="90" max="220" step="5" data-k="wpm" data-num value="${s.wpm}"><em>150 is a calm talking pace.</em></label>
          <label class="field"><span>Usual video length (minutes)</span><input class="in" type="number" min="1" max="180" data-k="defaultLength" data-num value="${s.defaultLength}"><em>New scripts aim for this.</em></label>
        </div>
        <label class="field"><span>Text on thumbnails</span><select class="in" data-k="thumbText"><option value="none" ${s.thumbText !== 'short' ? 'selected' : ''}>No text, the image does the work</option><option value="short" ${s.thumbText === 'short' ? 'selected' : ''}>Up to three words</option></select></label>
      </div></section>
      <section class="set"><div><h3>Writing rules</h3><p>Every idea, title, outline and script follows these. They apply on top of the voice in your Channel DNA.</p></div><div class="opts2">
        ${RULES.map(([k, l, h]) => `<label class="line"><span>${esc(l)}<em>${esc(h)}</em></span><span class="switch"><input type="checkbox" data-rule="${k}" ${s.rules[k] ? 'checked' : ''} aria-label="${esc(l)}"><i></i></span></label>`).join('')}
      </div></section>
      <section class="set"><div><h3>Your data</h3><p>${demo ? 'This is the demo, so everything here is a sample channel saved in this browser only. It is cleared when you leave the demo.' : 'Everything is saved in this app\'s Cloud storage, with a copy kept for each of the last 14 days. API keys are kept separately and never included in exports.'}</p></div><div class="opts2">
        <div class="row wrap">
          <button type="button" class="btn" data-export>${icon('download')}Export everything</button>
          <label class="btn" style="cursor:pointer">${icon('upload')}Import a backup<input type="file" accept="application/json,.json" data-import hidden></label>
        </div>
        <p class="meta">Export saves ideas, videos with their outlines and scripts, chats, Channel DNA, tracked channels and settings as one JSON file. Import replaces what is here with the file.</p>
        <div class="row wrap" style="margin-top:8px"><button type="button" class="btn ghost danger" data-reset>${icon('trash')}Start fresh</button></div>
      </div></section>
      ${demo ? `<section class="set"><div><h3>Demo</h3><p>There is no account or password in the demo. Start over to put the sample channel back the way it was, or leave the demo to sign in.</p></div><div class="opts2"><div class="row wrap"><a class="btn" href="#demo/over">${icon('refresh')}Start the demo over</a><a class="btn" href="#lock">${icon('logout')}Leave the demo</a></div></div></section>` : `<section class="set"><div><h3>Account</h3><p>${acct.email ? `You sign in with <b>${esc(acct.email)}</b>. ` : ''}Your work and keys are private to this account. Changing the password signs out every other device.</p></div><div class="opts2"><div class="row wrap"><button type="button" class="btn" data-pass>${icon('key')}Change password</button><button type="button" class="btn" data-lock>${icon('logout')}Sign out</button></div></div></section>`}`;
    chHint();
  }

  const saved = () => {
    const el2 = root.querySelector('[data-save]'); if (!el2) return;
    el2.innerHTML = `${icon('check')}Saved`;
    clearTimeout(savedTimer); savedTimer = setTimeout(() => { el2.innerHTML = ''; }, 2000);
  };
  // The line under Channel link: what happens to the link, and what happened when it was read.
  let chBusy = false; let chErr = null;
  const chHint = () => {
    const el3 = root.querySelector('[data-chst]'); if (!el3) return;
    const st = S.st; const link = String((root.querySelector('[data-k="channel"]') || {}).value || '').trim();
    const open = '<a href="#outliers/mine">Open the channel study</a>';
    if (chBusy) el3.innerHTML = '<span class="spin sm"></span> Reading the channel';
    else if (chErr) el3.innerHTML = `${esc(chErr.message || 'That channel could not be read.')}${chErr.fix && chErr.fix.href ? ` <a href="${esc(chErr.fix.href)}">${esc(chErr.fix.label)}</a>` : ''}`;
    else if (st.channel && (!link || isMyChannel(link))) el3.innerHTML = `Connected: ${esc(st.channel.title)}. ${Study.running ? 'Studying its niche, topics and performance now.' : st.study ? open + '.' : Study.error ? `The study did not finish. ${open} to try again.` : st.ai && st.ai.connected ? open + '.' : 'Add an AI key in <a href="#connections">Connections</a> to have it studied.'}`;
    else if (inDemo()) el3.textContent = 'The demo keeps its sample channel. With your own account, the channel is read and studied as soon as you add the link.';
    else if (!st.channelSource) el3.innerHTML = 'Add a YouTube key or an Apify token in <a href="#connections/youtube">Connections</a>, and this channel is read and studied by itself.';
    else el3.textContent = 'Press Enter or click away. ' + brand.name + ' reads the channel, then studies its niche, topics and performance.';
  };
  async function linkChannel(link) {
    chErr = null;
    if (!link || inDemo() || !S.st.channelSource || isMyChannel(link) || chBusy) { chHint(); return; }
    chBusy = true; chHint();
    try { const res = await connectMine(link); toast(`Connected ${res.channel.title}.${res.studyNeeded ? ' Studying it now.' : ''}`); }
    catch (e) { chErr = e; }
    chBusy = false; chHint();
  }
  async function patch(body, revert) {
    try {
      const res = await api('PATCH', '/api/settings', body);
      S.st.settings = res.settings;
      saved(); emit('counts');
    } catch (e) { if (revert) revert(); toastErr(e); }
  }
  const pending = {};
  const typed = debounce(() => { const b = { ...pending }; for (const k of Object.keys(pending)) delete pending[k]; patch(b); }, 600);

  root.addEventListener('input', (e) => {
    const i = e.target;
    if (i.matches('input.in[data-k]:not([type=number])')) { pending[i.dataset.k] = i.value; typed(); }
  });
  root.addEventListener('change', async (e) => {
    const i = e.target;
    if (i.matches('[data-rule]')) { const k = i.dataset.rule; const was = !i.checked; patch({ rules: { [k]: i.checked } }, () => { i.checked = was; }); return; }
    if (i.matches('[data-import]')) { const f = i.files[0]; i.value = ''; if (f) importFile(f); return; }
    if (!i.dataset.k) return;
    const k = i.dataset.k;
    if (i.type === 'checkbox') { const was = !i.checked; patch({ [k]: i.checked }, () => { i.checked = was; }); return; }
    if (i.type === 'number') {
      const lo = +i.min; const hi = +i.max; let v = Math.round(Number(i.value));
      if (!Number.isFinite(v)) v = S.st.settings[k];
      v = Math.max(lo, Math.min(hi, v)); i.value = v;
      patch({ [k]: v }); return;
    }
    if (i.tagName === 'SELECT') { const was = S.st.settings[k]; patch({ [k]: i.dataset.num !== undefined ? Number(i.value) : i.value }, () => { i.value = was; }); return; }
    if (pending[k] !== undefined) typed.flush();
    if (k === 'channel') linkChannel(i.value.trim());
  });
  root.addEventListener('click', async (e) => {
    const t = e.target;
    const th = t.closest('[data-look]');
    if (th) {
      const v = th.dataset.look;
      S.st.settings.theme = v; emit('theme');
      root.querySelectorAll('[data-look]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === v)));
      patch({ theme: v });
      return;
    }
    if (t.closest('[data-export]')) {
      try {
        const data = await api('GET', '/api/export');
        download(`channel-os-backup-${S.st.today || new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json');
        toast('Backup downloaded. Keep it somewhere safe.');
      } catch (er) { toastErr(er); }
      return;
    }
    if (t.closest('[data-reset]')) { resetDialog(); return; }
    if (t.closest('[data-pass]')) { passDialog(); return; }
    if (t.closest('[data-lock]')) {
      try { await api('POST', '/api/auth/logout'); } catch { /* sign out on this screen anyway */ }
      go('#lock');
    }
  });

  async function importFile(f) {
    let data;
    try { data = JSON.parse(await readFile(f, 'text')); } catch { toastErr({ message: 'That file is not a ' + brand.name + ' backup. Pick the JSON file made with Export everything.', fix: { label: 'Try another file', href: null } }, () => root.querySelector('[data-import]').click()); return; }
    if (!data || !isAppBackup(data.app)) { toastErr({ message: 'That file is not a ' + brand.name + ' backup. Pick the JSON file made with Export everything.', fix: { label: 'Try another file', href: null } }, () => root.querySelector('[data-import]').click()); return; }
    const n = (x) => (Array.isArray(x) ? x.length : 0);
    const cnt = (x, w) => `${n(x)} ${w}${n(x) === 1 ? '' : 's'}`;
    const ok = await confirmBox('Replace everything with this backup?', `It has ${cnt(data.videos, 'video')}, ${cnt(data.ideas, 'idea')} and ${cnt(data.chats, 'chat')}${data.exportedAt ? `, saved ${String(data.exportedAt).slice(0, 10)}` : ''}. What is here now is replaced, so export first if you want to keep it. API keys stay as they are.`, { ok: 'Replace', danger: true });
    if (!ok) return;
    try {
      await api('POST', '/api/import', { data });
      await refresh();
      emit('theme');
      toast('Backup restored.');
      go('#today');
    } catch (er) { toastErr(er); }
  }

  function passDialog() {
    modal({
      title: 'Change password',
      body: `<p class="muted">Other devices sign out and need the new password. This one stays signed in.</p>
        <div class="stack" style="margin-top:16px">
          <label class="field"><span>Current password</span><input class="in" type="password" data-cur autocomplete="current-password"></label>
          <label class="field"><span>New password</span><input class="in" type="password" data-new autocomplete="new-password" maxlength="72"><em>At least 8 characters.</em></label>
          <label class="field"><span>New password again</span><input class="in" type="password" data-new2 autocomplete="new-password" maxlength="72"></label>
        </div>
        <div data-err></div>`,
      actions: [{ label: 'Cancel', value: false }, {
        label: 'Change password', primary: true,
        onClick: async ({ bd }) => {
          const val = (k) => bd.querySelector(`[data-${k}]`).value;
          const say = (m) => { bd.querySelector('[data-err]').innerHTML = `<p class="errline">${esc(m)}</p>`; return false; };
          if (!val('cur')) return say('Type your current password first.');
          if (val('new').length < 8) return say('Use at least 8 characters for the new password.');
          if (val('new') !== val('new2')) return say('The two new passwords do not match. Type the same one in both boxes.');
          try {
            await api('POST', '/api/auth/change', { current: val('cur'), next: val('new') });
            toast('Password changed. Other devices are signed out.');
            return true;
          } catch (er) {
            if (['short', 'long'].includes(er.code)) return say(er.message);
            bd.querySelector('[data-err]').innerHTML = errHTML(er);
            return false;
          }
        },
      }],
    });
  }

  function resetDialog() {
    modal({
      title: 'Start fresh?',
      body: `<p class="muted">This deletes every idea, video, outline, script, chat, tracked channel and your Channel DNA. Settings go back to the defaults. Export first if you might want any of it back.</p>
        <label class="field" style="margin-top:16px"><span>Type RESET to confirm</span><input class="in" data-confirm autocomplete="off" spellcheck="false" autocapitalize="characters"></label>
        ${inDemo() ? '' : '<label class="check"><input type="checkbox" data-keys><span>Also remove the API keys in Connections</span></label>'}
        <div data-err></div>`,
      actions: [{ label: 'Cancel', value: false }, {
        label: 'Delete everything', danger: true,
        onClick: async ({ bd }) => {
          const box = bd.querySelector('[data-confirm]');
          if (box.value.trim() !== 'RESET') { bd.querySelector('[data-err]').innerHTML = '<p class="errline">Type RESET in capitals to confirm.</p>'; box.focus(); return false; }
          try {
            await api('POST', '/api/reset', { confirm: 'RESET', keys: !!bd.querySelector('[data-keys]:checked') });
            await refresh(); emit('theme');
            toast('Everything was cleared. Start with the Channel DNA cards.', { fix: { label: 'Open Channel DNA', href: '#dna' } });
            go('#today');
            return true;
          } catch (er) { toastErr(er); return false; }
        },
      }],
    });
  }

  const onState = () => { if (!root.contains(document.activeElement)) draw(); };
  bus.addEventListener('state', onState);
  const onCh = (e) => { if (e.detail && e.detail.error) chErr = e.detail.error; chHint(); };
  bus.addEventListener('study', onCh); bus.addEventListener('channel', onCh);
  draw();
  return () => { typed.flush && Object.keys(pending).length && typed.flush(); clearTimeout(savedTimer); bus.removeEventListener('state', onState); bus.removeEventListener('study', onCh); bus.removeEventListener('channel', onCh); };
}
