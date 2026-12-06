const GOVERNMENT_EXAM_IDS = new Set([
  'afcat','agniveervayu','aiapget','aiims-b-sc-nursing','aiims-exams','aiims-m-sc-nursing',
  'ailet','ap-eapcet','army-agniveer-cee','bank-exams','bet','ca-final','ca-foundation','ca-intermediate',
  'cat','cds','ceed','civil-services-exam','clat','cma-final','cma-foundation','cma-intermediate','cmat',
  'coast-guard-cgept','cs-executive','cs-executive-entrance','cs-professional','csir-ugc-net','ctet',
  'cuet','cuet-pg','cuet-ug','cusat-cat','dnb-pdcet','fmge','ftii','gat-b','gate-for-pg',
  'gate-psychology-selected-programs','gpat','gujcet','icar-aieea','iimc-entrance','iiser-aptitude-test',
  'iit-jam','ini-cet','ini-ss','ipmat','isi-admission-test','iti-admissions','jee-advanced','jee-main',
  'jee-paper-2','jest','kcet','keam','mh-cet-law','mht-cet-engineering','nabard-grade-a','nata',
  'navy-agniveer-mr','navy-agniveer-ssr','nbems-fet','nchm-jee','nda','neet','neet-mds','neet-pg',
  'neet-ss','neet-ug','nest','net-jrf','nid-dat','nift-entrance','nimcet-for-mca','nism-certifications',
  'norcet','nsqf-certifications','polytechnic-entrance-tests','rbi-assistant','rbi-grade-b','rrb-alp',
  'rrb-junior-engineer','rrb-level-1','rrb-ntpc-graduate','rrb-ntpc-undergraduate','rrb-technician',
  'sbi-junior-associates','sbi-po','srfti','ssc-cgl','ssc-chsl','ssc-cpo','ssc-exams','ssc-gd-constable',
  'ssc-junior-engineer','ssc-mts-havaldar','ssc-stenographer','state-agriculture-entrance-tests',
  'state-law-entrance-tests','state-pharmacy-entrance','state-polytechnic-entrance','state-psc',
  'state-public-service-exams','tet','tg-eapcet','tifr-graduate-school','uceed','upsc-capf-ac',
  'upsc-combined-geo-scientist','upsc-combined-medical-services','upsc-cse','upsc-engineering-services',
  'upsc-ies-iss','upsc-indian-forest-service','wbjee',
  'auditions','b-voc-admissions','cybersecurity-certifications','sports-trials',
  'university-entrance-exams','university-entrance-tests'
]);

const PUBLIC_INSTITUTION_POSITIVE = [
  /\bcentral university\b/i,
  /\bstate public university\b/i,
  /\bstate university\b/i,
  /\bgovernment\b/i,
  /\bgovt\.?\b/i,
  /\bpublic university\b/i,
  /\binstitution of national importance\b/i,
  /\bnational institute\b/i,
  /\bindian institute of technology\b/i,
  /\bindian institute of management\b/i,
  /\ball india institute\b/i,
  /\bstate open university\b/i,
  /\bcentral open university\b/i,
  /\blocal body\b/i
];

const PRIVATE_INSTITUTION_NEGATIVE = [
  /\bprivate\b/i,
  /\bun[- ]?aided\b/i,
  /\bself[- ]?financ/i,
  /\bdeemed(?:-to-be)? university[- ]private\b/i
];

export function isGovernmentPublicExam(entity) {
  const id = normalizeId(entity?.id || entity?.slug || entity?.name || entity?.title);
  if (GOVERNMENT_EXAM_IDS.has(id)) return true;

  const authority = [
    entity?.authority?.name,
    entity?.authorityName,
    entity?.conductingBody,
    entity?.sourceName,
    entity?.title,
    entity?.name
  ].filter(Boolean).join(' ');
  const website = String(entity?.authority?.officialWebsite || entity?.officialWebsite || entity?.sourceUrl || '');
  const host = safeHost(website);

  if (/(?:^|\.)(?:gov\.in|nic\.in)$/i.test(host)) return true;
  return /National Testing Agency|Union Public Service Commission|Staff Selection Commission|Railway Recruitment|All India Institute of Medical Sciences|Indian Institute of Technology|National Institute of Design|National Institute of Fashion Technology|National Council for Hotel Management|Indian Council of Agricultural Research|Council of Architecture|National Board of Examinations|National Board of Examinations in Medical Sciences|University Grants Commission|Council of Scientific and Industrial Research/i.test(authority);
}

export function isGovernmentPublicInstitution(record) {
  if (!record || typeof record !== 'object') return false;

  const name = String(record.name || '').trim();
  const ownershipText = [
    record.management,
    record.institutionType,
    record.type,
    record.category,
    record.ownership,
    record.governance
  ].filter(Boolean).join(' ');
  const combined = [name, ownershipText].filter(Boolean).join(' ');

  if (PRIVATE_INSTITUTION_NEGATIVE.some((pattern) => pattern.test(combined))) return false;

  const officialHost = safeHost(
    record.officialWebsite
    || record.admissionsWebsite
    || record.sourceUrl
    || ''
  );
  if (/(?:^|\.)(?:gov\.in|nic\.in)$/i.test(officialHost)) return true;

  if (PUBLIC_INSTITUTION_POSITIVE.some((pattern) => pattern.test(ownershipText))) return true;

  return [
    /^(?:\d+[- ]*)?(?:government|govt\.?)\s+(?:college|polytechnic|medical college|engineering college|degree college|first grade college|institute|university|law college|arts college|science college)/i,
    /\bgovernment\s+(?:medical|engineering|degree|arts|science|law|polytechnic|first grade)\s+(?:college|institute)\b/i,
    /\bgovt\.?\s+(?:medical|engineering|degree|arts|science|law|polytechnic|first grade)\s+(?:college|institute)\b/i,
    /\bindian institute of technology\b/i,
    /\bnational institute of technology\b/i,
    /\bindian institute of management\b/i,
    /\ball india institute of medical sciences\b/i,
    /\bnational law university\b/i,
    /\bcentral university\b/i
  ].some((pattern) => pattern.test(name));
}

export function isGovernmentAisheInstitution(record) {
  return isGovernmentPublicInstitution(record);
}

export function filterGovernmentExamLabels(value) {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  const publicTerms = /\b(?:JEE(?: Main| Advanced)?|NEET(?:-UG|-PG|-MDS|-SS)?|CUET(?:-UG|-PG)?|GATE|NATA|UCEED|CEED|NID DAT|NIFT|CLAT|AILET|NCHM(?:CT)? JEE|NIMCET|GPAT|ICAR|IISER|NEST|JAM|CET|state (?:government )?(?:entrance|counselling|admission)|government|public (?:university|institution|admission)|competent-authority)\b/i;
  return values.filter((item) => publicTerms.test(String(item || '')));
}

export function publicEducationPolicyText() {
  return 'Scholyn publishes government/public institutions and government/public admission or examination routes only. Private universities, private colleges and private-university entrance tests are intentionally excluded from public discovery.';
}

function normalizeId(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function safeHost(value) {
  try { return new URL(value).hostname.toLowerCase(); } catch { return ''; }
}
