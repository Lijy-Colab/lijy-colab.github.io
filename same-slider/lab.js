(() => {
  'use strict';
  function setup() {
    const root = document.getElementById('delta-lab');
    if (!root || window.deltaLab) return;
    const $ = selector => root.querySelector(selector);
    const $$ = selector => [...root.querySelectorAll(selector)];
    const side = name => `
      <figure class="dl-scene dl-${name}">
        <img src="../assets/landscape-a.svg" alt="" draggable="false">
        <img src="../assets/landscape-b.svg" class="dl-sunset" alt="" draggable="false">
        <figcaption><span data-copy="${name}"></span><b></b></figcaption>
      </figure>`;
    const stops = [0.425, 0.5, 0.675];
    const interior = [0.3, 0.55, 0.8];
    root.innerHTML = `
      <div class="dl-scenes">${side('old')}${side('next')}</div>
      <div class="dl-strip">
        <button type="button" class="dl-play">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M6 3 17 10 6 17Z"/>
            <path d="M4.5 3.5h4v13h-4zm7 0h4v13h-4z"/>
          </svg>
        </button>
        <label for="dl-strength"><span data-copy="strength"></span> <b aria-hidden="true"></b></label>
        <input type="range" id="dl-strength" min="0" max="1" step="0.001" value="0.5">
        <div class="dl-jump" role="group">
          ${stops.map(x => `<button type="button">${x.toFixed(3)}</button>`).join('')}
        </div>
      </div>
      <div class="dl-experiment">
        <div class="dl-controls">
          <div class="dl-heading" data-copy="choose"></div>
          <div class="dl-points" role="group">
            ${interior.map(x => `<button type="button" aria-pressed="false"><span aria-hidden="true"></span>${x.toFixed(2)}</button>`).join('')}
          </div>
        </div>
        <svg class="dl-curve" viewBox="0 0 260 104" role="img">
          <path class="dl-grid" d="M8 6V98H252 M8 52H252 M130 6V98"/>
          <path class="dl-area"/>
          <path class="dl-original" d="M8 98L252 6"/>
          <path class="dl-fitted"/>
          ${interior.map(x=>`<circle class="dl-anchor" cx="${8+244*x}" cy="${98-92*x}" r="3.5"/>`).join('')}
          <path class="dl-marker"/>
          <circle class="dl-ref" r="4.5"/>
          <circle class="dl-alt" r="3.5"/>
        </svg>
        <div class="dl-read">
          <div data-copy="gap"></div>
          <div class="dl-digits"><span class="dl-base"></span><b></b></div>
        </div>
      </div>
      <p class="dl-note" data-copy="note"></p>`;

    const copy = {
      old: ['Old response', '旧版响应'],
      next: ['New response', '新版响应'],
      strength: ['Strength', '强度'],
      choose: ['Add a point to match the old curve', '选择要对齐旧曲线的强度点'],
      gap: ['Response gap', '响应差'],
      note: ['Illustration only. The initial curves are t and t². We linearly interpolate corrections between anchors here. The study trains a decoder.',
        '交互示意。旧版与新版的初始响应分别为 t 和 t²。这里在选点与端点间对修正量做线性插值，实际实验则训练解码器。'],
      play: ['Play transition', '播放转场'],
      pause: ['Pause transition', '暂停转场'],
      jump: ['Jump to strength', '跳至强度'],
      plot: ['Old and new responses over slider strength', '旧版与新版响应随强度变化的曲线']
    };
    const tr = key => copy[key][document.documentElement.lang.startsWith('zh') ? 1 : 0];
    const slider = $('#dl-strength');
    const play = $('.dl-play');
    const jumps = $$('.dl-jump button');
    const toggles = $$('.dl-points button');
    const dots = $$('.dl-anchor');
    const output = ['.dl-old b', '.dl-next b', '.dl-strip b', '.dl-read b'].map($);
    const images = $$('.dl-sunset');
    const base = $('.dl-base');
    const guide = $('.dl-marker'), ref = $('.dl-ref'), alt = $('.dl-alt');
    const selected = new Set();
    let anchors = [0,1];
    let frame = 0;

    // On each interval interpolate the correction t - t², not the response itself.
    // The remaining error is exactly (t-a)(b-t) for neighboring anchors a and b.
    function gap(t) {
      let i = 1;
      while (t > anchors[i]) i++;
      return (t - anchors[i-1]) * (anchors[i] - t);
    }

    function render() {
      const t = slider.valueAsNumber;
      const error = gap(t);
      const values = [t, t - error, t, error];
      output.forEach((el, i) => { el.textContent = values[i].toFixed(3); });
      images.forEach((el, i) => { el.style.opacity = values[i]; });
      base.textContent = selected.size ? (t * (1-t)).toFixed(3) + ' → ' : '';
      const x = 8 + 244*t, y = 98 - 92*t;
      guide.setAttribute('d', 'M' + x + ' 6V98');
      ref.setAttribute('cx', x);
      ref.setAttribute('cy', y);
      alt.setAttribute('cx', x);
      alt.setAttribute('cy', y + 92*error);
      jumps.forEach((b, i) => b.setAttribute('aria-pressed', String(t === stops[i])));
    }

    function drawCurve() {
      anchors = [0, ...interior.filter(x => selected.has(x)), 1];
      const path = Array.from({length:101}, (_,i) => {
        const t = i / 100;
        return (i ? 'L' : 'M') + (8 + 244*t) + ' ' + (98 - 92*(t-gap(t)));
      }).join(' ');
      $('.dl-area').setAttribute('d', path+'Z');
      $('.dl-fitted').setAttribute('d', path);
      toggles.forEach((el,i) => {
        const on = selected.has(interior[i]);
        el.setAttribute('aria-pressed', String(on));
        dots[i].style.display = on ? '' : 'none';
      });
      render();
    }

    function playLabel() {
      const label = tr(frame ? 'pause' : 'play');
      play.classList.toggle('dl-running', !!frame);
      play.setAttribute('aria-label', label);
      play.title = label;
    }
    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
      playLabel();
    }
    function open(t) {
      pause();
      if (Number.isFinite(t)) slider.valueAsNumber = Math.min(1, Math.max(0, t));
      render();
    }

    play.addEventListener('click', () => {
      if (frame) return pause();
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const duration = reduced ? 10000 : 6200;
      const start = slider.valueAsNumber === 1 ? 0 : slider.valueAsNumber;
      const origin = performance.now() - duration * start;
      function step(time) {
        if (root.hidden || document.hidden) return pause();
        const position = Math.max(0, (time-origin) / duration);
        const phase = position % 2;
        slider.valueAsNumber = phase <= 1 ? phase : 2-phase;
        render();
        if (reduced && position >= 1) return open(1);
        frame = requestAnimationFrame(step);
      }
      frame = requestAnimationFrame(step);
      playLabel();
    });
    slider.addEventListener('pointerdown', pause);
    slider.addEventListener('input', () => open(slider.valueAsNumber));
    jumps.forEach((button,i) => button.addEventListener('click', () => open(stops[i])));
    toggles.forEach((button,i) => button.addEventListener('click', () => {
      const x = interior[i];
      if (selected.has(x)) selected.delete(x);
      else selected.add(x);
      drawCurve();
    }));
    const chart = $('.dl-curve');
    function scrub(event) {
      const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(chart.getScreenCTM().inverse());
      open((pt.x-8)/244);
    }
    chart.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      chart.setPointerCapture(event.pointerId);
      scrub(event);
    });
    chart.addEventListener('pointermove', event => {
      if (chart.hasPointerCapture(event.pointerId)) scrub(event);
    });
    function translate() {
      $$('[data-copy]').forEach(el => { el.textContent = tr(el.dataset.copy); });
      $('.dl-jump').setAttribute('aria-label', tr('jump'));
      $('.dl-points').setAttribute('aria-label', tr('choose'));
      chart.setAttribute('aria-label', tr('plot'));
      playLabel();
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    document.addEventListener('slider-language', translate);
    translate();
    drawCurve();
    window.deltaLab = { open, pause };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
