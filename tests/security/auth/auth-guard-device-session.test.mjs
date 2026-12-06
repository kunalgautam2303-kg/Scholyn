import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

test('assessment auth guard restores a Firebase-persisted production session without another login', async () => {
  const source = await fs.readFile(new URL('../assets/js/auth-guard.js', import.meta.url), 'utf8');
  const classes = new Set();
  let replaceCalls = 0;
  let redirectTimerCalls = 0;
  let firebaseSessionChecks = 0;

  const session = { uid: 'student-1', role: 'student', email: 'student@example.com' };
  const documentObject = {
    currentScript: {
      src: 'https://scholyn.in/assets/js/auth-guard.js',
      dataset: { loginUrl: '../auth/login.html', pageType: 'Career Assessment' }
    },
    readyState: 'complete',
    documentElement: {
      classList: {
        add(value) { classes.add(value); },
        remove(value) { classes.delete(value); }
      }
    },
    head: { appendChild() {} },
    body: { prepend() {} },
    createElement(tag) {
      if (tag === 'style') return { textContent: '' };
      return { className: '', innerHTML: '' };
    },
    getElementById() { return null; },
    addEventListener() {}
  };

  const windowObject = {
    location: {
      origin: 'https://scholyn.in',
      hostname: 'scholyn.in',
      pathname: '/assessment/index.html',
      search: '',
      hash: '',
      href: 'https://scholyn.in/assessment/index.html',
      replace() { replaceCalls += 1; }
    },
    setTimeout(callback) { redirectTimerCalls += 1; callback(); return 1; },
    clearTimeout() {},
    addEventListener() {},
    removeEventListener() {},
    ScholynFirebase: {
      async getCurrentSession() {
        firebaseSessionChecks += 1;
        return session;
      }
    }
  };

  const context = vm.createContext({
    window: windowObject,
    document: documentObject,
    localStorage: {
      getItem() { return JSON.stringify({ uid: 'forged-browser-value', role: 'admin' }); },
      setItem() {},
      removeItem() {}
    },
    console,
    URL,
    Date,
    Promise
  });

  vm.runInContext(source, context, { filename: 'auth-guard.js' });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(firebaseSessionChecks, 1, 'production authorization must verify the Firebase session');
  assert.equal(replaceCalls, 0, 'a restored Firebase session must not be redirected to login');
  assert.equal(redirectTimerCalls, 0, 'the login redirect timer must not run for an authenticated session');
  assert.equal(classes.has('scholyn-authenticated'), true);
  assert.equal(classes.has('scholyn-auth-checking'), false);
});
