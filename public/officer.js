// officer.js — shop transparency board over GET /api/shops/summary
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FLAG_ORDER = { RED: 0, AMBER: 1, OK: 2 };
const ICONS = {
  RED: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l6.6 11.7H1.4z" fill="currentColor"/><path d="M8 6.2v3.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.6" r=".95" fill="#fff"/></svg>',
  AMBER: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="currentColor"/><path d="M8 4.6v4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11" r=".95" fill="#fff"/></svg>',
  OK: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="currentColor"/><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const LABEL = {
  RED: { hi: 'जाँच ज़रूरी', en: 'Red' },
  AMBER: { hi: 'ध्यान दें', en: 'Amber' },
  OK: { hi: 'ठीक', en: 'OK' },
};
const FALLBACK_STATES = [{ code: 'UP', name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश' }, { code: 'BR', name: 'Bihar', nameHi: 'बिहार' }];
const kg = (n) => (n == null ? '—' : String(Math.round(Number(n) * 10) / 10));

const S = { shops: [], sort: { key: 'flag', dir: 'desc' } };

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function badge(flag) {
  const f = LABEL[flag] ? flag : 'OK';
  return `<span class="badge badge-${f.toLowerCase()}">${ICONS[f]}${LABEL[f].hi} · ${LABEL[f].en}</span>`;
}

function sorted() {
  const { key, dir } = S.sort;
  const sign = dir === 'asc' ? 1 : -1;
  return [...S.shops].sort((a, b) => {
    if (key === 'flag') {
      // "descending" severity = RED first
      const d = (FLAG_ORDER[a.flag] - FLAG_ORDER[b.flag]) * -sign;
      return d || b.shortPct - a.shortPct || b.totalShortKg - a.totalShortKg;
    }
    if (key === 'shopId') return String(a.shopId).localeCompare(String(b.shopId), 'en', { numeric: true }) * sign;
    return ((a[key] ?? 0) - (b[key] ?? 0)) * sign;
  });
}

function render() {
  const rows = sorted();
  for (const th of document.querySelectorAll('#shops th[data-key]')) {
    if (th.dataset.key === S.sort.key) th.setAttribute('aria-sort', S.sort.dir === 'asc' ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  }
  $('#sortSel').value = S.sort.key;
  const tbody = $('#shopRows');
  if (!rows.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">इस महीने कोई रिपोर्ट नहीं · No reports for this state and month yet.</td></tr>';
  } else {
    tbody.innerHTML = rows.map((s) => `
      <tr class="row-${esc(String(s.flag).toLowerCase())}">
        <td data-label="Shop"><span class="shop-id">${esc(s.shopId === 'unknown' ? '—' : s.shopId)}</span></td>
        <td data-label="Status">${badge(s.flag)}</td>
        <td data-label="रिपोर्टें · Reports">${esc(s.reports)} <span class="en" style="display:inline">(${esc(s.shortReports)} कम)</span></td>
        <td data-label="% कम · % short"><span class="pct"><span class="pct-bar" aria-hidden="true"><i style="width:${Math.min(100, Number(s.shortPct) || 0)}%"></i></span>${esc(s.shortPct)}%</span></td>
        <td data-label="औसत कमी · Avg short">${kg(s.avgShortKg)} kg</td>
        <td data-label="कुल कमी · Total short">${kg(s.totalShortKg)} kg</td>
      </tr>`).join('');
  }
  const total = S.shops.reduce((n, s) => n + s.reports, 0);
  const red = S.shops.filter((s) => s.flag === 'RED').length;
  const amber = S.shops.filter((s) => s.flag === 'AMBER').length;
  const shortKg = S.shops.reduce((n, s) => n + (s.totalShortKg || 0), 0);
  $('#stats').innerHTML = `
    <div class="stat"><b>${total}</b><span>रिपोर्टें <span class="en">reports, ${S.shops.length} shops</span></span></div>
    <div class="stat stat-red"><b>${red}</b><span>लाल दुकानें <span class="en">red shops${amber ? `, ${amber} amber` : ''}</span></span></div>
    <div class="stat"><b>${kg(shortKg)}</b><span>किलो कम <span class="en">kg reported short</span></span></div>`;
}

async function load() {
  const state = $('#stateSel').value;
  const month = $('#monthSel').value || currentMonth();
  $('#shopRows').innerHTML = '<tr><td colspan="6" class="empty-state">लोड हो रहा है… · Loading…</td></tr>';
  try {
    const res = await fetch(`/api/shops/summary?state=${encodeURIComponent(state)}&month=${encodeURIComponent(month)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    S.shops = Array.isArray(data.shops) ? data.shops : [];
    render();
  } catch (err) {
    S.shops = [];
    $('#stats').innerHTML = '';
    $('#shopRows').innerHTML = `<tr><td colspan="6" class="empty-state">डेटा नहीं मिला · Could not load the board (${esc(err.message)}). Is the server running?</td></tr>`;
  }
}

async function init() {
  const params = new URLSearchParams(location.search);
  let states = FALLBACK_STATES;
  try {
    const cfg = await (await fetch('/api/config')).json();
    if (Array.isArray(cfg.states) && cfg.states.length) states = cfg.states;
  } catch { /* fallback */ }
  let saved = null;
  try { saved = localStorage.getItem('pm.state'); } catch { /* noop */ }
  const pick = params.get('state') || saved || 'UP';
  $('#stateSel').innerHTML = states.map((s) =>
    `<option value="${esc(s.code)}" ${s.code === pick ? 'selected' : ''}>${esc(s.nameHi || s.name)} (${esc(s.code)})</option>`).join('');
  $('#monthSel').value = params.get('month') || currentMonth();
  $('#monthSel').max = currentMonth();

  $('#stateSel').addEventListener('change', load);
  $('#monthSel').addEventListener('change', load);
  $('#sortSel').addEventListener('change', (e) => {
    const key = e.target.value;
    S.sort = { key, dir: key === 'shopId' ? 'asc' : 'desc' };
    render();
  });
  for (const th of document.querySelectorAll('#shops th[data-key]')) {
    th.querySelector('button').addEventListener('click', () => {
      const key = th.dataset.key;
      if (S.sort.key === key) S.sort.dir = S.sort.dir === 'asc' ? 'desc' : 'asc';
      else S.sort = { key, dir: key === 'shopId' ? 'asc' : 'desc' };
      render();
    });
  }
  await load();
}

init();
