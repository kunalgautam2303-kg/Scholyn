export function selectInstitutionRankings(value) {
  const rankings = value?.rankings;
  if (Array.isArray(rankings)) return rankings;
  if (Array.isArray(rankings?.rankings)) return rankings.rankings;
  return rankings || null;
}
