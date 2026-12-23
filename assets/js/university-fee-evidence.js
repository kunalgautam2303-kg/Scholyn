// A small, rechecked subset of data/institutions/fees.json. Directory estimates
// and whole-institution “last verified” dates are not programme fee evidence.
const evidence = {
  'nlsiu-bengaluru': {
    programme: 'BA LL.B. (Hons.)', amount: 451000, scope: 'domestic annual tuition, facilities, housing and meals, plus separate admission and deposit', cycle: '2026–27',
    source: 'https://www.nls.ac.in/wp-content/uploads/2026/05/CLAT-2026-BA.LLB-fourth-round-notification.pdf#page=3',
    reviewed: '2026-12-23', reviewBefore: '2027-03-23',
  },
  'noida-international-university': {
    programme: 'BPT', amount: 676500, scope: 'domestic total', cycle: '2026–27',
    source: 'https://niu.edu.in/courses-fee-structure-for-2026-27/',
    reviewed: '2026-12-21', reviewBefore: '2027-03-21',
  },
  'iim-nagpur': {
    programme: 'MBA', amount: 2100000, scope: 'programme total', cycle: '2026–28',
    source: 'https://www.iimnagpur.ac.in/admissions/mba/fees-financial-aid-scholarship/',
    reviewed: '2026-12-21', reviewBefore: '2027-03-21',
  },
};

const format = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
});

function httpsUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

export function universityFee(inst, today = new Date().toISOString().slice(0, 10)) {
  const fee = Object.hasOwn(evidence, inst?.id) ? evidence[inst.id] : null;
  const source = httpsUrl(fee?.source);
  if (!fee || !source || today < fee.reviewed || today >= fee.reviewBefore) {
    return { label: 'Check official site', source: httpsUrl(inst?.officialWebsite) };
  }
  const label = format.format(fee.amount);
  const detail = [fee.programme, fee.scope, fee.cycle].join(' · ');
  return { label, detail, source };
}

export function universityFeeText(inst, today) {
  const fee = universityFee(inst, today);
  return fee.detail ? fee.label + ' (' + fee.detail + ')' : fee.label;
}

// A reviewed programme fee is not evidence of every course fee at the institution.
export function hasReviewedProgrammeFee(inst, today) {
  return Boolean(universityFee(inst, today).detail);
}
