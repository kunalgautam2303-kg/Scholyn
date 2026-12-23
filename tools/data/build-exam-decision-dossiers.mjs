#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../scripts/write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const contentDir = path.join(root, 'content', 'exams');
const cyclesDir = path.join(contentDir, 'cycles');
const PLACEHOLDER_PATTERNS = [
  /check the current official/i,
  /must be confirmed from the current official/i,
  /use the current official/i,
  /follow the current official/i,
  /no unsourced/i,
  /not universally required/i,
  /where applicable/i,
  /depends on the current/i,
  /official notification/i
];

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await writeJsonWithRetry(file, value);
}

async function walkJson(dir, { skipCycles = false } = {}) {
  const output = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT') return output;
    throw error;
  }
  for (const entry of entries) {
    if (skipCycles && entry.isDirectory() && entry.name === 'cycles') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) output.push(...await walkJson(full, { skipCycles }));
    else if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) output.push(full);
  }
  return output;
}

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function array(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function unique(values) {
  return [...new Set(array(values).map(clean).filter(Boolean))];
}

function normalize(value) {
  return clean(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function hasPlaceholder(value) {
  const text = clean(value);
  return text ? PLACEHOLDER_PATTERNS.some(pattern => pattern.test(text)) : true;
}

function sourceRefs(exam) {
  return array(exam.sources).map(source => source?.id).filter(Boolean).slice(0, 2);
}

function answerFromList(prefix, values, fallback) {
  const items = unique(values).map(value => clean(value).replace(/[.;]+$/, ''));
  return items.length ? `${prefix} ${items.join('; ')}.` : fallback;
}

function ensureDecisionFaqs(exam) {
  const refs = sourceRefs(exam);
  const existing = array(exam.faqs);
  const seen = new Set(existing.map(item => normalize(item.question)));
  const outcomes = exam.admissionOrRecruitmentOutcomes || {};
  const eligibility = exam.eligibilityFramework || {};
  const pattern = exam.patternFramework || {};
  const preparation = exam.preparation || {};
  const official = clean(exam.authority?.officialWebsite || exam.officialWebsite);
  const related = unique(exam.relatedExams);

  const candidates = [
    {
      suffix: 'application-process',
      question: `How do I apply for ${exam.name}?`,
      answer: answerFromList(
        `The recorded application route for ${exam.name} is:`,
        exam.applicationProcess,
        `Use the official ${exam.name} website at ${official} and follow the current application notice. Scholyn does not carry forward an older cycle's form dates, fees or upload rules as permanent facts.`
      )
    },
    {
      suffix: 'application-documents',
      question: `Which documents are required for the ${exam.name} application?`,
      answer: `The exact document and upload-specification list for ${exam.name} belongs to the current exam cycle and can change. Use the current information bulletin or application portal at ${official}; do not rely on a previous year's photograph, signature or certificate specifications.`
    },
    {
      suffix: 'application-correction',
      question: `Can I correct my ${exam.name} application after submitting it?`,
      answer: `A correction facility for ${exam.name}, the fields that may be edited and any correction dates are cycle-specific. Scholyn treats this as current-cycle information, so the official notice at ${official} should be checked before assuming that a submitted field can be changed.`
    },
    {
      suffix: 'result-score-rank',
      question: `How are the ${exam.name} result, score or rank used?`,
      answer: `${clean(outcomes.nextStepAfterResult || `The official ${exam.name} result determines the next admission, recruitment or qualification step.`)} The exact score, percentile, normalisation, rank and tie-breaking method must be taken from the current official rules when those methods apply.`
    },
    {
      suffix: 'counselling',
      question: `Is counselling or another selection stage required after ${exam.name}?`,
      answer: `${clean(outcomes.nextStepAfterResult || `A post-result process may apply after ${exam.name}.`)} ${clean(outcomes.counsellingAuthority) ? `The recorded counselling or next authority is ${clean(outcomes.counsellingAuthority)}.` : `The responsible counselling, interview, seat-allocation or recruitment authority should be confirmed from the current result notice.`}`
    },
    {
      suffix: 'exam-day',
      question: `What should I carry on the ${exam.name} exam day?`,
      answer: `Exam-day documents, permitted stationery, reporting time, dress instructions, biometric requirements and prohibited items for ${exam.name} are current-cycle rules. Follow the current admit card and official exam-day instructions at ${official}; Scholyn does not publish a fixed list when the authority can change it.`
    },
    {
      suffix: 'dates-fees',
      question: `Where should I check the latest ${exam.name} dates and fees?`,
      answer: `Use ${official} for the latest ${exam.name} notification, registration window, correction window, admit card, exam date, result, counselling dates and application fees. These are intentionally kept outside the stable Exam Profile so an old cycle cannot appear as current information.`
    },
    {
      suffix: 'eligibility-check',
      question: `How can I confirm that I am eligible for ${exam.name}?`,
      answer: `${clean(eligibility.academicQualification)} ${clean(eligibility.ageRules)} ${clean(eligibility.attemptRules)} Final eligibility should be checked against the current official notice because year-of-passing, category, programme, domicile or other conditions can change.`
    },
    {
      suffix: 'language-calculator',
      question: `Which languages and calculator rules apply to ${exam.name}?`,
      answer: `${unique(pattern.languageOptions).length ? `The stable profile records these language options: ${unique(pattern.languageOptions).join(', ')}.` : `Language availability is not treated as universal in the stable ${exam.name} profile.`} ${clean(pattern.calculatorPolicy || `Calculator and electronic-device rules must be confirmed from the current exam-day instructions.`)}`
    },
    {
      suffix: 'preparation-resources',
      question: `Which official preparation resources should I use for ${exam.name}?`,
      answer: answerFromList(
        `For ${exam.name}, the stable profile recommends:`,
        preparation.officialPracticeResources,
        `Check ${official} for official syllabus documents, sample papers, answer keys or previous papers when the authority publishes them, and match all practice to the current pattern.`
      )
    },
    {
      suffix: 'alternatives-pathway',
      question: `What should I consider if ${exam.name} is not the right route for me?`,
      answer: related.length
        ? `Related examinations currently connected to ${exam.name} include ${related.join(', ')}. Compare eligibility, accepted institutions or services and the exact course or post before treating any one of them as a substitute.`
        : `Do not choose a substitute exam only by category. First identify the exact course, institution, professional qualification or post you want, then use its official admission or recruitment route.`
    }
  ];

  const output = [...existing];
  for (const candidate of candidates) {
    const fingerprint = normalize(candidate.question);
    if (seen.has(fingerprint)) continue;
    output.push({
      id: `${exam.id}-${candidate.suffix}`,
      question: candidate.question,
      answer: clean(candidate.answer),
      sourceRefs: refs
    });
    seen.add(fingerprint);
    if (output.length >= 25) break;
  }
  return output;
}

function requiredSubjectState(exam, subject) {
  const values = unique(exam.eligibilityFramework?.requiredSubjects).map(value => value.toLowerCase());
  if (values.some(value => value.includes(subject))) return 'required';
  const eligibilityText = clean(exam.eligibilityFramework?.academicQualification).toLowerCase();
  if (eligibilityText.includes(subject)) return 'required';
  if (hasPlaceholder(exam.eligibilityFramework?.academicQualification)) return 'varies';
  return 'not-stated';
}

function levelGroup(exam) {
  // The Foundation examination is taken after Class 12 appearance, despite earlier registration.
  if (exam.id === 'ca-foundation') return 'after-class-12';
  const value = `${exam.level || ''} ${exam.examType || ''}`.toLowerCase();
  if (/class 10|matric|secondary|iti|diploma/.test(value)) return 'after-class-10';
  if (/class 12|higher secondary|undergraduate|\bug\b/.test(value)) return 'after-class-12';
  if (/postgraduate|graduate|\bpg\b|mba|professional|recruitment/.test(value)) return 'after-graduation';
  return 'varies';
}

function modeGroup(exam) {
  const mode = clean(exam.patternFramework?.mode || exam.mode).toLowerCase();
  if (/computer|online|cbt/.test(mode)) return 'online';
  if (/paper|offline|pen/.test(mode)) return 'offline';
  return 'varies';
}

function examTypeGroup(exam) {
  const text = `${array(exam.examType).join(' ')} ${exam.category || ''} ${exam.name || ''}`.toLowerCase();
  if (/recruitment|service|officer|civil services|defence/.test(text)) return 'recruitment';
  if (/certification|professional|cfa|frm|cpa|chartered|company secretar|cost accountant/.test(text)) return 'professional';
  return 'entrance';
}

function placeholderCount(exam) {
  const fields = [
    exam.eligibilityFramework?.minimumMarks,
    exam.eligibilityFramework?.ageRules,
    exam.eligibilityFramework?.attemptRules,
    exam.patternFramework?.markingNotes,
    exam.patternFramework?.calculatorPolicy,
    exam.admissionOrRecruitmentOutcomes?.nextStepAfterResult,
    exam.admissionOrRecruitmentOutcomes?.counsellingAuthority
  ];
  const syllabusTopics = array(exam.syllabusFramework).flatMap(section => array(section.topics));
  return [...fields, ...syllabusTopics].filter(hasPlaceholder).length;
}

function dossierStatus(exam, cycle) {
  const placeholders = placeholderCount(exam);
  if (!cycle) return placeholders ? 'source-limited-awaiting-cycle' : 'stable-complete-awaiting-cycle';
  if (cycle.status === 'awaiting-notification') return placeholders ? 'source-limited-awaiting-notification' : 'stable-complete-awaiting-notification';
  return placeholders ? 'source-limited-cycle-verified' : 'decision-dossier-ready';
}

async function loadCycles() {
  const byExam = new Map();
  for (const file of await walkJson(cyclesDir)) {
    const cycle = await readJson(file, null);
    if (!cycle?.examId || cycle.schemaVersion !== 1) continue;
    const previous = byExam.get(cycle.examId);
    if (!previous || clean(cycle.lastVerifiedAt) >= clean(previous.lastVerifiedAt)) byExam.set(cycle.examId, cycle);
  }
  return byExam;
}

async function loadCanonical() {
  const byId = new Map();
  for (const file of await walkJson(contentDir, { skipCycles: true })) {
    const document = await readJson(file, null);
    const exam = document?.exam;
    if (!exam?.id || exam.schemaVersion !== 2) continue;
    if (byId.has(exam.id)) throw new Error(`Duplicate canonical exam profile: ${exam.id}`);
    byId.set(exam.id, { file, document, exam });
  }
  return byId;
}

const inventoryPath = path.join(dataDir, 'exams.json');
const inventoryDoc = await readJson(inventoryPath, { exams: [] });
const canonical = await loadCanonical();
const cycles = await loadCycles();
const runtime = [];
const cycleStatus = [];
let faqExpanded = 0;

for (const item of array(inventoryDoc.exams)) {
  const record = canonical.get(item.id);
  if (!record) throw new Error(`Missing canonical content/exams profile for ${item.id}`);
  const exam = record.exam;
  const beforeFaqs = array(exam.faqs).length;
  exam.faqs = ensureDecisionFaqs(exam);
  if (exam.faqs.length > beforeFaqs) faqExpanded += 1;

  const cycle = cycles.get(exam.id) || null;
  const status = dossierStatus(exam, cycle);
  exam.decisionDossier = {
    stableProfile: 'exam-profile-v2',
    currentCycle: cycle ? cycle.cycle : null,
    currentCycleStatus: cycle ? cycle.status : 'not-yet-recorded',
    placeholderCount: placeholderCount(exam),
    faqCount: exam.faqs.length,
    status
  };

  item.description = clean(exam.overview).length <= 260
    ? clean(exam.overview)
    : `${clean(exam.overview).slice(0, 257).replace(/\s+\S*$/, '').trim()}...`;
  item.officialWebsite = exam.authority?.officialWebsite || exam.officialWebsite || item.officialWebsite;
  item.level = exam.level;
  item.scope = exam.scope;
  item.mode = exam.patternFramework?.mode || exam.mode;
  item.examType = examTypeGroup(exam);
  item.levelGroup = levelGroup(exam);
  item.modeGroup = modeGroup(exam);
  item.mathRequirement = requiredSubjectState(exam, 'math');
  item.biologyRequirement = requiredSubjectState(exam, 'biology');
  item.dossierStatus = status;
  item.verifiedCycleAvailable = Boolean(cycle && cycle.status !== 'awaiting-notification');

  record.document.exam = exam;
  const relativeSource = path.relative(contentDir, record.file).split(path.sep);
  const generatedSource = relativeSource[0] === 'generated';
  if (!generatedSource) await writeJson(record.file, record.document);
  runtime.push(exam);
  cycleStatus.push({
    examId: exam.id,
    cycle: cycle?.cycle || null,
    status: cycle?.status || 'not-yet-recorded',
    lastVerifiedAt: cycle?.lastVerifiedAt || null,
    hasVerifiedCycle: Boolean(cycle && cycle.status !== 'awaiting-notification')
  });
}

const generatedAt = new Date().toISOString();
const runtimeDocument = {
  schemaVersion: 2,
  sourceLayer: 'content/exams',
  generatedAt,
  policy: 'Generated public runtime bundle from canonical content/exams Exam Profile V2 records. data/exam-details.json remains compatibility-only.',
  exams: runtime
};

await writeJson(path.join(dataDir, 'exam-profiles-v2.json'), runtimeDocument);
await writeJson(path.join(dataDir, 'exam-details.json'), {
  ...runtimeDocument,
  compatibilityAlias: true,
  deprecatedSourceName: 'data/exam-details.json'
});
await writeJson(path.join(dataDir, 'exam-cycle-status.json'), {
  schemaVersion: 1,
  generatedAt,
  records: cycleStatus
});
await writeJson(inventoryPath, inventoryDoc);

console.log(`Exam decision dossier build complete: ${runtime.length} canonical profiles; ${faqExpanded} FAQ sets expanded; ${cycles.size} cycle record(s) discovered.`);
