import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const PATHS = Object.freeze({
  root: ROOT,
  src: path.join(ROOT, 'src'),
  srcPages: path.join(ROOT, 'src', 'pages'),
  srcComponents: path.join(ROOT, 'src', 'components'),
  srcFeatures: path.join(ROOT, 'src', 'features'),
  srcFirebase: path.join(ROOT, 'src', 'firebase'),
  srcLib: path.join(ROOT, 'src', 'lib'),
  srcStyles: path.join(ROOT, 'src', 'styles'),
  content: path.join(ROOT, 'content'),
  careers: path.join(ROOT, 'content', 'careers'),
  exams: path.join(ROOT, 'content', 'exams'),
  studyAbroad: path.join(ROOT, 'content', 'study-abroad'),
  sharedContent: path.join(ROOT, 'content', 'shared'),
  institutions: path.join(ROOT, 'content', 'institutions'),
  institutionDirectory: path.join(ROOT, 'content', 'institutions', 'directory'),
  institutionDetails: path.join(ROOT, 'content', 'institutions', 'details'),
  institutionRegistries: path.join(ROOT, 'content', 'institutions', 'registries'),
  institutionEvidence: path.join(ROOT, 'content', 'institutions', 'evidence'),
  institutionSchemas: path.join(ROOT, 'content', 'institutions', 'schemas'),
  tools: path.join(ROOT, 'tools'),
  toolBuild: path.join(ROOT, 'tools', 'build'),
  toolData: path.join(ROOT, 'tools', 'data'),
  toolSeo: path.join(ROOT, 'tools', 'seo'),
  toolValidation: path.join(ROOT, 'tools', 'validation'),
  toolMigrations: path.join(ROOT, 'tools', 'migrations'),
  toolRelease: path.join(ROOT, 'tools', 'release'),
  toolShared: path.join(ROOT, 'tools', 'shared'),
  scripts: path.join(ROOT, 'scripts'),
  tests: path.join(ROOT, 'tests'),
  testUnit: path.join(ROOT, 'tests', 'unit'),
  testIntegration: path.join(ROOT, 'tests', 'integration'),
  testData: path.join(ROOT, 'tests', 'data'),
  testDataInstitutions: path.join(ROOT, 'tests', 'data', 'institutions'),
  testDataCareers: path.join(ROOT, 'tests', 'data', 'careers'),
  testDataExams: path.join(ROOT, 'tests', 'data', 'exams'),
  testDataStudyAbroad: path.join(ROOT, 'tests', 'data', 'study-abroad'),
  testSecurity: path.join(ROOT, 'tests', 'security'),
  testSeo: path.join(ROOT, 'tests', 'seo'),
  testSite: path.join(ROOT, 'tests', 'site'),
  testE2e: path.join(ROOT, 'tests', 'e2e'),
  docs: path.join(ROOT, 'docs'),
  public: path.join(ROOT, 'public'),
  publicImages: path.join(ROOT, 'public', 'images'),
  publicIcons: path.join(ROOT, 'public', 'icons'),
  publicFonts: path.join(ROOT, 'public', 'fonts'),
  publicFavicon: path.join(ROOT, 'public', 'favicon'),
  publicManifest: path.join(ROOT, 'public', 'manifest'),
  config: path.join(ROOT, 'config'),
  configFirebase: path.join(ROOT, 'config', 'firebase'),
  configSeo: path.join(ROOT, 'config', 'seo'),
  configSecurity: path.join(ROOT, 'config', 'security'),
  configValidation: path.join(ROOT, 'config', 'validation'),
  configRouting: path.join(ROOT, 'config', 'routing'),
  configEnvironments: path.join(ROOT, 'config', 'environments'),
  data: path.join(ROOT, 'data'),
  assets: path.join(ROOT, 'assets'),
  artifacts: path.join(ROOT, '.artifacts'),
  site: path.join(ROOT, '_site'),
  github: path.join(ROOT, '.github')
});

export function fromRoot(...segments) {
  return path.join(ROOT, ...segments);
}

export function relativeToRoot(value) {
  return path.relative(ROOT, value).replace(/\\/g, '/');
}
