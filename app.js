const SEED = [];
const KEY = 'dc-reading-order-v1', CK = 'dc-reading-order-closed';
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const allEraIds = DATA.map((_, ei) => 'e' + (ei + 1));

const TIER_LABELS = {
  "essential": "Essential",
  "recommended": "Recommended",
  "deep-cut": "Deep Cut"
};
const TIERS = new Set(Object.keys(TIER_LABELS));

let done, closed, query = '';
let statusFilter = null; // null | 'todo' | 'done'
let onlyEv = false;
const activeTiers = new Set();

try {
  const s = localStorage.getItem(KEY);
  const c = localStorage.getItem(CK);
  done = new Set(s ? JSON.parse(s) : SEED.map(t => 'e1:' + slug(t)));
  closed = new Set(c !== null ? JSON.parse(c) : allEraIds);
} catch (e) {
  done = new Set(SEED.map(t => 'e1:' + slug(t)));
  closed = new Set(allEraIds);
}
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...done]));
    localStorage.setItem(CK, JSON.stringify([...closed]));
  } catch (e) {}
};

// assign ids
DATA.forEach((e, ei) => {
  e.id = 'e' + (ei + 1);
  e.items.forEach(r => { if (r.t) r.id = e.id + ':' + slug(r.t); });
});
const all = DATA.flatMap(e => e.items.filter(r => r.t));
const el = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CHECK = '<svg viewBox="0 0 24 24"><path d="M4 12l5 5L20 6"/></svg>';

function syncToggleLabel() {
  const anyOpen = DATA.some(e => !closed.has(e.id));
  el('toggleAll').textContent = anyOpen ? 'Collapse all' : 'Expand all';
}

function syncFilterChips() {
  const isAll = !statusFilter && !onlyEv && activeTiers.size === 0;
  document.querySelectorAll('#filters .chip').forEach(c => {
    const f = c.dataset.f;
    let on = false;
    if (f === 'all') on = isAll;
    else if (f === 'todo' || f === 'done') on = statusFilter === f;
    else if (f === 'ev') on = onlyEv;
    else if (TIERS.has(f)) on = activeTiers.has(f);
    c.classList.toggle('on', on);
  });
}

function eraBarLabel(e) {
  if (e.kind === 'sa') return 'Standalone';
  if (e.kind === 'precrisis') return 'Pre-Crisis';
  const m = e.title.match(/ERA (\d+)/i);
  return m ? 'Era ' + m[1] : e.title;
}

function eraKindClass(e) {
  if (e.kind === 'sa') return 'sa';
  if (e.kind === 'precrisis') return 'precrisis';
  return '';
}

function renderPrep(prep) {
  if (!prep) return '';
  const sections = prep.sections.map(s => `
    <div class="prep-sec">
      <h4>${esc(s.h)}</h4>
      <p>${esc(s.b)}</p>
    </div>`).join('');
  return `<span class="prep-wrap" data-prep>
    <span class="badge b-prep" role="button" tabindex="0">${esc(prep.label || '📖 Read Before')}</span>
    <div class="prep-pop">
      <div class="prep-head">${esc(prep.title)}</div>
      ${sections}
    </div>
  </span>`;
}

function build() {
  el('erabar').innerHTML = DATA.map(e => `<button class="erabtn" data-e="${e.id}" data-kind="${esc(e.kind || 'era')}">${e.emoji} ${esc(eraBarLabel(e))}<i></i></button>`).join('');
  el('main').innerHTML = DATA.map(e => `
  <section class="era ${eraKindClass(e)}" id="${e.id}">
    <div class="eh" data-toggle="${e.id}">
      <span class="em">${e.emoji}</span><h2>${esc(e.title)}</h2>
      <span class="cnt"></span><button class="mark" data-mark="${e.id}">Mark all</button><span class="car">▾</span>
    </div>
    <div class="eprog"><i></i></div>
    <div class="list">${e.items.map(r => r.divider ? `<div class="div" data-div>${esc(r.divider)}</div>` : card(e, r)).join('')}</div>
  </section>`).join('');
  [...document.querySelectorAll('.era')].forEach(s => { if (closed.has(s.id)) s.classList.add('closed'); });
  syncFilterChips();
}

function card(e, r) {
  const tier = r.tier || 'recommended';
  const tierLabel = TIER_LABELS[tier] || tier;
  return `<div class="card ${r.ev ? 'ev' : ''} ${r.new ? 'new' : ''} ${r.indentable ? 'indent' : ''}" data-id="${r.id}" data-text="${esc((r.t + ' ' + r.lead + ' ' + r.n + ' ' + tierLabel + ' ' + (r.tag || '')).toLowerCase())}">
    <div class="cb">${CHECK}</div>
    <div class="info"><h3>${esc(r.t)}${renderPrep(r.prep)}<span class="badge b-tier-${esc(tier)}">${esc(tierLabel)}</span>${r.tag ? `<span class="badge b-tag">${esc(r.tag)}</span>` : ''}${r.ev ? '<span class="badge b-ev">Key event</span>' : ''}${r.p ? `<span class="badge b-pg">📖 ${r.p.toLocaleString()} pages${r.pn ? ' · ' + esc(r.pn) : ''}</span>` : ''}</h3>
    <p>${r.lead ? `<b>${esc(r.lead)}</b> — ` : ''}${esc(r.n)}</p></div></div>`;
}

function refresh() {
  const tot = all.length, d = all.filter(r => done.has(r.id)).length;
  const hasFilter = Boolean(statusFilter || onlyEv || activeTiers.size > 0);
  el('sDone').textContent = d;
  el('sTotal').textContent = tot;
  el('sPct').textContent = Math.round(d / tot * 100) + '%';
  el('bigfill').style.width = (d / tot * 100) + '%';
  let visible = 0;
  DATA.forEach(e => {
    const sec = el(e.id), rows = e.items.filter(r => r.t), ed = rows.filter(r => done.has(r.id)).length;
    sec.querySelector('.cnt').textContent = ed + ' / ' + rows.length;
    sec.querySelector('.eprog i').style.width = (ed / rows.length * 100) + '%';
    const b = document.querySelector(`.erabtn[data-e="${e.id}"]`);
    b.querySelector('i').style.width = (ed / rows.length * 100) + '%';
    b.classList.toggle('full', ed === rows.length);
    let secVis = 0, lastDiv = null, divVis = 0;
    [...sec.querySelectorAll('.list > *')].forEach(n => {
      if (n.hasAttribute('data-div')) { if (lastDiv) lastDiv.style.display = divVis ? '' : 'none'; lastDiv = n; divVis = 0; return; }
      const r = all.find(x => x.id === n.dataset.id), isDone = done.has(r.id);
      n.classList.toggle('done', isDone);
      let show = true;
      if (statusFilter === 'todo') show = !isDone;
      else if (statusFilter === 'done') show = isDone;
      if (show && onlyEv) show = !!r.ev;
      if (show && activeTiers.size > 0) show = activeTiers.has(r.tier || 'recommended');
      if (show && query) show = n.dataset.text.includes(query);
      n.style.display = show ? '' : 'none';
      if (show) { secVis++; divVis++; }
    });
    if (lastDiv) lastDiv.style.display = divVis ? '' : 'none';
    sec.style.display = secVis ? '' : 'none';
    visible += secVis;
    sec.querySelector('[data-mark]').textContent = ed === rows.length ? 'Unmark all' : 'Mark all';
    if (query || hasFilter) sec.classList.remove('closed');
    else sec.classList.toggle('closed', closed.has(e.id));
  });
  syncToggleLabel();
  el('empty').style.display = visible ? 'none' : 'block';
  save();
}

function toast(m) {
  const t = el('toast');
  t.textContent = m;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}

function checkEraComplete(id) {
  const e = DATA.find(x => x.id === id), rows = e.items.filter(r => r.t);
  if (rows.every(r => done.has(r.id))) toast('💥 ' + e.title.split(':')[0] + ' COMPLETE!');
}

el('main').addEventListener('click', ev => {
  const mk = ev.target.closest('[data-mark]');
  if (mk) {
    ev.stopPropagation();
    const e = DATA.find(x => x.id === mk.dataset.mark), rows = e.items.filter(r => r.t);
    const allDone = rows.every(r => done.has(r.id));
    rows.forEach(r => allDone ? done.delete(r.id) : done.add(r.id));
    refresh();
    if (!allDone) checkEraComplete(e.id);
    return;
  }
  const th = ev.target.closest('[data-toggle]');
  if (th) {
    const id = th.dataset.toggle;
    closed.has(id) ? closed.delete(id) : closed.add(id);
    refresh();
    return;
  }
  const prep = ev.target.closest('[data-prep]');
  if (prep) {
    ev.stopPropagation();
    if (ev.target.closest('.b-prep')) {
      const wasOpen = prep.classList.contains('open');
      document.querySelectorAll('[data-prep].open').forEach(p => p.classList.remove('open'));
      if (!wasOpen) prep.classList.add('open');
    }
    return;
  }
  const c = ev.target.closest('.card');
  if (c) {
    const id = c.dataset.id;
    done.has(id) ? done.delete(id) : done.add(id);
    refresh();
    if (done.has(id)) checkEraComplete(id.split(':')[0]);
  }
});

el('erabar').addEventListener('click', ev => {
  const b = ev.target.closest('.erabtn');
  if (!b) return;
  closed.delete(b.dataset.e);
  refresh();
  el(b.dataset.e).scrollIntoView();
});

el('filters').addEventListener('click', ev => {
  const b = ev.target.closest('.chip');
  if (!b) return;
  const f = b.dataset.f;
  if (f === 'all') {
    statusFilter = null;
    onlyEv = false;
    activeTiers.clear();
  } else if (f === 'todo' || f === 'done') {
    statusFilter = statusFilter === f ? null : f;
  } else if (f === 'ev') {
    onlyEv = !onlyEv;
  } else if (TIERS.has(f)) {
    activeTiers.has(f) ? activeTiers.delete(f) : activeTiers.add(f);
  }
  syncFilterChips();
  refresh();
});

el('q').addEventListener('input', e => {
  query = e.target.value.trim().toLowerCase();
  refresh();
});

el('toggleAll').addEventListener('click', () => {
  const anyOpen = DATA.some(e => !closed.has(e.id));
  DATA.forEach(e => anyOpen ? closed.add(e.id) : closed.delete(e.id));
  refresh();
});

el('reset').addEventListener('click', () => {
  if (confirm('Reset all reading progress?')) {
    done = new Set();
    refresh();
  }
});

document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== el('q')) {
    e.preventDefault();
    el('q').focus();
  }
});

document.addEventListener('click', ev => {
  if (!ev.target.closest('[data-prep]')) {
    document.querySelectorAll('[data-prep].open').forEach(p => p.classList.remove('open'));
  }
});

// Guide Expand All Button
el('expandAllGuide').addEventListener('click', () => {
  const cards = document.querySelectorAll('.g-card');
  const allOpen = Array.from(cards).every(c => c.hasAttribute('open'));
  cards.forEach(c => allOpen ? c.removeAttribute('open') : c.setAttribute('open', ''));
  el('expandAllGuide').textContent = allOpen ? 'Expand All Info' : 'Collapse All Info';
});

build();
refresh();