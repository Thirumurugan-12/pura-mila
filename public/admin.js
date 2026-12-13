// admin.js — enquiry calls by region. Officials load a consented list of families (CSV, kept only in
// this tab), filter by state, district, shop or board flag, and place calls through POST /api/calls.
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const KEY_STORE = 'pm.officerKey';
const getKey = () => { try { return sessionStorage.getItem(KEY_STORE) || ''; } catch { return ''; } };
const setKey = (k) => { try { if (k) sessionStorage.setItem(KEY_STORE, k); else sessionStorage.removeItem(KEY_STORE); } catch { /* noop */ } };
const STATE_LANG = { UP: 'hi', BR: 'hi', TN: 'ta' };
const PARALLEL = 2;
const DONE = new Set(['completed', 'failed', 'busy', 'no-answer', 'canceled', 'error']);
const STATUS_TEXT = {
  queued: 'Queued', initiated: 'Dialling', ringing: 'Ringing', 'in-progress': 'Talking', completed: 'Done',
  failed: 'Failed', busy: 'Busy', 'no-answer': 'No answer', canceled: 'Cancelled', error: 'Error', waiting: 'Waiting',
};

const S = { cfg: null, rows: [], flags: {}, running: false, stop: false };

function notice(html, kind = 'info') {
  const n = $('#offNotice');
  n.className = `notice notice-${kind}`;
  n.innerHTML = html;
  n.hidden = !html;
}

const mask = (p) => (p.length > 6 ? `${p.slice(0, 3)} •••• ${p.slice(-4)}` : p);

function parseCsv(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { rows: [], skipped: 0 };
  const split = (l) => l.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
  let header = split(lines[0]).map((h) => h.toLowerCase());
  let body = lines.slice(1);
  if (!header.some((h) => /phone|mobile|number/.test(h))) { header = ['phone', 'state', 'district', 'shop', 'language']; body = lines; }
  const col = (re) => header.findIndex((h) => re.test(h));
  const ix = { phone: col(/phone|mobile|number/), state: col(/state/), district: col(/district|region|area/), shop: col(/shop|fps/), language: col(/lang/) };
  const langs = new Set((S.cfg?.liveLanguages || []).map((l) => l.code));
  const states = new Set((S.cfg?.states || []).map((s) => s.code));
  const rows = [];
  let skipped = 0;
  for (const line of body) {
    const c = split(line);
    let phone = (c[ix.phone] || '').replace(/[\s()-]/g, '');
    if (/^[6-9]\d{9}$/.test(phone)) phone = `+91${phone}`;
    if (/^91[6-9]\d{9}$/.test(phone)) phone = `+${phone}`;
    const state = (c[ix.state] || '').toUpperCase();
    if (!/^\+[1-9]\d{7,14}$/.test(phone) || !states.has(state)) { skipped++; continue; }
    const lang = (c[ix.language] || '').toLowerCase();
    rows.push({
      id: rows.length,
      phone,
      state,
      district: (c[ix.district] || '').trim(),
      shop: (c[ix.shop] || '').trim().toUpperCase(),
      lang: langs.has(lang) ? lang : STATE_LANG[state] || 'hi',
      picked: true,
      status: '',
      sid: null,
    });
  }
  return { rows, skipped };
}

function filtered() {
  const st = $('#fState').value;
  const di = $('#fDistrict').value;
  const sh = $('#fShop').value;
  const fl = $('#fFlag').value;
  return S.rows.filter((r) => {
    if (st && r.state !== st) return false;
    if (di && r.district !== di) return false;
    if (sh && r.shop !== sh) return false;
    if (fl) {
      const f = S.flags[`${r.state}:${r.shop}`];
      if (fl === 'RED' && f !== 'RED') return false;
      if (fl === 'REDAMBER' && f !== 'RED' && f !== 'AMBER') return false;
    }
    return true;
  });
}

function options(sel, values, any) {
  const keep = sel.value;
  sel.innerHTML = `<option value="">${esc(any)}</option>` + values.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  if (values.includes(keep)) sel.value = keep;
}

function refreshFilters() {
  const st = $('#fState').value;
  const inState = S.rows.filter((r) => !st || r.state === st);
  options($('#fDistrict'), [...new Set(inState.map((r) => r.district).filter(Boolean))].sort(), 'All districts');
  const di = $('#fDistrict').value;
  options($('#fShop'), [...new Set(inState.filter((r) => !di || r.district === di).map((r) => r.shop).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), 'All shops');
}

function render() {
  const shown = filtered();
  const langOpts = (S.cfg?.liveLanguages || []).map((l) => `<option value="${esc(l.code)}">${esc(l.native)}</option>`).join('');
  $('#rows').innerHTML = shown.length ? shown.map((r) => {
    const flag = S.flags[`${r.state}:${r.shop}`];
    return `<tr data-id="${r.id}">
      <td><input type="checkbox" class="pick" ${r.picked ? 'checked' : ''} aria-label="Select ${esc(mask(r.phone))}"></td>
      <td><span class="shop-id">${esc(mask(r.phone))}</span></td>
      <td>${esc(r.state)}${r.district ? ` · ${esc(r.district)}` : ''}</td>
      <td>${esc(r.shop || '—')}${flag && flag !== 'OK' ? ` <span class="badge badge-${esc(flag.toLowerCase())}">${esc(flag === 'RED' ? 'Red' : 'Amber')}</span>` : ''}</td>
      <td><select class="row-lang" aria-label="Language">${langOpts}</select></td>
      <td class="call-status st-${esc(r.status || 'none')}">${esc(STATUS_TEXT[r.status] || '—')}</td>
    </tr>`;
  }).join('') : '<tr><td colspan="6" class="empty-state">No families match this region.</td></tr>';
  for (const tr of document.querySelectorAll('#rows tr[data-id]')) {
    const r = S.rows[Number(tr.dataset.id)];
    tr.querySelector('.row-lang').value = r.lang;
  }
  const picked = shown.filter((r) => r.picked && !r.status);
  $('#allBox').checked = shown.length > 0 && shown.every((r) => r.picked);
  $('#callBtn').textContent = S.running ? 'Calling…' : `Call selected (${picked.length})`;
  $('#callBtn').disabled = S.running || !picked.length || !$('#consent').checked;
  const count = (fn) => S.rows.filter(fn).length;
  $('#kpis').innerHTML = `
    <div class="kpi"><b>${S.rows.length}</b><span>families loaded<span class="en">सूची में परिवार</span></span></div>
    <div class="kpi"><b>${shown.length}</b><span>in this region<span class="en">इस क्षेत्र में</span></span></div>
    <div class="kpi"><b>${count((r) => r.status === 'completed')}</b><span>calls done<span class="en">पूरी कॉल</span></span></div>`;
}

async function api(path, init = {}) {
  const res = await fetch(path, { ...init, headers: { 'content-type': 'application/json', 'x-officer-key': getKey(), ...(init.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || `HTTP ${res.status}`); e.status = res.status; throw e; }
  return data;
}

async function loadFlags() {
  S.flags = {};
  for (const st of new Set(S.rows.map((r) => r.state))) {
    try {
      const b = await api(`/api/shops/summary?state=${encodeURIComponent(st)}`);
      for (const s of b.shops || []) S.flags[`${st}:${String(s.shopId).toUpperCase()}`] = s.flag;
    } catch { /* board unavailable: flag filter shows nothing */ }
  }
}

async function callOne(r) {
  r.status = 'queued';
  render();
  try {
    const out = await api('/api/calls', {
      method: 'POST',
      body: JSON.stringify({ to: r.phone, lang: r.lang, state: r.state, consent: true, ...(r.shop ? { shopId: r.shop } : {}), ...(r.district ? { district: r.district } : {}) }),
    });
    r.sid = out.sid;
    r.status = out.status || 'queued';
  } catch (err) {
    r.status = 'error';
    $('#callMsg').classList.add('key-msg-error');
    $('#callMsg').textContent = `${mask(r.phone)}: ${err.message}`;
    if (err.status === 429 || err.status === 401) S.stop = true;
    render();
    return;
  }
  render();
  while (!DONE.has(r.status)) {
    await new Promise((res) => setTimeout(res, 4000));
    try { r.status = (await api(`/api/calls/${r.sid}`)).status || r.status; } catch { /* keep polling */ }
    render();
  }
}

async function runCalls() {
  const queue = filtered().filter((r) => r.picked && !r.status);
  if (!queue.length) return;
  S.running = true; S.stop = false;
  $('#stopBtn').hidden = false;
  $('#callMsg').classList.remove('key-msg-error');
  $('#callMsg').textContent = `Calling ${queue.length} ${queue.length === 1 ? 'family' : 'families'}…`;
  render();
  const worker = async () => { while (queue.length && !S.stop) await callOne(queue.shift()); };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  S.running = false;
  $('#stopBtn').hidden = true;
  if (!$('#callMsg').classList.contains('key-msg-error')) $('#callMsg').textContent = S.stop ? 'Stopped.' : 'All calls finished.';
  render();
}

function loadList(text) {
  const { rows, skipped } = parseCsv(text);
  S.rows = rows;
  $('#loadMsg').classList.toggle('key-msg-error', !rows.length);
  $('#loadMsg').textContent = rows.length
    ? `Loaded ${rows.length} ${rows.length === 1 ? 'family' : 'families'}${skipped ? `; skipped ${skipped} ${skipped === 1 ? "row" : "rows"} with a bad phone number or state` : ''}.`
    : 'No usable rows. Check the phone numbers (+91…) and the state codes.';
  $('#pickBox').hidden = !rows.length;
  $('#goBox').hidden = !rows.length;
  refreshFilters();
  render();
  loadFlags().then(render);
}

async function init() {
  try { S.cfg = await (await fetch('/api/config')).json(); } catch { S.cfg = null; }
  if (!S.cfg?.phone) {
    notice('<b>The phone line is off on this server.</b> Set the Twilio settings and an officer key (see the README), then reload.', 'warn');
    return;
  }
  if (!S.cfg.phone.calls) {
    notice('<b>Calls need an officer key.</b> Set <code>OFFICER_KEY</code> on the server, then reload.', 'warn');
    return;
  }
  options($('#fState'), (S.cfg.states || []).map((s) => s.code), 'All states');
  const params = new URLSearchParams(location.search);
  if (params.get('state')) $('#fState').value = params.get('state').toUpperCase();

  const unlock = async () => {
    try {
      await api('/api/shops/summary?state=UP');
      $('#keyForm').hidden = true;
      $('#loadBox').hidden = false;
      return true;
    } catch (err) {
      $('#keyForm').hidden = false;
      $('#keyMsg').classList.toggle('key-msg-error', Boolean(getKey()));
      $('#keyMsg').textContent = getKey() ? 'That key did not work.' : 'Enter the officer key to place calls.';
      if (getKey()) setKey('');
      $('#officerKey').focus();
      return false;
    }
  };
  $('#keyForm').addEventListener('submit', (e) => { e.preventDefault(); setKey($('#officerKey').value.trim()); $('#officerKey').value = ''; unlock(); });

  $('#csvFile').addEventListener('change', async (e) => { const f = e.target.files[0]; if (f) loadList(await f.text()); e.target.value = ''; });
  $('#loadBtn').addEventListener('click', () => loadList($('#csvText').value));
  $('#clearBtn').addEventListener('click', () => { S.rows = []; $('#csvText').value = ''; $('#loadMsg').textContent = ''; $('#pickBox').hidden = true; $('#goBox').hidden = true; render(); });
  $('#sampleCsv').addEventListener('click', (e) => {
    e.preventDefault();
    const csv = 'phone,state,district,shop,language\n+919800000001,UP,Lucknow,214,hi\n+919800000002,UP,Lucknow,108,hi\n+919800000003,TN,Chennai,2207,ta\n+919800000004,BR,Patna,,hi\n';
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'families-sample.csv' });
    a.click();
  });
  for (const id of ['#fState', '#fDistrict']) $(id).addEventListener('change', () => { refreshFilters(); render(); });
  for (const id of ['#fShop', '#fFlag', '#consent']) $(id).addEventListener('change', render);
  $('#allBox').addEventListener('change', (e) => { for (const r of filtered()) r.picked = e.target.checked; render(); });
  $('#rows').addEventListener('change', (e) => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr) return;
    const r = S.rows[Number(tr.dataset.id)];
    if (e.target.classList.contains('pick')) r.picked = e.target.checked;
    if (e.target.classList.contains('row-lang')) r.lang = e.target.value;
    render();
  });
  $('#callBtn').addEventListener('click', runCalls);
  $('#stopBtn').addEventListener('click', () => { S.stop = true; $('#stopBtn').hidden = true; });
  $('#parallel').textContent = String(PARALLEL);
  window.addEventListener('beforeunload', (e) => { if (S.running) e.preventDefault(); });
  render();
  await unlock();
}

init();
