(() => {
  const root = document.querySelector('.sk-layout');
  const tablist = root?.querySelector('.sk-tabs');
  if (!tablist) return;
  const tabs = Array.from(tablist.querySelectorAll('[data-school-role]'));
  const panels = tabs.map(tab => document.getElementById('panel-' + tab.dataset.schoolRole));
  if (!tabs.length || panels.some(panel => !panel)) return;

  function select(index, focus = false) {
    root.dataset.selectedRole = tabs[index].dataset.schoolRole;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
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
  select(0);
  tablist.hidden = false;
})();
