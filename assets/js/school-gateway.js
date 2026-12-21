(() => {
  const root = document.querySelector('.sk-layout');
  const tablist = root?.querySelector('.sk-tabs');
  if (!tablist) return;
  const tabs = Array.from(tablist.querySelectorAll('[data-school-role]'));
  const panels = tabs.map(tab => document.getElementById('panel-' + tab.dataset.schoolRole));
  if (!tabs.length || panels.some(panel => !panel)) return;

  // Only this named entry carries the known protected Assessment destination.
  // It is not supplied by the visitor and adds no authentication entitlement.
  if (new URLSearchParams(location.search).get('from') === 'assessment') {
    document.querySelectorAll('a[href="../auth/login.html?mode=school"]').forEach(link => {
      const target = new URL(link.href);
      target.searchParams.set('next', new URL('../assessment/', location.href).href);
      link.href = target.href;
    });
  }

  function select(index, focus = false) {
    root.dataset.selectedRole = tabs[index].dataset.schoolRole;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    if (!panels[index].querySelector("[data-application] iframe")) panels[index].querySelector("[data-school-apply]")?.click();
    if (focus) tabs[index].focus();
  }

  tablist.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', event => {
      const next = {
        ArrowRight: (index + 1) % tabs.length,
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next, true);
    });
  });
  root.querySelectorAll('.sk-diagram-role').forEach(node => {
    const index = tabs.findIndex(tab => tab.dataset.schoolRole === node.dataset.diagramRole);
    if (index >= 0) node.addEventListener('click', () => select(index, true));
  });
  const registrationPaths = new Set(['register-school.html','register-counselor.html','register-student.html']);
  document.querySelectorAll('[data-school-apply]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const url = new URL(link.href);
      const panel = link.closest('.sk-panel');
      const slot = panel?.querySelector('[data-application]');
      if (!slot || url.origin !== location.origin || !registrationPaths.has(url.pathname.split('/').pop())) return;
      event.preventDefault();
      panel.querySelectorAll('[data-school-apply]').forEach(a => a.removeAttribute('aria-current'));
      link.setAttribute('aria-current','true');
      if (slot.dataset.route === url.pathname) { if (event.isTrusted) slot.querySelector('iframe')?.focus(); return; }
      const frame = document.createElement('iframe');
      frame.title = link.textContent.trim() + ' application';
      frame.src = url.href;
      const standalone = document.createElement('a');
      standalone.href = url.href;
      standalone.textContent = 'Open the full application page';
      slot.replaceChildren(frame, standalone);
      slot.dataset.route = url.pathname;
      slot.hidden = false;
      frame.addEventListener('load', () => {
        try {
          const loaded = new URL(frame.contentWindow.location.href);
          if (loaded.origin !== location.origin) return;
          if (/(?:school|student|counselor)\/dashboard\.html$/.test(loaded.pathname)) {
            location.assign(loaded.href);
            return;
          }
          if (loaded.pathname !== url.pathname) return;
          const doc = frame.contentDocument;
          if (!doc || doc.getElementById('scholyn-embedded-style')) return;
          const css = doc.createElement('style');
          css.id = 'scholyn-embedded-style';
          css.textContent = '.auth-page{min-height:0!important;padding:0!important;background:#fff!important}.auth-container{display:block!important;width:100%!important;max-width:none!important;box-shadow:none!important;border:0!important;border-radius:0!important}.auth-left{width:100%!important;padding:16px!important}.auth-left .back-link,.auth-left .brand,.auth-right,.auth-footer{display:none!important}.auth-left input,.auth-left select{min-width:0}';
          doc.head.append(css);
        } catch { /* The full application link is always available. */ }
      });
      if (event.isTrusted) frame.focus();
    });
  });
  select(0);
  tablist.hidden = false;
})();
