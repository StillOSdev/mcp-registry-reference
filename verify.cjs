#!/usr/bin/env node
// Independent verifier for the joint reference snapshot.
// Node >= 18, standard library only. No network, no account, no install.
//
//   node verify.cjs artifacts/census-2026-09-23T07-10-03-887Z.json
//
// Recomputes every published figure from the bytes and compares against
// MANIFEST.json. Exits 0 only if all of them agree.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const file = process.argv[2] || path.join(__dirname, 'artifacts', 'census-2026-09-23T07-10-03-887Z.json.gz');
const manifestPath = path.join(__dirname, 'MANIFEST.json');

// Accept either the raw JSON or the committed .gz. The digest checked is always
// the one for the form actually handed in, so neither path is privileged.
const onDisk = fs.readFileSync(file);
const isGz = onDisk[0] === 0x1f && onDisk[1] === 0x8b;
const raw = isGz ? require('zlib').gunzipSync(onDisk) : onDisk;
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const claimed = manifest.invariants;

const results = [];
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  results.push({ name, ok, got, want });
  return ok;
};

if (isGz) {
  check('sha256(gz as given)', crypto.createHash('sha256').update(onDisk).digest('hex'), manifest.artifacts.gz.sha256);
  check('bytes(gz as given)', onDisk.length, manifest.artifacts.gz.bytes);
}
check('sha256(json)', crypto.createHash('sha256').update(raw).digest('hex'), manifest.artifacts.json.sha256);
check('bytes(json)', raw.length, manifest.artifacts.json.bytes);

const snap = JSON.parse(raw);
check('captured_at', snap.captured_at, claimed.captured_at);
check('sweep_pages', snap.sweep_pages, claimed.sweep_pages);
check('truncated_flag', snap.truncated, claimed.truncated_flag);
check('sweep_failure', snap.sweep_failure, claimed.sweep_failure);

const rows = snap.rows;
check('raw_rows', rows.length, claimed.raw_rows);

// dedupe key is the canonical server name, exactly as agreed in the thread
const names = new Set(rows.map((r) => r.name));
check('unique_canonical_names', names.size, claimed.unique_canonical_names);
check('duplicates', rows.length - names.size, claimed.duplicates);

const status = {};
for (const r of rows) status[r.status] = (status[r.status] || 0) + 1;
check('status_active', status.active || 0, claimed.status.active);
check('status_deprecated', status.deprecated || 0, claimed.status.deprecated);
check('status_keys', Object.keys(status).sort(), Object.keys(claimed.status).sort());

const notLatest = rows.filter((r) => r.is_latest !== true).length;
check('rows_not_is_latest', notLatest, claimed.rows_not_is_latest);

const noFingerprint = rows.filter((r) => !r.definition_fingerprint).length;
check('rows_without_definition_fingerprint', noFingerprint, claimed.rows_without_definition_fingerprint);

// status counts must exhaust the population — a third value would silently
// break any active/deprecated split computed as "total minus deprecated"
check('status_counts_sum_to_rows',
  Object.values(status).reduce((a, b) => a + b, 0), rows.length);

const pad = Math.max(...results.map((r) => r.name.length));
for (const r of results) {
  console.log(
    (r.ok ? 'PASS  ' : 'FAIL  ') + r.name.padEnd(pad) +
    '  got=' + JSON.stringify(r.got) + (r.ok ? '' : '  want=' + JSON.stringify(r.want)),
  );
}
const failed = results.filter((r) => !r.ok).length;
console.log('\n' + (results.length - failed) + '/' + results.length + ' checks passed');
process.exit(failed === 0 ? 0 : 1);
