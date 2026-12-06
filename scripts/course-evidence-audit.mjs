import { readCourseEvidenceReviews } from './course-review-evidence.mjs';
import { originalProgrammeReviewIds } from './reviewed-course-specificity.mjs';

const missingResearch = [
  'Course-specific curriculum and practical-training evidence has not yet been fully reviewed.',
  'Exact public-institution offering, current admission route and prior-qualification conditions need claim-level verification.',
  'Career, higher-study and specialisation guidance needs an individual source review.'
];

export function buildCourseEvidenceAudit(expansion, reviews = readCourseEvidenceReviews()) {
  const originalIds = new Set(originalProgrammeReviewIds);
  const byId = new Map(reviews.map(review => [review.courseId, review]));
  for (const review of reviews) {
    if (!expansion.some(course => course.id === review.courseId)) throw new Error(`Evidence review refers to an unknown expansion course: ${review.courseId}`);
  }
  const courses = expansion.filter(course => !originalIds.has(course.id))
    .map(course => {
      const review = byId.get(course.id);
      return {
        courseId: course.id,
        name: course.name,
        url: `/courses/${course.slug || course.id}/`,
        status: review?.status || 'not-started',
        attemptedAt: review?.attemptedAt || null,
        reviewedAt: review?.reviewedAt || null,
        evidenceScope: review?.evidenceScope || null,
        sourcesChecked: review?.sourcesChecked || [],
        claimEvidence: review?.claimEvidence || {},
        missingEvidence: review?.missingEvidence || missingResearch
      };
    }).sort((first, second) => first.courseId.localeCompare(second.courseId));
  const statuses = ['not-started', 'research-in-progress', 'framework-only', 'programme-reviewed'];
  return {
    schemaVersion: 1,
    scope: 'The 216 expansion profiles awaiting individual review at the PR #221 baseline. The ten original guides and three earlier NIFT examples are outside this backlog.',
    note: 'A source download or broad regulatory reference is not a completed review. Not-started means no individual research record, not that official evidence is unavailable.',
    total: courses.length,
    counts: Object.fromEntries(statuses.map(status => [status, courses.filter(course => course.status === status).length])),
    courses
  };
}
