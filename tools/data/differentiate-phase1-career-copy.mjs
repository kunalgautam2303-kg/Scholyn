#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { writeJsonWithRetry } from '../../scripts/write-file-retry.mjs';

const root = process.cwd();
const dataDir = path.join(root, 'data');
const manualDomains = new Set(['design', 'engineering', 'media', 'medicine', 'performing-arts', 'psychology', 'pure-sciences-research', 'sports', 'vocational-skills']);

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const unique = (values) => [...new Set((values || []).flat().map(clean).filter(Boolean))];

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}
async function readOptionalJson(file) {
  try { return await readJson(file); }
  catch (error) { if (error?.code === 'ENOENT') return {}; throw error; }
}
async function writeJson(file, value) {
  await writeJsonWithRetry(file, value);
}

function distinctiveTerms(career) {
  return unique(career?._phase1Lexicon || []).slice(0, 10);
}

function knowledge(career) {
  return unique([
    ...distinctiveTerms(career),
    ...(career?.skillProfile?.coreKnowledge || []),
    ...(career.skills || []),
    clean(career.focus)
  ]).slice(0, 12);
}

function responsibilities(career) {
  return unique(career?.work?.responsibilities || career.dailyWork || []).slice(0, 5);
}

function focusMarker(career) {
  return clean(career.focus || career?.summary?.oneLine || career.name);
}

function overview(career) {
  const focus = focusMarker(career);
  const terms = distinctiveTerms(career);
  const know = knowledge(career);
  const skills = unique(career.skills || []).slice(0, 8);
  const outputs = unique(career?.work?.deliverables || []).slice(0, 2);
  return clean([
    `${career.name}: ${focus}.`,
    terms.length ? `Practice markers: ${terms.join('; ')}.` : '',
    know.length ? `Knowledge areas: ${know.join('; ')}.` : '',
    skills.length ? `Applied skills: ${skills.join('; ')}.` : '',
    outputs.length ? `Outputs: ${outputs.join('; ')}.` : ''
  ].filter(Boolean).join(' '));
}

function whyChoose(career) {
  const suited = unique(career?.fit?.suitedFor || []).slice(0, 4);
  const notSuited = unique(career?.fit?.mayNotSuitIf || []).slice(0, 2);
  const skills = unique(career.skills || []).slice(0, 6);
  const terms = distinctiveTerms(career);
  return clean([
    `${career.name} suits students specifically interested in ${focusMarker(career)}.`,
    terms.length ? `Students should be comfortable learning ${terms.slice(0, 4).join(', ')}.` : '',
    suited.length ? `Fit signals: ${suited.join(' ')}` : '',
    skills.length ? `Strengths used in the role: ${skills.join(', ')}.` : '',
    notSuited.length ? `Potential mismatch: ${notSuited.join(' ')}` : ''
  ].filter(Boolean).join(' '));
}

function dailyWork(career) {
  const focus = focusMarker(career);
  const work = responsibilities(career);
  const projects = unique(career?.work?.commonProjects || []);
  const outputs = unique(career?.work?.deliverables || []);
  const collaborators = unique(career?.work?.collaborators || []);
  const know = knowledge(career);
  const skills = unique(career.skills || []);
  const terms = distinctiveTerms(career);
  const items = [
    projects[0] ? `Handle ${projects[0]} using ${terms[0] || know[0] || focus} and ${skills[0] || 'role-specific judgement'}.` : work[0],
    outputs[0] ? `Produce ${outputs[0]} while applying ${terms[1] || know[1] || focus} and ${skills[1] || 'quality control'}.` : work[1],
    projects[1] ? `Coordinate ${projects[1]} with ${collaborators[0] || 'the relevant specialist team'}, using ${terms[2] || know[2] || focus}.` : work[2],
    outputs[1] ? `Review the quality of ${outputs[1]} using ${terms[3] || skills[2] || know[3] || focus}.` : work[3],
    `Maintain current practice in ${terms[4] || focus}, document decisions and follow the standards that apply to ${career.name}.`
  ];
  return unique(items.filter(Boolean));
}

function workEnvironment(career) {
  const employers = unique(career.employerTypes || career?.employment?.employerTypes || []).slice(0, 4);
  const collaborators = unique(career?.work?.collaborators || []).slice(0, 3);
  const terms = distinctiveTerms(career);
  return clean([
    `${career.name} settings are shaped by ${focusMarker(career)}.`,
    terms.length ? `Role-specific activity can involve ${terms.slice(0, 4).join(', ')}.` : '',
    employers.length ? `Employer contexts: ${employers.join('; ')}.` : '',
    collaborators.length ? `Collaborators: ${collaborators.join('; ')}.` : '',
    clean(career?.work?.fieldwork),
    clean(career?.work?.remoteWork)
  ].filter(Boolean).join(' '));
}

function futureScope(career) {
  const growing = unique(career?.future?.growingSpecialisations || []).slice(0, 3);
  const barriers = unique(career?.reality?.entryBarriers || []).slice(0, 2);
  const skills = unique(career.skills || []).slice(0, 6);
  const terms = distinctiveTerms(career);
  return clean([
    `${career.name} demand is tied to organisations needing capability in ${focusMarker(career)}.`,
    terms.length ? `Specialist capability can deepen through ${terms.slice(0, 4).join(', ')}.` : '',
    growing.length ? `Growth areas: ${growing.join('; ')}.` : '',
    skills.length ? `Progression evidence: ${skills.join(', ')}.` : '',
    barriers.length ? `Entry constraints: ${barriers.join(' ')}` : ''
  ].filter(Boolean).join(' '));
}

function aiImpact(career) {
  const automating = unique(career?.future?.decliningOrAutomatingTasks || []).slice(0, 3);
  const aiSkills = unique(career?.future?.skillsToBuildForAI || []).slice(0, 4);
  const terms = distinctiveTerms(career);
  return clean([
    `AI affects ${career.name} mainly where software can assist tasks inside ${focusMarker(career)}.`,
    terms.length ? `Human verification remains especially important around ${terms.slice(0, 4).join(', ')}.` : '',
    automating.length ? `Automation exposure: ${automating.join('; ')}.` : '',
    aiSkills.length ? `Human capabilities to strengthen: ${aiSkills.join('; ')}.` : '',
    `Professional accountability remains necessary for verification, context, safety, ethics and consequential judgement.`
  ].filter(Boolean).join(' '));
}

function compatibilityEmployerTypes(career) {
  const focus = focusMarker(career);
  return unique(career?.employment?.employerTypes || career.employerTypes || []).slice(0, 6)
    .map((employer) => `${employer} — ${career.name} work focused on ${focus}`);
}

function compatibilityOpportunities(career) {
  const focus = focusMarker(career);
  const progression = career?.progression || {};
  const growing = unique(career?.future?.growingSpecialisations || []);
  const roles = unique([
    ...(progression.entryRoles || []),
    ...(progression.midCareerRoles || []),
    ...(progression.seniorRoles || []),
    ...(progression.specialistTracks || [])
  ]).slice(0, 5);
  const rows = roles.map((role, index) => {
    const specialization = growing.length ? growing[index % growing.length] : focus;
    return `${role} — progression through ${specialization} within ${focus}`;
  });
  if (rows.length < 2) {
    rows.push(`${career.name} specialist — deeper responsibility for ${focus}`);
    rows.push(`${career.name} lead — advanced coordination and accountability in ${focus}`);
  }
  return unique(rows).slice(0, 6);
}

function compatibilityEducationPath(career) {
  const base = clean(career.educationPath);
  const focus = focusMarker(career);
  const training = clean(career?.education?.trainingAndLicensing);
  const marker = `role-specific preparation in ${focus}`;
  if (normalizeText(base).includes(normalizeText(focus))) return base;
  return clean(`${base} -> ${marker}${training ? ` -> ${training}` : ''}`);
}

function normalizeText(value) {
  return clean(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const lexicon = await readOptionalJson(path.join(dataDir, 'career-distinctive-lexicon.json'));
const index = await readJson(path.join(dataDir, 'careers.json'));
let changed = 0;
for (const domain of index.domains || []) {
  if (manualDomains.has(domain.id)) continue;
  const detailPath = path.join(dataDir, String(domain.file || '').replace(/\.json$/i, '-details.json'));
  const detail = await readJson(detailPath);
  for (const career of detail.careers || []) {
    if (career.schemaVersion !== 2) continue;
    Object.defineProperty(career, '_phase1Lexicon', {
      value: unique(lexicon[`${domain.id}/${career.id}`] || []),
      enumerable: false,
      configurable: true
    });
    career.overview = overview(career);
    career.whyChoose = whyChoose(career);
    career.dailyWork = dailyWork(career);
    career.workEnvironment = workEnvironment(career);
    career.futureScope = futureScope(career);
    career.aiImpact = aiImpact(career);
    career.employerTypes = compatibilityEmployerTypes(career);
    career.careerOpportunities = compatibilityOpportunities(career);
    career.educationPath = compatibilityEducationPath(career);
    // Do not copy legacy differentiated fields back into the structured V2
    // dossier. Public career pages render summary/work/future from the V2
    // objects so student-facing copy stays natural and evidence-oriented.
    changed += 1;
  }
  await writeJson(detailPath, detail);
}
console.log(`Differentiated publication copy for ${changed} generated Career V2 placements; manual Design and Engineering copy preserved.`);
