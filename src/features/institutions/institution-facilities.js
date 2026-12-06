export function selectInstitutionFacilities(value) {
  const facilities = value?.facilities;
  if (Array.isArray(facilities)) return facilities;
  if (Array.isArray(facilities?.facilities)) return facilities.facilities;
  return facilities || null;
}
