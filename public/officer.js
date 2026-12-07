// officer.js — shop transparency board over GET /api/shops/summary (Hindi / English / Tamil)
import { initLang, getLang, t, t2, bi, esc, applyI18n, renderLangSwitch } from './i18n.js';

const $ = (s) => document.querySelector(s);
const FLAG_ORDER = { RED: 0, AMBER: 1, OK: 2 };
const ICONS = {
  RED: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l6.6 11.7H1.4z" fill="currentColor"/><path d="M8 6.2v3.6" stroke="#B42318" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11.6" r=".95" fill="#B42318"/></svg>',
  AMBER: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="currentColor"/><path d="M8 4.6v4" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="11" r=".95" fill="#fff"/></svg>',
  OK: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="currentColor"/><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const FALLBACK_STATES = [
  { code: 'UP', name: 'Uttar Pradesh', nameHi: 'उत्तर प्रदेश', nameTa: 'உத்தரப் பிரதேசம்' },
  { code: 'BR', name: 'Bihar', nameHi: 'बिहार', nameTa: 'பீகார்' },
];
const SORTS = ['flag', 'reports', 'shortPct', 'avgShortKg', 'totalShortKg', 'shopId'];
const SORT_LABEL = { flag: 'sort_flag', reports: 'reports', shortPct: 'pct_short', avgShortKg: 'avg_short', totalShortKg: 'total_short', shopId: 'f_shop' };
const kg = (n) => (n == null ? '—' : String(Math.round(Number(n) * 10) / 10));
const S = { shops: [], states: FALLBACK_STATES, sort: { key: 'flag', dir: 'desc' } };
const stateName = (s) => { const l = getLang(); return (l === 'hi' ? s.nameHi : l === 'ta' ? s.nameTa : s.name) || s.name; };

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function label(key) { const a = t(key); const b = t2(key); return a === b ? a : `${a} · ${b}`; }

function badge(flag) {
  const f = ICONS[flag] ? flag : 'OK';
  return `<span class="badge badge-${f.toLowerCase()}">${ICONS[f]}${esc(t(`flag_${f}`))}${getLang() !== 'en' ? ` · ${esc(t(`flag_${f}`, null, 'en'))}` : ''}</span>`;
}

function sorted() {
  const { key, dir } = S.sort;
  const sign = dir === 'asc' ? 1 : -1;
  return [...S.shops].sort((a, b) => {
    if (key === 'flag') return (FLAG_ORDER[a.flag] - FLAG_ORDER[b.flag]) * -sign || b.shortPct - a.shortPct || b.totalShortKg - a.totalShortKg;
    if (key === 'shopId') return String(a.shopId).localeCompare(String(b.shopId), 'en', { numeric: true }) * sign;
    return ((a[key] ?? 0) - (b[key] ?? 0)) * sign;
  });
}

function renderStatic() {
  const cur = $('#stateSel').value || S.pick;
  $('#stateSel').innerHTML = S.states.map((s) => `<option value="${esc(s.code)}" ${s.code === cur ? 'selected' : ''}>${esc(stateName(s))} (${esc(s.code)})</option>`).join('');
  $('#sortSel').innerHTML = SORTS.map((k) => `<option value="${k}" ${k === S.sort.key ? 'selected' : ''}>${esc(label(SORT_LABEL[k]))}</option>`).join('');
}

function render() {
  for (const th of document.querySelectorAll('#shops th[data-key]')) {
    if (th.dataset.key === S.sort.key) th.setAttribute('aria-sort', S.sort.dir === 'asc' ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  }
  $('#sortSel').value = S.sort.key;
  const rows = sorted();
  const tbody = $('#shopRows');
  if (S.error) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${bi('load_failed')}</td></tr>`;
  } else if (S.loading) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${bi('loading')}</td></tr>`;
  } else if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${bi('no_reports')}</td></tr>`;
  } else {
    tbody.innerHTML = rows.map((s) => `
      <tr class="row-${esc(String(s.flag).toLowerCase())}">
        <td data-label="${esc(label('shop'))}"><span class="shop-id">${esc(s.shopId === 'unknown' ? '—' : s.shopId)}</span></td>
        <td data-label="${esc(label('status_col'))}">${badge(s.flag)}</td>
        <td data-label="${esc(label('reports'))}">${esc(s.reports)} <span class="muted-n">(${esc(t('n_short', { n: s.shortReports }))})</span></td>
        <td data-label="${esc(label('pct_short'))}"><span class="pct"><span class="pct-bar" aria-hidden="true"><i style="width:${Math.min(100, Number(s.shortPct) || 0)}%"></i></span>${esc(s.shortPct)}%</span></td>
        <td data-label="${esc(label('avg_short'))}">${kg(s.avgShortKg)} ${esc(t('kg'))}</td>
        <td data-label="${esc(label('total_short'))}">${kg(s.totalShortKg)} ${esc(t('kg'))}</td>
      </tr>`).join('');
  }
  const total = S.shops.reduce((n, s) => n + s.reports, 0);
  const red = S.shops.filter((s) => s.flag === 'RED').length;
  const shortKg = S.shops.reduce((n, s) => n + (s.totalShortKg || 0), 0);
  $('#kpis').innerHTML = `
    <div class="kpi"><b>${total}</b><span>${bi('kpi_reports', { n: S.shops.length })}</span></div>
    <div class="kpi ${red ? 'kpi-red' : ''}"><b>${red}</b><span>${bi('kpi_red')}</span></div>
    <div class="kpi"><b>${kg(shortKg)}</b><span>${bi('kpi_kg')}</span></div>`;
}

async function load() {
  const state = $('#stateSel').value;
  // Until someone picks a month, let the server choose: it falls back to the latest month with data.
  const month = S.monthPicked ? $('#monthSel').value : '';
  try { localStorage.setItem('pm.state', state); } catch { /* noop */ }
  S.loading = true; S.error = false; render();
  try {
    const q = `state=${encodeURIComponent(state)}${month ? `&month=${encodeURIComponent(month)}` : ''}`;
    const res = await fetch(`/api/shops/summary?${q}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    S.shops = Array.isArray(data.shops) ? data.shops : [];
    if (!S.monthPicked && /^\d{4}-\d{2}$/.test(data.month || '')) $('#monthSel').value = data.month;
  } catch {
    S.shops = []; S.error = true;
  }
  S.loading = false;
  render();
}

async function init() {
  initLang();
  applyI18n();
  renderLangSwitch($('#langSwitch'));
  const params = new URLSearchParams(location.search);
  try {
    const cfg = await (await fetch('/api/config')).json();
    if (Array.isArray(cfg.states) && cfg.states.length) S.states = cfg.states;
  } catch { /* fallback */ }
  let saved = null;
  try { saved = localStorage.getItem('pm.state'); } catch { /* noop */ }
  S.pick = params.get('state') || saved || 'UP';
  if (!S.states.some((s) => s.code === S.pick)) S.pick = S.states[0].code;
  renderStatic();
  S.monthPicked = Boolean(params.get('month'));
  $('#monthSel').value = params.get('month') || currentMonth();
  $('#monthSel').max = currentMonth();

  document.addEventListener('langchange', () => { renderStatic(); render(); });
  $('#stateSel').addEventListener('change', load);
  $('#monthSel').addEventListener('change', () => { S.monthPicked = Boolean($('#monthSel').value); load(); });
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
