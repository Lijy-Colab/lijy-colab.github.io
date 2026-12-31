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
      group.setAttribute('aria-label', lang('选择测试工况','Test conditions'));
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

(() => {
  const $ = id => document.getElementById(id);
  const region = $('pulse-region'), prev = $('pulse-prev'), next = $('pulse-next');
  const data = window.PM_SIGNALS.pulse;
  const fmt = v => (v < 0 ? '−' : '') + Math.abs(v).toFixed(6);
  function draw() {
    const n = region.valueAsNumber;
    const [scan, key, a, b, u, v] = data[n-1];
    const name = scan + '  ·  ' + n + ' / ' + data.length;
    $('pulse-label').textContent = name;
    $('pulse-label').title = key;
    region.setAttribute('aria-valuetext', name);
    prev.disabled = n === 1;
    next.disabled = n === data.length;
    $('pulse-readout').innerHTML = [['H₀',u,a],['H₁',v,b],['H₀ − H₁',u-v,a-b]].map(([label,pred,ref]) =>
      '<tr><th scope="row">' + label + '</th><td>' + fmt(pred) + '</td><td>' + fmt(ref) + '</td></tr>').join('');
  }
  region.addEventListener('input',draw);
  prev.addEventListener('click',() => { region.stepDown(); draw() });
  next.addEventListener('click',() => { region.stepUp(); draw() });
  draw();
})();
