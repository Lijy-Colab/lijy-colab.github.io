(() => {
  'use strict';
  const root = document.getElementById('map-study');
  if (!root) return;

  // ADE20K, t = 0.50. Relative reduction (%) in mean delivered drift
  // versus tuned endpoint distillation. Columns follow the scene table.
  const measurements = {
    warp: { 11: [2.80, 15.09, 15.36, 20.04], 29: [2.48, 14.79, 15.12, 20.08] },
    sky:  { 11: [0.81, -0.14, 0.80, 2.18],  29: [0.80, -0.11, 1.14, 2.60] }
  };
  const methods = ['multi', 'global', 'source', 'search'];
  let command = 'warp';
  let seed = 11;
  const copy = {
    eyebrow: ['ADE20K · Controlled experiment', 'ADE20K · 受控实验'],
    title: ['Can we just recalibrate the slider?', '校准滑块就够了吗？'],
    intro: ['We replayed two edits on the same 96 images at half strength. Each bar shows the change in drift from the old output, relative to tuned endpoint distillation.',
      '在同一批 96 张测试图上，我们以半强度回放两种编辑。以调优后的端点蒸馏为基准，比较各方法能减少多少回放漂移。'],
    choose: ['Edit command', '编辑指令'],
    warp: ['Local warp', '局部形变'],
    sky: ['Sky cooling', '天空降温'],
    seed: ['Seed', '种子'],
    metric: ['Drift reduction at strength 0.50', '强度 0.50 时的漂移降幅'],
    multi: ['Multi-strength', '多强度训练'],
    global: ['Shared remap', '共享映射'],
    source: ['Source-based remap', '按原图校准'],
    search: ['Per-image search', '逐图搜索'],
    adapted: ['Updates the decoder', '更新解码器'],
    fixed: ['Frozen decoder', '冻结解码器'],
    diagnostic: ['Needs the old output', '需访问旧版输出'],
    meaning: ['Positive values mean closer replay. The axis adjusts to each edit.', '正值表示更接近旧版。横轴刻度随编辑任务调整。'],
    shared: ['Drift reduction with a shared remap', '所有图共用一条映射时的漂移降幅'],
    warpText: ['For local shifts of up to six pixels, tailoring the correction to each image adds little. Both maps bring the image closer to the old output but slightly farther from the intended warp.',
      '局部位移最多为 6 像素。逐图校准的额外收益很小。两种映射都让画面更接近旧版，却也让它稍微偏离了预设的形变目标。'],
    skyText: ['For cooler skies, a shared correction slightly increases drift. Even with the old image as a guide, searching for a better slider setting recovers little.',
      '给天空调冷色时，共用一条映射反而让漂移略有增加。即使用旧版画面逐图搜索，也很难靠移动滑块找回原来的颜色。'],
    context: ['We fitted both maps on 40 calibration images. Neither adds a decoder pass at inference. The striped bar shows a diagnostic search over the frozen decoder using the old test output.',
      '两种映射均用 40 张校准图拟合，部署时无需额外解码。斜纹条是诊断对照，冻结解码器后借助测试图的旧版输出逐图搜索强度。']
  };
  const tr = key => copy[key][document.documentElement.lang.startsWith('zh') ? 1 : 0];
  const pct = value => (value < 0 ? '−' : '+') + Math.abs(value).toFixed(2) + '%';
  const $ = s => root.querySelector(s);
  const $$ = s => [...root.querySelectorAll(s)];
  root.innerHTML = `
    <p class="eyebrow" data-map="eyebrow"></p>
    <h2 data-map="title" id="remap-heading"></h2>
    <p class="lead" data-map="intro"></p>
    <div class="rm-options">
      <div class="switch rm-command" role="group">
        <button type="button" data-command="warp">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 3H21V21H3Z M9 3Q15 11 9 21 M15 3Q21 11 15 21 M3 9Q11 3 21 9 M3 15Q11 9 21 15"/>
          </svg>
          <span data-map="warp"></span>
        </button>
        <button type="button" data-command="sky">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 16a4.5 4.5 0 0 1-.3-9 6 6 0 0 1 11.5 1.8A3.6 3.6 0 0 1 18 16Z M9 20H16"/>
          </svg>
          <span data-map="sky"></span>
        </button>
      </div>
      <div class="rm-seed">
        <span data-map="seed" id="rm-seed-caption"></span>
        <div class="switch" role="group" aria-labelledby="rm-seed-caption">
          <button type="button" data-seed="11">11</button>
          <button type="button" data-seed="29">29</button>
        </div>
      </div>
    </div>
    <div class="rm-comparison">
      <div class="rm-insight" aria-live="polite" aria-atomic="true">
        <div class="rm-total"></div>
        <div class="rm-label" data-map="shared"></div>
        <p></p>
      </div>
      <figure class="rm-plot" aria-labelledby="rm-metric">
        <figcaption data-map="metric" id="rm-metric"></figcaption>
        <div class="rm-scale" aria-hidden="true"></div>
        ${methods.map((key,i) => `
          <div class="rm-row rm-${key}">
            <div class="rm-name">
              <span data-map="${key}"></span>
              <small data-map="${['adapted','fixed','fixed','diagnostic'][i]}"></small>
            </div>
            <div class="rm-track" aria-hidden="true"><i></i></div>
            <b></b>
          </div>`).join('')}
        <p class="rm-legend" data-map="meaning"></p>
      </figure>
    </div>
    <p class="credit rm-context" data-map="context"></p>`;

  function update() {
    const warp = command === 'warp';
    const values = measurements[command][seed];
    $$('[data-command]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.command === command)));
    $$('[data-seed]').forEach(btn => btn.setAttribute('aria-pressed', String(+btn.dataset.seed === seed)));
    // Negative values extend to the left of zero. Show the full scale
    // for each command, and keep it identical across its two seed runs.
    const ticks = warp ? [-5, 0, 5, 10, 15, 20, 25] : [-0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3];
    const span = ticks[ticks.length-1] - ticks[0];
    root.style.setProperty('--rm-step', (100 / (ticks.length - 1))+'%');
    $('.rm-scale').replaceChildren(...ticks.map(value => {
      const tick = document.createElement('span');
      tick.textContent = String(value).replace('-', '−');
      tick.style.left = (100*(value-ticks[0])/span)+'%';
      return tick;
    }));
    $$('.rm-row').forEach((row,i) => {
      row.classList.toggle('rm-negative', values[i]<0);
      row.querySelector('i').style.width = (100*Math.abs(values[i])/span)+'%';
      row.querySelector('b').textContent = pct(values[i]);
    });
    $('.rm-total').textContent = pct(values[1]);
    $('.rm-total').classList.toggle('rm-negative', !warp);
    $('.rm-insight p').textContent = tr(warp ? 'warpText' : 'skyText');
  }
  function translate() {
    $$('[data-map]').forEach(el => {el.textContent=tr(el.dataset.map);});
    $('.rm-command').setAttribute('aria-label', tr('choose'));
    update();
  }
  $$('[data-command]').forEach(btn => btn.addEventListener('click', () => {command = btn.dataset.command; update();}));
  $$('[data-seed]').forEach(btn => btn.addEventListener('click', () => {seed = +btn.dataset.seed; update();}));
  document.addEventListener('slider-language', translate);
  translate();
})();
