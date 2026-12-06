export function selectInstitutionEvidence(value) {
  const evidence = value?.evidence;
  if (Array.isArray(evidence)) return evidence;
  if (Array.isArray(evidence?.sources)) return evidence.sources;
  return evidence || null;
}
