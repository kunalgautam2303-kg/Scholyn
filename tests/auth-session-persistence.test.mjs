import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

function createEventHub() {
  const listeners = new Map();
  return {
    addEventListener(type, callback) {
      const group = listeners.get(type) || new Set();
      group.add(callback);
      listeners.set(type, group);
    },
    removeEventListener(type, callback) {
      listeners.get(type)?.delete(callback);
    },
    dispatchEvent(event) {
      for (const callback of [...(listeners.get(event.type) || [])]) callback(event);
      return true;
    }
  };
}

test('protected pages wait for delayed Firebase restoration instead of forcing a second login', async () => {
  const source = await fs.readFile(new URL('../assets/js/auth-gate.js', import.meta.url), 'utf8');
  const windowEvents = createEventHub();
  const documentEvents = createEventHub();
  let replaceCalls = 0;
  let currentSessionCalls = 0;

  const windowObject = {
    ...windowEvents,
    ScholynFirebase: null
  };
  const documentObject = {
    ...documentEvents,
    body: { dataset: { authGate: 'protected' }, innerHTML: '' },
    querySelectorAll: () => [],
    querySelector: () => null,
    getElementById: () => null,
    createElement: () => ({ addEventListener() {}, style: {} })
  };
  const locationObject = {
    href: 'https://scholyn.in/assessment/index.html',
    origin: 'https://scholyn.in',
    pathname: '/assessment/index.html',
    replace() { replaceCalls += 1; }
  };

  const context = vm.createContext({
    window: windowObject,
    document: documentObject,
    location: locationObject,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    console,
    URL,
    setTimeout,
    clearTimeout
  });

  vm.runInContext(source, context, { filename: 'auth-gate.js' });
  documentObject.dispatchEvent({ type: 'DOMContentLoaded' });

  await new Promise(resolve => setTimeout(resolve, 1100));
  windowObject.ScholynFirebase = {
    async getCurrentSession() {
      currentSessionCalls += 1;
      // Keep this account fully activated so this test isolates delayed Firebase session restoration.
      return {
        uid: 'student-1',
        role: 'student',
        email: 'student@example.com',
        profile: { mobileVerified: true, accountStatus: 'active' }
      };
    }
  };
  windowObject.dispatchEvent({ type: 'scholyn-firebase-ready' });

  await new Promise(resolve => setTimeout(resolve, 100));

  assert.equal(replaceCalls, 0, 'an activated authenticated user must not be redirected while Firebase is restoring');
  assert.equal(currentSessionCalls, 1, 'the restored Firebase session should be read once');
});
