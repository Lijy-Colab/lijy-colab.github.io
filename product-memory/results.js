(() => {
  'use strict';
  document.querySelectorAll('.benchmark').forEach(root => {
    const group = root.querySelector('.bm-top .tabs');
    const buttons = [...root.querySelectorAll('[data-bm-switch]')];
    const panels = [...root.querySelectorAll('[data-bm-view]')];
    const live = root.querySelector('[data-bm-live]');
    let current = 'all';
    function show(next, announce) {
      current = next;
      const lang = window.PM_T || ((zh, en) => document.documentElement.lang.startsWith('en') ? en : zh);
      group.setAttribute('aria-label', lang('误差分组方式','Group errors by'));
      buttons.forEach(b => b.setAttribute('aria-pressed',String(b.dataset.bmSwitch === next)));
      panels.forEach(panel => { panel.hidden = panel.dataset.bmView !== next; });
      if (announce) live.textContent = root.querySelector('#bm-' + next + ' .bm-take').innerText;
    }
    buttons.forEach(button => button.addEventListener('click', () => show(button.dataset.bmSwitch,true)));
    window.addEventListener('pm-language', () => { live.textContent = ''; show(current,false); });
    show(current,false);
    group.hidden = false;
  });
})();
