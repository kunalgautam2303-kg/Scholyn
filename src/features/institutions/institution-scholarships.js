export function selectInstitutionScholarships(value) {
  const scholarships = value?.scholarships;
  if (Array.isArray(scholarships)) return scholarships;
  if (Array.isArray(scholarships?.scholarships)) return scholarships.scholarships;
  return scholarships || null;
}
