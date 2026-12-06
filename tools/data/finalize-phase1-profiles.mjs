#!/usr/bin/env node
import fs from 'node:fs/promises';
import { writeTextWithRetry } from '../../scripts/write-file-retry.mjs';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const examContentDir = path.join(root, 'content', 'exams');
const MANUAL_CAREER_DOMAINS = new Set(['design', 'engineering', 'media', 'medicine', 'performing-arts', 'psychology', 'pure-sciences-research', 'sports', 'vocational-skills']);

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function uniqueStrings(values) {
  return [...new Set((values || []).flat().map(clean).filter(Boolean))];
}

function extendText(value, minimum, addition) {
  const original = clean(value);
  if (original.length >= minimum) return original;
  return clean(`${original} ${addition}`);
}

function trimMeta(value) {
  let text = clean(value);
  if (text.length > 160) {
    const clipped = text.slice(0, 157);
    text = `${clipped.replace(/\s+\S*$/, '').trim()}...`;
  }
  return text;
}

function careerMeta(career) {
  const name = clean(career?.name || career?.title || 'this career');
  return trimMeta(`Explore ${name} in India: subjects, education path, daily work, skills, salary context, progression and future scope.`);
}

function examMeta(exam) {
  const source = clean(exam?.overview || exam?.fullName || '');
  let text = source ? `${exam.name}: ${source}` : `${exam.name}: explore eligibility, exam pattern, syllabus, selection outcomes, preparation and verified official sources on Scholyn.`;
  if (text.length < 80) text += ' Check eligibility, pattern, syllabus, outcomes and official-source guidance on Scholyn.';
  return trimMeta(text);
}

function pluralizeWord(word) {
  if (!word) return word;
  if (/[^A-Za-z]$/.test(word)) return `${word}s`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  if (/man$/i.test(word)) return `${word.slice(0, -3)}men`;
  return `${word}s`;
}

function pluralizeTitle(title) {
  const parts = clean(title).split(' ').filter(Boolean);
  if (!parts.length) return clean(title);
  parts[parts.length - 1] = pluralizeWord(parts[parts.length - 1]);
  return parts.join(' ');
}

function semanticCareerDescription(career) {
  const roleLabel = pluralizeTitle(career.name);
  const source = clean(career?.summary?.oneLine || career?.overview || career?.whyChoose || '');
  const lead = `${roleLabel} work through the specific responsibilities, education routes, skills and work settings described in this profile.`;
  return clean(source ? `${lead} ${source}` : lead);
}

function focusKnowledge(career) {
  const focusParts = clean(career.focus)
    .split(/,|;|\band\b|\bthrough\b|\busing\b|\bfor\b/i)
    .map(clean)
    .filter(part => part.length >= 3);
  return uniqueStrings([
    ...(career?.skillProfile?.coreKnowledge || []),
    ...focusParts,
    ...(career.skills || [])
  ]).slice(0, 6);
}

function distinctGeneratedOverview(career) {
  const focus = clean(career.focus);
  const responsibilities = uniqueStrings(career?.work?.responsibilities || career.dailyWork || []);
  const projects = uniqueStrings(career?.work?.commonProjects || []);
  const deliverables = uniqueStrings(career?.work?.deliverables || []);
  const collaborators = uniqueStrings(career?.work?.collaborators || []);
  return clean([
    `${career.name} specializes in ${focus}.`,
    responsibilities[0],
    responsibilities[1],
    projects.length ? `Typical assignments include ${projects.slice(0, 2).join(' and ')}.` : '',
    deliverables.length ? `The role is accountable for outputs such as ${deliverables.slice(0, 2).join(' and ')}.` : '',
    collaborators.length ? `Work is coordinated with ${collaborators.slice(0, 2).join(' and ')}.` : ''
  ].filter(Boolean).join(' '));
}

function distinctGeneratedWhyChoose(career) {
  const focus = clean(career.focus);
  const suited = uniqueStrings(career?.fit?.suitedFor || []);
  const notSuited = uniqueStrings(career?.fit?.mayNotSuitIf || []);
  return clean([
    `${career.name} is worth considering for a student who wants sustained responsibility for ${focus}.`,
    suited[1],
    suited[2],
    notSuited[0] ? `It may be a poor fit if ${notSuited[0].replace(/^You\s+/i, 'you ')}` : ''
  ].filter(Boolean).join(' '));
}

function distinctGeneratedFuture(career) {
  const focus = clean(career.focus);
  const growing = uniqueStrings(career?.future?.growingSpecialisations || []);
  const barriers = uniqueStrings(career?.reality?.entryBarriers || []);
  return clean([
    `Future opportunities for ${career.name} depend on continuing demand for ${focus}.`,
    growing.length ? `Growth paths include ${growing.slice(0, 2).join(' and ')}.` : '',
    barriers[0] ? `Entry and progression are shaped by ${barriers[0]}` : '',
    `Candidates become more competitive when they can demonstrate current, role-specific competence rather than relying only on the qualification title.`
  ].filter(Boolean).join(' '));
}

function distinctGeneratedAi(career) {
  const focus = clean(career.focus);
  const automated = uniqueStrings(career?.future?.decliningOrAutomatingTasks || []);
  const skills = uniqueStrings(career?.future?.skillsToBuildForAI || []);
  return clean([
    `For ${career.name}, AI changes the parts of ${focus} that can be searched, drafted, classified, simulated or processed reliably by software.`,
    automated[0] ? `The most automatable work currently recorded is ${automated[0]}` : '',
    skills.length ? `The stronger human capabilities are ${skills.slice(0, 3).join(', ')}.` : '',
    `Accountability remains with the professional wherever quality, context, safety, ethics or consequential judgement must be verified.`
  ].filter(Boolean).join(' '));
}

function distinctGeneratedDailyWork(career) {
  const responsibilities = uniqueStrings(career?.work?.responsibilities || career.dailyWork || []);
  const projects = uniqueStrings(career?.work?.commonProjects || []);
  return responsibilities.map((responsibility, index) => {
    const project = projects.length ? projects[index % projects.length] : '';
    return clean(project ? `${responsibility} This responsibility contributes directly to ${project}.` : responsibility);
  });
}

function distinctGeneratedEnvironment(career) {
  const focus = clean(career.focus);
  const base = clean(career?.work?.workEnvironment || career.workEnvironment);
  const fieldwork = clean(career?.work?.fieldwork);
  const remote = clean(career?.work?.remoteWork);
  return clean(`${base} For ${career.name}, the balance of settings is determined specifically by ${focus}. ${fieldwork} ${remote}`);
}

function normalizeCareerV2(career, domainId) {
  const focus = clean(career.focus || career?.summary?.oneLine || career.name);
  const domainName = clean(career?.domain?.name || 'this field');

  if (!MANUAL_CAREER_DOMAINS.has(domainId)) {
    // Keep the structured Career Profile V2 dossier as the source of truth.
    // Legacy compatibility fields may be differentiated later, but must not
    // overwrite the cleaner summary/work/future objects used by public pages.
    career.overview = clean(career?.summary?.overview || career.overview);
    career.whyChoose = clean(career.whyChoose);
    career.dailyWork = uniqueStrings(career?.work?.responsibilities || career.dailyWork || []);
    career.workEnvironment = clean(career?.work?.workEnvironment || career.workEnvironment);
    career.futureScope = clean(career?.future?.demand || career.futureScope);
    career.aiImpact = clean(career?.future?.aiImpact || career.aiImpact);
  }

  career.metaDescription = careerMeta(career);
  career.description = semanticCareerDescription(career);

  if (career.summary) {
    career.summary.overview = extendText(
      career.summary.overview || career.overview,
      160,
      `In ${career.name} work, the defining focus is ${focus}; students should judge the occupation by these role-specific responsibilities and education requirements rather than by the broader ${domainName} label alone.`
    );
    career.overview = career.summary.overview;
  }

  if (career.work) {
    career.work.workEnvironment = extendText(
      career.work.workEnvironment || career.workEnvironment,
      80,
      `The working pattern for ${career.name} changes according to ${focus}, employer type, project or case demands, and the collaboration required to complete the role responsibly.`
    );
    career.workEnvironment = career.work.workEnvironment;
  }

  career.skillProfile ||= {};
  career.skillProfile.technical = uniqueStrings([...(career.skillProfile.technical || []), ...(career.skills || [])]).slice(0, 6);
  career.skillProfile.coreKnowledge = focusKnowledge(career);
  career.skillProfile.softSkills = uniqueStrings([
    ...(career.skillProfile.softSkills || []),
    ...(career?.fit?.workStyle || [])
  ]).slice(0, 5);
  career.skillProfile.digitalTools = uniqueStrings(career.skillProfile.digitalTools || []).slice(0, 5);
  career.skillProfile.emergingSkills = uniqueStrings(career.skillProfile.emergingSkills || []).slice(0, 5);

  if (career.future) {
    career.future.demand = extendText(
      career.future.demand || career.futureScope,
      80,
      `Demand for ${career.name} is strongest where employers need accountable capability in ${focus} and can verify role-specific competence through work, projects, supervised practice or recognised qualifications.`
    );
    career.future.aiImpact = extendText(
      career.future.aiImpact || career.aiImpact,
      80,
      `For ${career.name}, human verification remains necessary wherever ${focus} involves quality, safety, ethics, context or consequential decisions that cannot be delegated to automated output alone.`
    );
    career.futureScope = career.future.demand;
    career.aiImpact = career.future.aiImpact;
  }
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function writeJson(file, value) {
  await writeTextWithRetry(file, `${JSON.stringify(value, null, 2)}\n`);
}


async function finalizeCareers() {
  const index = await readJson(path.join(dataDir, 'careers.json'));
  let count = 0;
  for (const domain of index.domains || []) {
    const detailPath = path.join(dataDir, String(domain.file || '').replace(/\.json$/i, '-details.json'));
    const detail = await readJson(detailPath);
    for (const career of detail.careers || []) {
      if (career.schemaVersion !== 2) continue;
      normalizeCareerV2(career, domain.id);
      count += 1;
    }
    await writeJson(detailPath, detail);
  }
  return count;
}

async function walkExamJson(dir) {
  const output = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error?.code === 'ENOENT') return output;
    throw error;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) output.push(...await walkExamJson(full));
    else if (entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('_')) output.push(full);
  }
  return output;
}

async function finalizeExams() {
  const aggregatePath = path.join(dataDir, 'exam-details.json');
  const aggregate = await readJson(aggregatePath);
  const byId = new Map();
  for (const exam of aggregate.exams || []) {
    if (exam.schemaVersion !== 2) continue;
    exam.metaDescription = examMeta(exam);
    byId.set(exam.id, exam.metaDescription);
  }
  await writeJson(aggregatePath, aggregate);

  let canonicalCount = 0;
  for (const file of await walkExamJson(examContentDir)) {
    const doc = await readJson(file);
    if (doc?.exam?.schemaVersion !== 2) continue;
    doc.exam.metaDescription = byId.get(doc.exam.id) || examMeta(doc.exam);
    await writeJson(file, doc);
    canonicalCount += 1;
  }
  return { aggregateCount: byId.size, canonicalCount };
}

const careerCount = await finalizeCareers();
const examCounts = await finalizeExams();
console.log(`Phase 1 publication metadata finalized: ${careerCount} career placements; ${examCounts.aggregateCount} exam profiles; ${examCounts.canonicalCount} canonical exam records.`);
await import('./differentiate-phase1-career-copy.mjs');
