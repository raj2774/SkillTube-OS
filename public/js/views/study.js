// The channel study panel on Tracked channels: niche, topics and performance of the creator's own channel.
import { S, Study, studyChannel } from '../core.js';
import { esc, fmtN, mult, ago, errHTML } from '../ui.js';
import { icon } from '../icons.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const list = (title, xs) => (xs && xs.length ? `<div><h3 class="flabel">${title}</h3><ul class="tips">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '');

export function studyHTML() {
  const st = S.st; const s = st.study && st.channel && st.study.channelId === st.channel.channelId ? st.study : null;
  const ai = st.ai && st.ai.connected;
  const head = (right = '') => `<div class="sechead"><h2 class="sec">Channel study</h2>${right}<p>What your own videos show about your niche, your topics and how each one performs. Ideas, titles and scores read this too.</p></div>`;
  if (Study.running) return `${head()}<div class="panel strun"><span class="spin"></span><div><b>Studying your channel</b><p class="meta">${esc(Study.status || 'Reading your recent videos')}. This takes about a minute and keeps going while you use other pages.</p></div></div>`;
  if (!s) {
    return `${head()}${Study.error ? errHTML(Study.error, null) : ''}<div class="callout" ${Study.error ? 'style="margin-top:12px"' : ''}><span class="ico">${icon('trending')}</span><div class="grow"><h3>${Study.error ? 'The study did not finish' : 'Your channel has not been studied yet'}</h3><p>${ai ? 'The AI sorts your recent videos into topics and shows which ones beat your typical video.' : 'The study is written by an AI, so it needs a key first. It takes about two minutes to add.'}</p></div>${ai ? `<button type="button" class="btn primary" data-study>${icon('sparkle')}${Study.error ? 'Try again' : 'Study my channel'}</button>` : '<a class="btn primary" href="#connections">Open Connections</a>'}</div>`;
  }
  const p = s.perf || {}; const top = Math.max(1, ...s.topics.map((t) => t.multiple));
  const trend = p.trend == null ? ['Not yet', 'Needs 15 videos over a week old'] : [`${p.trend > 0 ? '+' : ''}${p.trend}%`, 'Last 10 videos against the 10 before'];
  return `${head(`<button type="button" class="btn sm" data-study>${icon('refresh')}Study again</button>`)}
    <div class="panel study">
      <p class="flabel">Your niche</p><p class="stniche">${esc(s.niche)}</p>${s.audience ? `<p class="staud">${esc(s.audience)}</p>` : ''}
      ${s.summary ? `<p class="stsum">${esc(s.summary)}</p>` : ''}
      <div class="kpis" style="margin-top:18px">
        <div class="kpi"><b class="tnum">${fmtN(p.typical || 0)}</b><span>Typical video</span><em>Median views, long videos</em></div>
        <div class="kpi"><b class="tnum">${p.uploads90 || 0}</b><span>Uploads in 90 days</span><em>${p.shorts ? plural(p.shorts, 'Short') + ' in the last ' + p.videos : p.length ? 'Usually ' + p.length + ' minutes long' : 'Long videos only'}</em></div>
        <div class="kpi"><b class="tnum">${p.hits || 0}</b><span>${p.hits === 1 ? 'Video' : 'Videos'} at 2x or more</span><em>Out of ${plural(p.long || 0, 'long video')}</em></div>
        <div class="kpi"><b class="tnum">${trend[0]}</b><span>Trend</span><em>${trend[1]}</em></div>
      </div>
      <h3 class="flabel" style="margin-top:22px">Your topics, best first</h3>
      <div class="sttopics">${s.topics.map((t) => `<div class="sttopic">
          <div class="row between"><b>${esc(t.name)}</b><span class="tnum">${mult(t.multiple)} typical</span></div>
          <div class="meter" role="img" aria-label="${esc(t.name)}: ${t.multiple} times your typical video"><i style="width:${Math.max(4, Math.round((t.multiple / top) * 100))}%"></i></div>
          <p class="meta">${plural(t.count, 'video')}, ${t.share}% of your uploads · best: ${esc(t.best.title)} (${mult(t.best.outlier)})</p>
          ${t.note ? `<p class="meta">${esc(t.note)}</p>` : ''}</div>`).join('')}</div>
      <div class="stcols">${list('Working', s.working)}${list('Not working', s.notWorking)}${list('Make more of', s.next)}</div>
      <p class="meta" style="margin-top:16px">Studied ${esc(ago(s.at))}${s.by ? ` with ${esc(s.by)}` : ''} from ${plural(s.basis, 'long video')}${s.sorted < s.basis ? `, ${s.sorted} of them sorted into topics` : ''}. The AI names the niche and the topics from your titles. Every number is counted from your channel. It cannot see thumbnails or the videos.</p>
    </div>`;
}
