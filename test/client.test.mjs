import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const CLIENT_SOURCE = readFileSync(new URL('../client.js', import.meta.url), 'utf8');

class FakeElement {
  constructor(tagName, namespace = null) {
    this.tagName = tagName.toUpperCase();
    this.namespaceURI = namespace;
    this.attributes = new Map();
    this.children = [];
    this.parentElement = null;
    this.listeners = new Map();
    this.textContent = '';
  }

  set id(value) { this.attributes.set('id', String(value)); }
  get id() { return this.attributes.get('id') || ''; }

  set className(value) { this.attributes.set('class', String(value)); }
  get className() { return this.attributes.get('class') || ''; }

  set type(value) { this.attributes.set('type', String(value)); }
  get type() { return this.attributes.get('type') || ''; }

  get firstChild() { return this.children[0] || null; }

  get nextElementSibling() {
    if (!this.parentElement) return null;
    const index = this.parentElement.children.indexOf(this);
    return this.parentElement.children[index + 1] || null;
  }

  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); }

  appendChild(child) {
    child.remove();
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child, reference) {
    child.remove();
    child.parentElement = this;
    const index = reference ? this.children.indexOf(reference) : -1;
    if (index === -1) this.children.push(child);
    else this.children.splice(index, 0, child);
    return child;
  }

  remove() {
    if (!this.parentElement) return;
    const index = this.parentElement.children.indexOf(this);
    if (index !== -1) this.parentElement.children.splice(index, 1);
    this.parentElement = null;
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  click() {
    const event = {
      type: 'click',
      defaultPrevented: false,
      propagationStopped: false,
      preventDefault() { this.defaultPrevented = true; },
      stopPropagation() { this.propagationStopped = true; },
    };
    for (const listener of [...(this.listeners.get('click') || [])]) listener(event);
    return event;
  }

  matches(selector) {
    if (/^[a-zA-Z][\w-]*$/.test(selector)) return this.tagName === selector.toUpperCase();
    const match = selector.match(/^([a-zA-Z][\w-]*)?\[([\w-]+)(\*?=)?(?:"([^"]*)")?\]$/);
    if (!match) throw new Error(`Unsupported selector: ${selector}`);
    const [, tag, attr, operator, value] = match;
    if (tag && this.tagName !== tag.toUpperCase()) return false;
    if (!this.attributes.has(attr)) return false;
    if (!operator) return true;
    const actual = this.attributes.get(attr) || '';
    if (operator === '*=') return actual.includes(value);
    return actual === value;
  }

  closest(selector) {
    let element = this;
    while (element) {
      if (element.matches(selector)) return element;
      element = element.parentElement;
    }
    return null;
  }

  querySelectorAll(selector) {
    const found = [];
    const walk = (element) => {
      for (const child of element.children) {
        if (child.matches(selector)) found.push(child);
        walk(child);
      }
    };
    walk(this);
    return found;
  }

  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

class FakeDocument {
  constructor(language) {
    this.documentElement = new FakeElement('html');
    this.documentElement.lang = language;
    this.head = new FakeElement('head');
    this.body = new FakeElement('body');
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
  }

  createElement(tagName) { return new FakeElement(tagName); }
  createElementNS(namespace, tagName) { return new FakeElement(tagName, namespace); }

  getElementById(id) {
    const walk = (element) => {
      for (const child of element.children) {
        if (child.getAttribute('id') === id) return child;
        const found = walk(child);
        if (found) return found;
      }
      return null;
    };
    return walk(this.documentElement);
  }

  querySelector(selector) { return this.documentElement.querySelector(selector); }
  querySelectorAll(selector) { return this.documentElement.querySelectorAll(selector); }
}

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

function depsEqual(previous, next) {
  return previous.length === next.length && previous.every((value, index) => Object.is(value, next[index]));
}

function materialize(document, node) {
  if (node === null || node === undefined || typeof node === 'boolean') return null;
  if (typeof node === 'string' || typeof node === 'number') {
    const text = document.createElement('#text');
    text.textContent = String(node);
    return text;
  }
  const element = document.createElementNS(
    node.props?.xmlns || 'http://www.w3.org/2000/svg',
    node.type,
  );
  for (const [name, value] of Object.entries(node.props || {})) {
    if (name === 'ref' || name === 'style' || name === 'children' || value === null || value === undefined) {
      continue;
    }
    element.setAttribute(name, String(value));
  }
  if (node.props?.ref) node.props.ref.current = element;
  for (const child of (node.children || []).flat()) {
    const rendered = materialize(document, child);
    if (rendered) element.appendChild(rendered);
  }
  return element;
}

function createEnvironment({ language = 'zh-CN', storage = {} } = {}) {
  const document = new FakeDocument(language);
  const localStorage = createStorage(storage);

  const nav = document.createElement('nav');
  nav.setAttribute('data-dsh-panel-nav', '');
  const panelButton = document.createElement('button');
  nav.appendChild(panelButton);
  nav.appendChild(document.createElement('button'));

  const region = document.createElement('div');
  const workspaceRoot = document.createElement('div');
  const header = document.createElement('div');
  header.className = 'test_sectionHeader';
  const label = document.createElement('span');
  label.className = 'test_sectionLabel';
  label.textContent = '工作区';
  const action = document.createElement('button');
  header.appendChild(label);
  header.appendChild(action);
  const listArea = document.createElement('div');
  listArea.className = 'test_listArea';
  workspaceRoot.appendChild(header);
  workspaceRoot.appendChild(listArea);
  region.appendChild(workspaceRoot);
  document.body.appendChild(nav);
  document.body.appendChild(region);

  const elements = { nav, panelButton, region, workspaceRoot, header, label, action, listArea };
  const env = {
    document,
    localStorage,
    elements,
    observerCallback: null,
    definition: null,
    window: {
      localStorage,
      __ModuleLoader__: { load(definition) { env.definition = definition; } },
    },
  };

  class MutationObserver {
    constructor(callback) { env.observerCallback = callback; }
    observe() {}
    disconnect() { env.observerCallback = null; }
  }

  // Minimal hook runtime: enough to mount the single HeaderGlyph component
  // and re-render it when its internal useState setter is called.
  let hookCursor = 0;
  let hooks = [];
  let effectSlots = [];
  let pendingEffects = [];
  let mountedComponent = null;
  let mountedContainer = null;
  let renderedNode = null;

  const rerender = () => {
    if (!mountedComponent || !mountedContainer) return;
    hookCursor = 0;
    pendingEffects = [];
    const tree = mountedComponent();
    const next = materialize(document, tree);
    if (renderedNode) renderedNode.remove();
    renderedNode = next;
    mountedContainer.appendChild(next);
    for (const effect of pendingEffects) {
      const previous = effectSlots[effect.index];
      if (previous && effect.deps && previous.deps && depsEqual(previous.deps, effect.deps)) continue;
      if (previous?.cleanup) previous.cleanup();
      const cleanup = effect.fn();
      effectSlots[effect.index] = { deps: effect.deps, cleanup };
    }
  };

  const react = {
    createElement(type, props, ...children) {
      return { type, props: props || {}, children };
    },
    useState(initial) {
      const index = hookCursor++;
      if (!(index in hooks)) {
        hooks[index] = typeof initial === 'function' ? initial() : initial;
      }
      const setState = (value) => {
        const next = typeof value === 'function' ? value(hooks[index]) : value;
        if (Object.is(next, hooks[index])) return;
        hooks[index] = next;
        rerender();
      };
      return [hooks[index], setState];
    },
    useRef(initial) {
      const index = hookCursor++;
      if (!(index in hooks)) hooks[index] = { current: initial };
      return hooks[index];
    },
    useEffect(fn, deps) {
      const index = hookCursor++;
      pendingEffects.push({ index, fn, deps });
    },
  };

  const context = vm.createContext({
    window: env.window,
    document,
    navigator: { language },
    MutationObserver,
    queueMicrotask,
    console,
  });

  env.loadPlugin = () => {
    vm.runInContext(CLIENT_SOURCE, context, { filename: 'client.js' });
    return env.definition.factory((id) => {
      if (id === 'react') return react;
      throw new Error(`Unexpected require: ${id}`);
    });
  };

  env.mount = (plugin) => {
    const registered = [];
    const disposers = [];
    const ctx = {
      slots: {
        inject(name, callback) { callback(); },
        register(meta, component) {
          registered.push({ meta, component });
          return () => {};
        },
      },
      effect(setup) {
        const cleanup = setup();
        if (typeof cleanup === 'function') disposers.push(cleanup);
      },
    };
    plugin.apply(ctx);

    hooks = [];
    effectSlots = [];
    mountedComponent = registered[0]?.component || null;
    mountedContainer = elements.panelButton;
    if (mountedComponent) rerender();

    return {
      registered,
      dispose() {
        for (const effect of effectSlots) {
          if (effect?.cleanup) effect.cleanup();
        }
        effectSlots = [];
        mountedComponent = null;
        if (renderedNode) { renderedNode.remove(); renderedNode = null; }
        for (const cleanup of disposers.splice(0)) cleanup();
      },
    };
  };

  env.triggerMutation = async () => {
    if (env.observerCallback) env.observerCallback();
    await Promise.resolve();
  };

  return env;
}

test('panels section collapses by default and toggles through its button', () => {
  const env = createEnvironment();
  const mounted = env.mount(env.loadPlugin());
  const { document, elements } = env;

  assert.ok(document.getElementById('dsh-collapsible-panels-style'));
  assert.equal(elements.panelButton.hasAttribute('data-dsh-panel-header'), true);
  assert.equal(elements.nav.hasAttribute('data-dsh-panel-nav'), true);
  assert.equal(document.documentElement.getAttribute('data-dsh-panels-collapsed'), '1');
  assert.equal(elements.panelButton.getAttribute('aria-expanded'), 'false');
  assert.equal(elements.panelButton.getAttribute('title'), '展开功能栏');

  elements.panelButton.click();
  assert.equal(document.documentElement.hasAttribute('data-dsh-panels-collapsed'), false);
  assert.equal(env.localStorage.getItem('dsh-collapsible-panels:collapsed'), '0');
  assert.equal(elements.panelButton.getAttribute('aria-expanded'), 'true');
  assert.equal(elements.panelButton.getAttribute('title'), '折叠功能栏');

  elements.panelButton.click();
  assert.equal(document.documentElement.getAttribute('data-dsh-panels-collapsed'), '1');
  assert.equal(env.localStorage.getItem('dsh-collapsible-panels:collapsed'), '1');
  assert.equal(elements.panelButton.getAttribute('title'), '展开功能栏');

  mounted.dispose();
});

test('workspace section gets a toggle and remembers its state', () => {
  const env = createEnvironment();
  const mounted = env.mount(env.loadPlugin());
  const { elements } = env;

  assert.equal(elements.workspaceRoot.getAttribute('data-dsh-workspace-section'), '');
  assert.equal(elements.workspaceRoot.getAttribute('data-dsh-ws-collapsed'), '0');
  const toggle = elements.header.querySelector('[data-dsh-ws-toggle]');
  assert.ok(toggle);
  assert.equal(elements.header.firstChild, toggle);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(toggle.getAttribute('title'), '折叠工作区');
  assert.equal(toggle.getAttribute('aria-label'), '折叠工作区');

  toggle.click();
  assert.equal(elements.workspaceRoot.getAttribute('data-dsh-ws-collapsed'), '1');
  assert.equal(env.localStorage.getItem('dsh-collapsible-panels:workspace-collapsed'), '1');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(toggle.getAttribute('title'), '展开工作区');

  elements.label.click();
  assert.equal(elements.workspaceRoot.getAttribute('data-dsh-ws-collapsed'), '0');
  assert.equal(env.localStorage.getItem('dsh-collapsible-panels:workspace-collapsed'), '0');

  mounted.dispose();
});

test('saved state is restored on mount', () => {
  const env = createEnvironment({
    storage: {
      'dsh-collapsible-panels:collapsed': '0',
      'dsh-collapsible-panels:workspace-collapsed': '1',
    },
  });
  const mounted = env.mount(env.loadPlugin());
  const { document, elements } = env;

  assert.equal(document.documentElement.hasAttribute('data-dsh-panels-collapsed'), false);
  assert.equal(elements.panelButton.getAttribute('aria-expanded'), 'true');
  assert.equal(elements.workspaceRoot.getAttribute('data-dsh-ws-collapsed'), '1');
  const toggle = elements.header.querySelector('[data-dsh-ws-toggle]');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(toggle.getAttribute('title'), '展开工作区');

  mounted.dispose();
});

test('rail mode removes workspace markers and restores them when the label returns', async () => {
  const env = createEnvironment();
  const mounted = env.mount(env.loadPlugin());
  const { elements } = env;

  elements.label.remove();
  await env.triggerMutation();
  assert.equal(elements.workspaceRoot.hasAttribute('data-dsh-workspace-section'), false);
  assert.equal(elements.workspaceRoot.hasAttribute('data-dsh-ws-collapsed'), false);
  assert.equal(elements.header.querySelector('[data-dsh-ws-toggle]'), null);

  elements.header.insertBefore(elements.label, elements.action);
  await env.triggerMutation();
  assert.equal(elements.workspaceRoot.getAttribute('data-dsh-workspace-section'), '');
  assert.ok(elements.header.querySelector('[data-dsh-ws-toggle]'));

  mounted.dispose();
});

test('uses English labels for English locales', () => {
  const env = createEnvironment({ language: 'en-US' });
  const mounted = env.mount(env.loadPlugin());
  const { elements } = env;

  assert.equal(mounted.registered[0].meta.label(), 'Panels');
  assert.equal(elements.panelButton.getAttribute('title'), 'Expand panels');
  assert.equal(
    elements.header.querySelector('[data-dsh-ws-toggle]').getAttribute('title'),
    'Collapse workspaces',
  );

  mounted.dispose();
});

test('dispose removes styles, markers, listeners, and toggles', () => {
  const env = createEnvironment();
  const mounted = env.mount(env.loadPlugin());
  const { document, elements } = env;

  mounted.dispose();

  assert.equal(document.getElementById('dsh-collapsible-panels-style'), null);
  assert.equal(document.documentElement.hasAttribute('data-dsh-panels-collapsed'), false);
  assert.equal(elements.workspaceRoot.hasAttribute('data-dsh-workspace-section'), false);
  assert.equal(elements.workspaceRoot.hasAttribute('data-dsh-ws-collapsed'), false);
  assert.equal(elements.header.querySelector('[data-dsh-ws-toggle]'), null);
  assert.equal(elements.label.hasAttribute('data-dsh-ws-label'), false);
  assert.equal(elements.panelButton.hasAttribute('data-dsh-panel-header'), false);

  elements.label.click();
  assert.equal(elements.workspaceRoot.hasAttribute('data-dsh-ws-collapsed'), false);
});
