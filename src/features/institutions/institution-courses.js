export function selectInstitutionCourses(value) {
  const courses = value?.courses;
  if (Array.isArray(courses)) return courses;
  if (Array.isArray(courses?.programmes)) return courses.programmes;
  if (Array.isArray(courses?.courses)) return courses.courses;
  return [];
}
