// Display-only aliases confirmed in data/institutions/institutions.json.
// Exact IDs and reviewed metadata anchor each pair to its AISHE identity.
// Do not infer additional aliases from similar names, websites or domains.
const DOCUMENTED_IDENTITIES = [
  {
    id: 'aishe-u-0115', aisheCode: 'U-0115', name: 'Central Sanskrit University',
    aliasId: 'central-sanskrit-university', aliasName: 'Central Sanskrit University',
    officialWebsite: 'https://www.sanskrit.nic.in/'
  },
  {
    id: 'aishe-u-0117', aisheCode: 'U-0117', name: 'Shri Lal Bahadur Shastri National Sanskrit University',
    aliasId: 'shri-lal-bahadur-shastri-national-sanskrit-university', aliasName: 'Shri Lal Bahadur Shastri National Sanskrit University',
    officialWebsite: 'https://www.slbsrsv.ac.in/'
  },
  {
    id: 'aishe-u-0120', aisheCode: 'U-0120', name: 'University of Delhi',
    aliasId: 'university-of-delhi', aliasName: 'University of Delhi',
    officialWebsite: 'https://www.du.ac.in/'
  },
  {
    id: 'aishe-u-0109', aisheCode: 'U-0109', name: 'Jawaharlal Nehru University',
    aliasId: 'jawaharlal-nehru-university', aliasName: 'Jawaharlal Nehru University',
    officialWebsite: 'https://www.jnu.ac.in/'
  },
  {
    id: 'aishe-u-0108', aisheCode: 'U-0108', name: 'Jamia Millia Islamia University',
    aliasId: 'jamia-millia-islamia', aliasName: 'Jamia Millia Islamia',
    officialWebsite: 'https://jmi.ac.in/'
  },
  {
    id: 'aishe-u-0118', aisheCode: 'U-0118', name: 'South Asian University, New Delhi',
    aliasId: 'south-asian-university', aliasName: 'South Asian University',
    officialWebsite: 'https://www.sau.int/'
  }
];

export function universityDiscoveryAliases(records) {
  const aliases = new Map();
  for (const identity of DOCUMENTED_IDENTITIES) {
    const primary = records.filter(record => record.id === identity.id);
    const legacy = records.filter(record => record.id === identity.aliasId);
    // Keep ambiguous or incomplete evidence visible rather than guessing.
    if (primary.length !== 1 || legacy.length !== 1) continue;
    if (!matchesReviewedIdentity(primary[0], identity.name, identity)) continue;
    if (!matchesReviewedIdentity(legacy[0], identity.aliasName, identity)) continue;
    if (primary[0].aisheCode !== identity.aisheCode) continue;
    if (legacy[0].aisheCode && legacy[0].aisheCode !== identity.aisheCode) continue;
    aliases.set(legacy[0].id, primary[0].id);
  }
  return aliases;
}

export function selectUniversityDiscoveryRecords(records) {
  const aliases = universityDiscoveryAliases(records);
  // Return the original objects, in their original order. The caller must use
  // this selection only for discovery; all detail records and URLs stay intact.
  return records.filter(record => !aliases.has(record.id));
}

function matchesReviewedIdentity(record, name, identity) {
  return record.name === name
    && record.officialWebsite === identity.officialWebsite
    && (record.state || record.location?.state) === 'Delhi'
    && (record.country || record.location?.country) === 'India';
}
