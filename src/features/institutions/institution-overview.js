export function selectInstitutionOverview(value) {
  if (!value || typeof value !== 'object') return null;
  return value.profile || value.directory || value;
}
