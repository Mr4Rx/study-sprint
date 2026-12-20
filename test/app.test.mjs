import test from 'node:test';
import assert from 'node:assert/strict';

class Element {
  constructor(tag = 'div') {
    this.tag = tag;
    this.children = [];
    this.textContent = '';
    this.events = {};
    this.fields = {};
  }
  elements = { namedItem: name => this.fields[name] ??= new Element('input') };
  append(...children) { this.children.push(...children); }
  replaceChildren() { this.children = []; }
  setAttribute() {}
  focus() {}
  reset() { for (const x of Object.values(this.fields)) x.value = ''; }
  addEventListener(type, fn) { this.events[type] = fn; }
  click() { this.events.click?.(); }
  querySelector(tag) {
    return this.children.find(x => x.tag === tag) ??
      this.children.map(x => x.querySelector(tag)).find(Boolean);
  }
}

test('app entry point renders demo, updates progress and restores it', async t => {
  const dom = new Map(), disk = new Map();
  const querySelector = id => {
    if (!dom.has(id)) dom.set(id, new Element());
    return dom.get(id);
  };
  const mock = {
    document: { querySelector, createElement: tag => new Element(tag), addEventListener() {} },
    localStorage: { getItem: k => disk.get(k), setItem: (k, v) => disk.set(k, v) }
  };
  for (const [key, value] of Object.entries(mock)) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => saved ? Object.defineProperty(globalThis, key, saved) : delete globalThis[key]);
  }
  await import('../app.mjs?test=first-paint');
  assert.equal(querySelector('#planned').textContent, '0 min');
  querySelector('#demo').click();
  assert.equal(querySelector('#tasks').children.length, 4);
  assert.equal(querySelector('#outside').textContent, '50 min');
  querySelector('#calendar').querySelector('button').click();
  assert.equal(querySelector('#completed').textContent, '30 min');
  assert.equal(querySelector('#outside').textContent, '50 min');
  dom.clear();
  await import('../app.mjs?test=restored-paint');
  assert.equal(querySelector('#completed').textContent, '30 min');
  assert.equal(querySelector('#tasks').children.length, 4);
});
