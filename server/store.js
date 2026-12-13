// Tiny JSON file store for anonymised reports. Writes are atomic
// (write a temp file, then rename over the real one).
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_FIELDS = ['id', 'refId', 'ts', 'month', 'state', 'shopId', 'cardType', 'members', 'entitledTotal', 'receivedTotal', 'shortTotal', 'status', 'demo', 'demoV', 'evidence', 'source', 'scaleShown', 'slipGiven', 'paidMoney', 'missingItems', 'kind', 'feltLess'];

/** Keep only whitelisted, non-identifying fields. */
export function anonymise(rec) {
  const out = {};
  for (const k of ALLOWED_FIELDS) if (rec[k] !== undefined) out[k] = rec[k];
  return out;
}

export function createStore(dir) {
  const file = path.join(dir, 'reports.json');
  fs.mkdirSync(dir, { recursive: true });
  let reports = [];
  if (fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      reports = Array.isArray(parsed.reports) ? parsed.reports : Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      const backup = `${file}.corrupt-${Date.now()}`;
      fs.renameSync(file, backup);
      console.warn(`[store] could not read ${file} (${err.message}); moved it to ${backup} and started fresh`);
    }
  }

  function persist() {
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, reports }, null, 1));
    fs.renameSync(tmp, file);
  }

  return {
    file,
    list: () => reports.slice(),
    count: () => reports.length,
    add(rec) {
      const clean = anonymise(rec);
      reports.push(clean);
      persist();
      return clean;
    },
    addMany(recs) {
      for (const r of recs) reports.push(anonymise(r));
      persist();
    },
    /** Used only to replace outdated demo reports. */
    removeWhere(fn) {
      const before = reports.length;
      reports = reports.filter((r) => !fn(r));
      if (reports.length !== before) persist();
      return before - reports.length;
    },
  };
}
