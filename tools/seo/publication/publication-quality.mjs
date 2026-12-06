import { careerContentIntegrityErrors, careerSemanticFingerprint } from './career-content-integrity.mjs';
import { courseContentIntegrityErrors, courseSemanticFingerprint } from './course-content-integrity.mjs';
import { examContentIntegrityErrors, examSemanticFingerprint } from './exam-content-integrity.mjs';
import { questionContentIntegrityErrors, questionSemanticFingerprint } from './question-content-integrity.mjs';
import { comparisonContentIntegrityErrors, comparisonSemanticFingerprint } from './comparison-content-integrity.mjs';
import { qualityReport } from './content-quality.mjs';

export function buildPublicationReports(type, records, collectionConfig) {
  const duplicateErrors = type === 'careers'
    ? duplicateCareerTemplateErrors(records)
    : type === 'courses'
      ? duplicateCourseTemplateErrors(records)
      : type === 'exams'
        ? duplicateExamTemplateErrors(records)
        : type === 'questions'
          ? duplicateQuestionTemplateErrors(records)
          : type === 'compare'
            ? duplicateComparisonPairErrors(records)
            : new Map();

  return records.map((entity) => {
    const base = qualityReport(type, entity, collectionConfig);
    const semanticErrors = [];

    if (type === 'careers') {
      semanticErrors.push(...careerContentIntegrityErrors(entity, base.title));
      semanticErrors.push(...(duplicateErrors.get(base.slug) || []));
    }
    if (type === 'courses') {
      semanticErrors.push(...courseContentIntegrityErrors(entity, base.title));
      semanticErrors.push(...(duplicateErrors.get(base.slug) || []));
    }
    if (type === 'exams') {
      semanticErrors.push(...examContentIntegrityErrors(entity, base.title));
      semanticErrors.push(...(duplicateErrors.get(base.slug) || []));
    }
    if (type === 'questions') {
      semanticErrors.push(...questionContentIntegrityErrors(entity));
      semanticErrors.push(...(duplicateErrors.get(base.slug) || []));
    }
    if (type === 'compare') {
      semanticErrors.push(...comparisonContentIntegrityErrors(entity));
      semanticErrors.push(...(duplicateErrors.get(base.slug) || []));
    }

    const errors = [...new Set([...(base.errors || []), ...semanticErrors])];
    return {
      ...base,
      basePublishable: base.publishable,
      semanticErrors: [...new Set(semanticErrors)],
      publishable: errors.length === 0,
      errors
    };
  });
}

export function duplicateCareerTemplateErrors(records) {
  const byFingerprint = new Map();
  const errors = new Map();

  for (const entity of records || []) {
    const fingerprint = careerSemanticFingerprint(entity);
    const slug = String(entity?.slug || entity?.id || '').trim();
    const title = String(entity?.title || entity?.name || '').trim();
    if (!fingerprint || !slug || !title) continue;
    const bucket = byFingerprint.get(fingerprint) || [];
    bucket.push({ slug, title });
    byFingerprint.set(fingerprint, bucket);
  }

  for (const bucket of byFingerprint.values()) {
    const titles = [...new Set(bucket.map((item) => item.title.toLowerCase()))];
    if (bucket.length < 2 || titles.length < 2) continue;

    for (const item of bucket) {
      const peers = bucket.filter((peer) => peer.slug !== item.slug).map((peer) => peer.title);
      const current = errors.get(item.slug) || [];
      current.push(`Career overview duplicates another career template: ${peers.slice(0, 3).join(', ')}`);
      errors.set(item.slug, current);
    }
  }

  return errors;
}

export function duplicateCourseTemplateErrors(records) {
  const byFingerprint = new Map();
  const errors = new Map();

  for (const entity of records || []) {
    const fingerprint = courseSemanticFingerprint(entity);
    const slug = String(entity?.slug || entity?.id || '').trim();
    const title = String(entity?.title || entity?.name || '').trim();
    if (!fingerprint || !slug || !title) continue;
    const bucket = byFingerprint.get(fingerprint) || [];
    bucket.push({ slug, title });
    byFingerprint.set(fingerprint, bucket);
  }

  for (const bucket of byFingerprint.values()) {
    const titles = [...new Set(bucket.map((item) => item.title.toLowerCase()))];
    if (bucket.length < 2 || titles.length < 2) continue;

    for (const item of bucket) {
      const peers = bucket.filter((peer) => peer.slug !== item.slug).map((peer) => peer.title);
      const current = errors.get(item.slug) || [];
      current.push(`Course overview duplicates another course template: ${peers.slice(0, 3).join(', ')}`);
      errors.set(item.slug, current);
    }
  }

  return errors;
}

export function duplicateExamTemplateErrors(records) {
  const byFingerprint = new Map();
  const errors = new Map();

  for (const entity of records || []) {
    const fingerprint = examSemanticFingerprint(entity);
    const slug = String(entity?.slug || entity?.id || '').trim();
    const title = String(entity?.title || entity?.name || '').trim();
    if (!fingerprint || !slug || !title) continue;
    const bucket = byFingerprint.get(fingerprint) || [];
    bucket.push({ slug, title });
    byFingerprint.set(fingerprint, bucket);
  }

  for (const bucket of byFingerprint.values()) {
    const titles = [...new Set(bucket.map(item => item.title.toLowerCase()))];
    if (bucket.length < 2 || titles.length < 2) continue;
    for (const item of bucket) {
      const peers = bucket.filter(peer => peer.slug !== item.slug).map(peer => peer.title);
      const current = errors.get(item.slug) || [];
      current.push(`Exam overview duplicates another exam template: ${peers.slice(0, 3).join(', ')}`);
      errors.set(item.slug, current);
    }
  }

  return errors;
}

export function duplicateQuestionTemplateErrors(records) {
  const byFingerprint = new Map();
  const errors = new Map();

  for (const entity of records || []) {
    const fingerprint = questionSemanticFingerprint(entity);
    const slug = String(entity?.slug || entity?.id || '').trim();
    const title = String(entity?.title || entity?.question || '').trim();
    if (!fingerprint || !slug || !title) continue;
    const bucket = byFingerprint.get(fingerprint) || [];
    bucket.push({ slug, title });
    byFingerprint.set(fingerprint, bucket);
  }

  for (const bucket of byFingerprint.values()) {
    const titles = [...new Set(bucket.map((item) => item.title.toLowerCase()))];
    if (bucket.length < 2 || titles.length < 2) continue;
    for (const item of bucket) {
      const peers = bucket.filter((peer) => peer.slug !== item.slug).map((peer) => peer.title);
      const current = errors.get(item.slug) || [];
      current.push(`Question direct answer duplicates another Question page: ${peers.slice(0, 3).join(', ')}`);
      errors.set(item.slug, current);
    }
  }

  return errors;
}

export function duplicateComparisonPairErrors(records) {
  const byFingerprint = new Map();
  const errors = new Map();

  for (const entity of records || []) {
    const fingerprint = comparisonSemanticFingerprint(entity);
    const slug = String(entity?.slug || entity?.id || '').trim();
    if (!fingerprint || !slug) continue;
    const bucket = byFingerprint.get(fingerprint) || [];
    bucket.push(slug);
    byFingerprint.set(fingerprint, bucket);
  }

  for (const bucket of byFingerprint.values()) {
    if (bucket.length < 2) continue;
    for (const slug of bucket) {
      const current = errors.get(slug) || [];
      current.push('Comparison pair duplicates another published comparison');
      errors.set(slug, current);
    }
  }
  return errors;
}

export function publicationAuditRecord(type, entity, report) {
  return {
    type,
    slug: report.slug,
    title: report.title,
    sourceFile: entity?._sourceFile || '',
    decision: report.publishable ? 'approved' : 'excluded',
    indexable: Boolean(report.publishable),
    basePublishable: Boolean(report.basePublishable),
    semanticErrors: report.semanticErrors || [],
    errors: report.errors || [],
    warnings: report.warnings || []
  };
}
