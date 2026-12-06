export function selectInstitutionFees(value) {
  const fees = value?.fees;
  if (Array.isArray(fees)) return fees;
  if (Array.isArray(fees?.programmes)) return fees.programmes;
  if (Array.isArray(fees?.fees)) return fees.fees;
  return fees || null;
}
