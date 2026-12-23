/**
 * dsh-collapsible-panels
 *
 * 1. Adds a "功能栏 / Panels" header row at the top of the sidebar's global
 *    panel list. Clicking the header folds or unfolds every other panel row.
 * 2. Adds a fold toggle to the "工作区 / Workspaces" section header so the
 *    whole workspace/session list below it can be folded away.
 *
 * Both open/closed states are remembered in localStorage. All work is done in
 * the browser client; no host-side state or network access is involved.
 */
window.__ModuleLoader__.load({
  id: 'dsh-collapsible-panels',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const STYLE_ID = 'dsh-collapsible-panels-style';
    const STORAGE_KEY = 'dsh-collapsible-panels:collapsed';
    const HEADER_ATTR = 'data-dsh-panel-header';
    const NAV_ATTR = 'data-dsh-panel-nav';
    const COLLAPSED_ATTR = 'data-dsh-panels-collapsed';

    const WS_STORAGE_KEY = 'dsh-collapsible-panels:workspace-collapsed';
    const WS_SECTION_ATTR = 'data-dsh-workspace-section';
    const WS_COLLAPSED_ATTR = 'data-dsh-ws-collapsed';
    const WS_TOGGLE_ATTR = 'data-dsh-ws-toggle';
    const WS_LABEL_ATTR = 'data-dsh-ws-label';

    const CSS = `
html[${COLLAPSED_ATTR}="1"] nav[${NAV_ATTR}] button:not([${HEADER_ATTR}]) {
  display: none !important;
}
button[${HEADER_ATTR}] {
  cursor: pointer;
}
button[${HEADER_ATTR}] svg {
  transition: transform 180ms ease;
}
[${WS_SECTION_ATTR}] [class*="_sectionHeader"] {
  padding-left: 10px !important;
  gap: 8px !important;
  color: var(--dsw-alias-label-primary) !important;
}
[${WS_SECTION_ATTR}] [class*="_sectionLabel"] {
  line-height: 22px;
  color: inherit;
}
button[${WS_TOGGLE_ATTR}] {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  flex: none;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
button[${WS_TOGGLE_ATTR}]:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.14));
}
button[${WS_TOGGLE_ATTR}] svg {
  display: block;
  transition: transform 180ms ease;
}
[${WS_LABEL_ATTR}] {
  cursor: pointer;
}
[${WS_SECTION_ATTR}][${WS_COLLAPSED_ATTR}="1"] button[${WS_TOGGLE_ATTR}] svg {
  transform: rotate(-90deg);
}
[${WS_SECTION_ATTR}][${WS_COLLAPSED_ATTR}="1"] [class*="_listArea"] {
  display: none !important;
}
[${WS_SECTION_ATTR}][${WS_COLLAPSED_ATTR}="1"] [class*="_sectionHeader"] {
  justify-content: flex-start !important;
}
[${WS_SECTION_ATTR}][${WS_COLLAPSED_ATTR}="1"] [class*="_sectionHeader"] > :not(button[${WS_TOGGLE_ATTR}]):not([class*="_sectionLabel"]) {
  display: none !important;
}
[${WS_SECTION_ATTR}][${WS_COLLAPSED_ATTR}="1"] [class*="_sectionLabel"] {
  opacity: 1 !important;
  visibility: visible !important;
  max-width: none !important;
  margin-right: auto !important;
  transform: none !important;
  transition: none !important;
}
`;

    function isZh() {
      const lang = String(document.documentElement.lang || navigator.language || '').toLowerCase();
      return lang.startsWith('zh');
    }

    function label() {
      return isZh() ? '功能栏' : 'Panels';
    }

    function hint(collapsed) {
      if (isZh()) return collapsed ? '展开功能栏' : '折叠功能栏';
      return collapsed ? 'Expand panels' : 'Collapse panels';
    }

    function readCollapsed() {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === null) return true;
        return stored === '1';
      } catch {
        return true;
      }
    }

    function workspaceHint(collapsed) {
      if (isZh()) return collapsed ? '展开工作区' : '折叠工作区';
      return collapsed ? 'Expand workspaces' : 'Collapse workspaces';
    }

    function readWorkspaceCollapsed() {
      try {
        return window.localStorage.getItem(WS_STORAGE_KEY) === '1';
      } catch {
        return false;
      }
    }

    let collapsed = readCollapsed();
    let workspaceCollapsed = readWorkspaceCollapsed();
    let workspaceSyncEnabled = false;
    let workspaceSyncQueued = false;
    const listeners = new Set();
    const wsLabelEls = new Set();

    function applyDocumentState() {
      const root = document.documentElement;
      if (collapsed) root.setAttribute(COLLAPSED_ATTR, '1');
      else root.removeAttribute(COLLAPSED_ATTR);

      const button = document.querySelector(`button[${HEADER_ATTR}]`);
      if (button) {
        button.setAttribute('aria-expanded', String(!collapsed));
        button.setAttribute('title', hint(collapsed));
      }
      syncWorkspace();
    }

    function setCollapsed(next) {
      collapsed = Boolean(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
      } catch {
        // Private mode or a disabled storage quota: keep the in-memory state.
      }
      applyDocumentState();
      for (const notify of listeners) notify();
    }

    function subscribe(notify) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    }

    function workspaceParts() {
      const nav = document.querySelector(`nav[${NAV_ATTR}]`);
      const region = nav && nav.nextElementSibling;
      if (!region) return null;
      const header = region.querySelector('[class*="_sectionHeader"]');
      if (!header || !header.parentElement) return null;
      return { root: header.parentElement, header };
    }

    function createWorkspaceToggle() {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute(WS_TOGGLE_ATTR, '');
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const attrs = {
        width: '18',
        height: '18',
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true',
      };
      for (const key of Object.keys(attrs)) svg.setAttribute(key, attrs[key]);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M6 9l6 6 6-6');
      svg.appendChild(path);
      button.appendChild(svg);
      button.addEventListener('click', onWorkspaceToggleClick);
      return button;
    }

    function syncWorkspace() {
      const parts = workspaceParts();
      if (!parts) return;
      const { root, header } = parts;
      const labelEl = header.querySelector('[class*="_sectionLabel"]');

      // Rail mode (sidebar itself collapsed) has no section label; leave the
      // rail untouched and undo any markers a previous wide render left here.
      if (!labelEl) {
        if (root.hasAttribute(WS_SECTION_ATTR)) {
          root.removeAttribute(WS_SECTION_ATTR);
          root.removeAttribute(WS_COLLAPSED_ATTR);
          for (const el of root.querySelectorAll(`[${WS_TOGGLE_ATTR}]`)) el.remove();
        }
        return;
      }

      if (!root.hasAttribute(WS_SECTION_ATTR)) root.setAttribute(WS_SECTION_ATTR, '');
      const want = workspaceCollapsed ? '1' : '0';
      if (root.getAttribute(WS_COLLAPSED_ATTR) !== want) {
        root.setAttribute(WS_COLLAPSED_ATTR, want);
      }

      if (!labelEl.hasAttribute(WS_LABEL_ATTR)) {
        labelEl.setAttribute(WS_LABEL_ATTR, '');
        labelEl.addEventListener('click', onWorkspaceToggleClick);
        wsLabelEls.add(labelEl);
      }

      let toggle = header.querySelector(`[${WS_TOGGLE_ATTR}]`);
      if (!toggle) {
        toggle = createWorkspaceToggle();
        header.insertBefore(toggle, header.firstChild);
      }
      const expanded = String(!workspaceCollapsed);
      if (toggle.getAttribute('aria-expanded') !== expanded) {
        toggle.setAttribute('aria-expanded', expanded);
      }
      const tip = workspaceHint(workspaceCollapsed);
      if (toggle.getAttribute('title') !== tip) toggle.setAttribute('title', tip);
      if (toggle.getAttribute('aria-label') !== tip) toggle.setAttribute('aria-label', tip);
    }

    function onWorkspaceToggleClick(event) {
      event.preventDefault();
      event.stopPropagation();
      setWorkspaceCollapsed(!workspaceCollapsed);
    }

    function setWorkspaceCollapsed(next) {
      workspaceCollapsed = Boolean(next);
      try {
        window.localStorage.setItem(WS_STORAGE_KEY, workspaceCollapsed ? '1' : '0');
      } catch {
        // Private mode or a disabled storage quota: keep the in-memory state.
      }
      syncWorkspace();
    }

    function scheduleWorkspaceSync() {
      if (!workspaceSyncEnabled || workspaceSyncQueued) return;
      workspaceSyncQueued = true;
      const run = () => {
        workspaceSyncQueued = false;
        if (workspaceSyncEnabled) syncWorkspace();
      };
      if (typeof queueMicrotask === 'function') queueMicrotask(run);
      else Promise.resolve().then(run);
    }

    function ensureStyle() {
      let style = document.getElementById(STYLE_ID);
      if (!style) {
        style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = CSS;
        document.head.appendChild(style);
      }
      return style;
    }

    function HeaderGlyph() {
      const [, rerender] = React.useState(0);
      const ref = React.useRef(null);

      React.useEffect(() => subscribe(() => rerender((n) => n + 1)), []);

      React.useEffect(() => {
        const glyph = ref.current;
        const button = glyph && glyph.closest('button');
        if (!button) return undefined;

        button.setAttribute(HEADER_ATTR, '');
        const nav = button.closest('nav');
        if (nav) nav.setAttribute(NAV_ATTR, '');

        applyDocumentState();

        const onClick = (event) => {
          event.preventDefault();
          event.stopPropagation();
          setCollapsed(!collapsed);
        };
        button.addEventListener('click', onClick);
        return () => button.removeEventListener('click', onClick);
      }, [collapsed]);

      return h(
        'svg',
        {
          ref,
          width: 18,
          height: 18,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
          style: {
            display: 'block',
            transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
          },
        },
        h('path', { d: 'M6 9l6 6 6-6' }),
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist',
              id: 'dsh-collapsible-panels',
              order: -1000,
              label,
            },
            HeaderGlyph,
          ),
        );

        let observer = null;
        const dispose = () => {
          workspaceSyncEnabled = false;
          workspaceSyncQueued = false;
          if (observer) {
            observer.disconnect();
            observer = null;
          }
          listeners.clear();
          const root = document.documentElement;
          root.removeAttribute(COLLAPSED_ATTR);
          const style = document.getElementById(STYLE_ID);
          if (style) style.remove();
          for (const el of document.querySelectorAll(`[${NAV_ATTR}]`)) el.removeAttribute(NAV_ATTR);
          for (const el of document.querySelectorAll(`[${HEADER_ATTR}]`)) el.removeAttribute(HEADER_ATTR);
          for (const el of document.querySelectorAll(`[${WS_SECTION_ATTR}]`)) {
            el.removeAttribute(WS_SECTION_ATTR);
            el.removeAttribute(WS_COLLAPSED_ATTR);
          }
          for (const el of wsLabelEls) {
            el.removeEventListener('click', onWorkspaceToggleClick);
            el.removeAttribute(WS_LABEL_ATTR);
          }
          wsLabelEls.clear();
          for (const el of document.querySelectorAll(`[${WS_TOGGLE_ATTR}]`)) el.remove();
        };

        ctx.effect(() => {
          ensureStyle();
          workspaceSyncEnabled = true;
          if (typeof MutationObserver !== 'undefined') {
            observer = new MutationObserver(scheduleWorkspaceSync);
            observer.observe(document.body || document.documentElement, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ['class', NAV_ATTR],
            });
          }
          applyDocumentState();
          syncWorkspace();
          return dispose;
        }, 'dsh-collapsible-panels: styles');
      },
    };
  },
});
