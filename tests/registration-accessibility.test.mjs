import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const read = relative => fs.readFile(new URL(`../${relative}`, import.meta.url), 'utf8');
const roles = ['student', 'counselor', 'school'];
const variants = [
  { page: role => `auth/register-${role}.html`, script: 'assets/js/auth.js' },
  { page: role => `src/features/authentication/auth/register-${role}.source.html`, script: 'src/features/authentication/auth.js' }
];
const expectedNames = {
  password: 'Show or hide password',
  confirmPassword: 'Show or hide confirmation password'
};

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)]
    .map(([, name, doubleQuoted, singleQuoted]) => [name, doubleQuoted ?? singleQuoted ?? '']));
}

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'gi'))].map(match => attributes(match[1]));
}

function passwordControls(html) {
  return [...html.matchAll(/<div\b[^>]*class="input-box"[^>]*>([\s\S]*?)<\/div>/gi)]
    .flatMap(([, box]) => {
      const button = tags(box, 'button').find(tag => tag.class?.split(/\s+/).includes('password-toggle'));
      if (!button) return [];
      return [{ input: tags(box, 'input')[0], button, icon: tags(box, 'i').find(tag => tag.class?.split(/\s+/).includes('bi-eye')) }];
    });
}

function passwordLabels(html) {
  return [...html.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label>/gi)]
    .filter(([, , text]) => /^(Password|Confirm Password)$/.test(text.trim()))
    .map(([, attrs, text]) => ({ ...attributes(attrs), text: text.trim() }));
}

for (const role of roles) {
  for (const variant of variants) {
    const file = variant.page(role);

    test(`${file}: password controls have distinct names and valid field relationships`, async () => {
      const html = await read(file);
      const controls = passwordControls(html);
      const labels = passwordLabels(html);
      assert.equal(controls.length, 2);
      assert.equal(tags(html, 'button').filter(tag => tag.class?.split(/\s+/).includes('password-toggle')).length, 2);
      assert.deepEqual(tags(html, 'input').filter(tag => tag.type === 'password').map(tag => tag.id), ['password', 'confirmPassword']);

      for (const { input, button, icon } of controls) {
        assert.ok(input);
        assert.equal(input.type, 'password');
        assert.ok(Object.hasOwn(input, 'required'), `${input.id} remains required`);
        assert.equal(button.type, 'button', 'visibility control must not submit the form');
        assert.equal(button['aria-label'], expectedNames[input.id]);
        assert.equal(button['aria-controls'], input.id, 'control must identify the password field in its own input box');
        assert.equal(tags(html, 'input').filter(tag => tag.id === button['aria-controls']).length, 1);
        assert.ok(labels.some(label => label.for === input.id && label.text === (input.id === 'password' ? 'Password' : 'Confirm Password')));
        assert.equal(icon?.['aria-hidden'], 'true', 'eye icon is decorative');
        assert.ok(!Object.hasOwn(button, 'disabled'));
        assert.ok(!Object.hasOwn(button, 'hidden'));
        assert.ok(button.tabindex === undefined || Number(button.tabindex) >= 0, 'control stays keyboard reachable');
        assert.ok(!Object.hasOwn(button, 'aria-pressed'), 'stable action label does not claim an unsynchronized toggle state');
      }
    });

    test(`${file}: existing visibility handler toggles each password independently without changing its value`, async () => {
      const controls = passwordControls(await read(file));
      assert.equal(controls.length, 2);
      const buttons = controls.map(({ input, button }) => {
        const field = { ...input, value: 'sample-password' };
        const listeners = new Map();
        return {
          ...button,
          field,
          getAttribute: name => button[name] ?? null,
          addEventListener(event, listener) {
            const handlers = listeners.get(event) || [];
            handlers.push(listener);
            listeners.set(event, handlers);
          },
          closest: selector => selector === '.input-box' ? {
            querySelector: query => query.split(',').some(part => {
              const match = part.trim().match(/^input\[type=['"]([^'"]+)['"]\]$/);
              return match?.[1] === field.type;
            }) ? field : null
          } : null,
          click() {
            assert.equal(listeners.get('click')?.length, 1, 'existing class selector must wire exactly one click handler');
            for (const listener of listeners.get('click')) listener();
          }
        };
      });
      // Evaluate the real handler without dispatching page initialization or account actions.
      const context = vm.createContext({
        window: { addEventListener() {} },
        document: {
          querySelectorAll: selector => selector === '.password-toggle' ? buttons : [],
          getElementById: id => buttons.find(button => button.field.id === id)?.field || null
        }
      });
      vm.runInContext(await read(variant.script), context, { filename: variant.script });
      vm.runInContext('setupPasswordToggles()', context);

      for (const [index, button] of buttons.entries()) {
        button.click();
        assert.deepEqual(buttons.map(item => item.field.type), index === 0 ? ['text', 'password'] : ['password', 'text']);
        assert.equal(button.getAttribute('aria-label'), expectedNames[button.field.id]);
        assert.equal(button.getAttribute('aria-controls'), button.field.id);
        button.click();
        assert.deepEqual(buttons.map(item => item.field.type), ['password', 'password']);
        assert.ok(buttons.every(item => item.field.value === 'sample-password'), 'revealing and hiding must retain both values');
      }
    });
  }

  test(`register-${role}: deployed and source password accessibility stay in parity`, async () => {
    const [deployed, source] = await Promise.all(variants.map(variant => read(variant.page(role))));
    assert.deepEqual(passwordControls(source), passwordControls(deployed));
    assert.deepEqual(passwordLabels(source), passwordLabels(deployed));
  });
}
