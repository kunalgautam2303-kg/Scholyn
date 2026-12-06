import assert from 'node:assert/strict';
import test from 'node:test';
import { isGovernmentPublicInstitution } from '../scripts/public-education-policy.mjs';

test('government/public institution policy fails closed on generic and private records', () => {
  assert.equal(isGovernmentPublicInstitution({
    name: 'A P GOYAL SHIMLA UNIVERSITY',
    type: 'Private University',
    category: 'University'
  }), false);

  assert.equal(isGovernmentPublicInstitution({
    name: 'Example Arts and Science College',
    type: 'Affiliated College',
    category: 'AISHE College',
    officialWebsite: 'https://examplecollege.edu.in/'
  }), false);
});

test('government/public institution policy accepts explicit public ownership signals', () => {
  assert.equal(isGovernmentPublicInstitution({
    name: 'GOVT. FIRST GRADE COLLEGE, KOKATANOOR',
    type: 'Affiliated College',
    category: 'AISHE College',
    officialWebsite: 'https://gfgc.kar.nic.in/katgeri/'
  }), true);

  assert.equal(isGovernmentPublicInstitution({
    name: 'Indian Institute of Technology Delhi',
    type: 'Higher Education Institution'
  }), true);

  assert.equal(isGovernmentPublicInstitution({
    name: 'Example Central University',
    type: 'Central University'
  }), true);
});

test('private classification takes precedence over public-looking words', () => {
  assert.equal(isGovernmentPublicInstitution({
    name: 'Government Skills Private University',
    type: 'Private University',
    officialWebsite: 'https://example.edu.in/'
  }), false);
});
