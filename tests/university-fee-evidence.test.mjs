import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import { universityFee, universityFeeText, hasReviewedProgrammeFee } from '../assets/js/university-fee-evidence.js';

const today = '2026-12-21';
const base = new URL('../', import.meta.url);
const read = async path => JSON.parse(await fs.readFile(new URL(path, base), 'utf8'));

test('displayed amounts match canonical itemized rows and official schedules', async () => {
  const [directory, fees] = await Promise.all([
    read('assets/directory-institutions.json'),
    read('data/institutions/fees.json'),
  ]);
  const expected = [
    ['noida-international-university', '₹6,76,500', 'BPT · domestic total · 2026–27', 'INR 6,76,500'],
    ['iim-nagpur', '₹21,00,000', 'MBA · programme total · 2026–28', 'INR21,00,000'],
  ];
  for (const [id, label, detail, canonical] of expected) {
    const inst = directory.find(row => row.id === id);
    assert.ok(inst, id);
    const summary = universityFee(inst, today);
    assert.equal(summary.label, label);
    assert.equal(summary.detail, detail);
    const record = fees.fees.find(row => row.institutionId === id);
    assert.ok(record?.feeStructure?.items.some(row => row.amount === canonical && row.sourceUrl === summary.source), id);
  }
});

test('unknown, stale and not-yet-reviewed fees fall back to the official site', () => {
  const unknown = { id: 'other-college', officialWebsite: 'https://example.edu/', cardSummary: { flagshipFee: '₹5,000' } };
  const known = { id: 'noida-international-university', officialWebsite: 'https://niu.edu.in/' };
  assert.deepEqual(universityFee(unknown, today), { label: 'Check official site', source: unknown.officialWebsite });
  assert.equal(universityFeeText(known, '2027-03-21'), 'Check official site');
  assert.equal(universityFeeText(known, '2026-12-20'), 'Check official site');
  assert.equal(universityFee({ ...unknown, officialWebsite: '' }, today).source, '');
});


test('reviewed-only filter uses exact unexpired programme evidence, never an estimate or a website alone', () => {
  assert.equal(hasReviewedProgrammeFee({ id: 'noida-international-university' }, today), true);
  assert.equal(hasReviewedProgrammeFee({ id: 'iim-nagpur' }, today), true);
  assert.equal(hasReviewedProgrammeFee({ id: 'unknown', officialWebsite: 'https://example.edu/', feeVerification: {status: 'official_pdf'} }, today), false);
  assert.equal(hasReviewedProgrammeFee({ id: 'iim-nagpur' }, '2027-03-21'), false);
  assert.equal(hasReviewedProgrammeFee({ id: 'iim-nagpur' }, '2026-12-20'), false);
});
