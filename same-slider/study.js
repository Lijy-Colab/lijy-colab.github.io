(() => {
  const root=document.getElementById('comparison');
  const tr=(en,cn)=>document.documentElement.lang==='zh-Hans'?cn:en;
  // ADE20K reports medians of six matched fits. SD reports ranges over four fits.
  // The SD control adds the second difference to an existing first-difference loss.
  const tests=[
    { title:['New pairs','新指令组合'], data:['−3.79%','−11.90%'],
      text:['For familiar edits in new combinations, matching both first and second differences improved the replay of individual frames and their changes.',
            '把熟悉的编辑指令组合起来时，同时监督一阶和二阶差分，能让单帧画面和帧间变化都更接近旧版。'] },
    { title:['New edit types','新指令类型'], data:['+1.5%','−4.4%'],
      text:['With an entire edit type held out, frame changes still came closer to the old sequence. Individual frames drifted further away, and error in frame changes against the procedural target rose by 0.12–0.32%.',
            '测试一种训练时从未出现的编辑类型时，帧间变化仍然更接近旧版，但单帧偏离得更远。与程序生成的目标转场相比，帧间误差也增加了 0.12%–0.32%。'] },
    { title:['SD · Public','SD 公开升级'], data:['+0.94–1.14%','−0.13–0.33%'],
      text:['For the public decoder update, adding second differences moved individual frames further from the old output across all four fits. The small gain in how frames change came at a cost.',
            '使用公开发布的新版解码器时，加入二阶差分让帧间误差略微降低，但四次训练的单帧误差都变大了。'] },
    { title:['SD · Local','SD 本地升级'], data:['+0.49–1.54%','−0.14–1.11%'],
      text:['We kept the architecture and latent paths fixed and updated the last decoder block and output layers locally. Adding second differences again improved the steps but increased frame error.',
            '保持架构和潜变量路径不变，改为在本地微调最后一个解码器块和输出层。加入二阶差分后，帧间误差再次下降，单帧误差上升。'] }
  ];
  let pick=0;
  const controls=document.createElement('div'),body=document.createElement('div');
  controls.className='study-tabs';
  controls.setAttribute('role','group');
  body.className='study-body';
  body.setAttribute('aria-live','polite');
  const buttons=tests.map((test,i)=>{
    const b=document.createElement('button');
    b.type='button';
    b.onclick=()=>{pick=i;render()};
    controls.append(b);return b;
  });
  root.append(controls,body);
  function render(){
    const item=tests[pick],sd=pick>=2;
    controls.setAttribute('aria-label',tr('Evaluation setting','实验设置'));
    buttons.forEach((b,i)=>{
      b.textContent=tr(...tests[i].title);
      b.setAttribute('aria-pressed',String(pick===i));
    });
    const labels=[tr('Frame error','画面误差'),tr('Frame-change error','帧间变化误差')];
    const desc=sd?
      tr('Stable Diffusion v1.5 · Add second differences to first-difference supervision. Ranges over two cohorts and two seeds at unit adapter scale.',
         'Stable Diffusion v1.5 · 在一阶差分监督上加入二阶差分。适配器缩放固定为 1，展示两组数据、两个种子的变化范围。'):
      tr('ADE20K · Add first and second differences to response supervision. Median relative change over six fits on 96 shared test images.',
         'ADE20K · 在响应监督上加入一阶和二阶差分。使用相同的 96 张测试图，取六次训练相对变化的中位数。');
    body.replaceChildren();
    const numbers=document.createElement('div');
    numbers.className='study-numbers';
    item.data.forEach((v,i)=>{
      const div=document.createElement('div');
      const name=document.createElement('span'),value=document.createElement('strong');
      name.textContent=labels[i];
      value.textContent=sd ? (v[0]==='+'?'↑ ':'↓ ')+v.slice(1) : v;
      value.style.color=v[0]==='+'?'var(--fire)':'#0b756b';
      div.append(name,value);
      numbers.append(div);
    });
    const note=document.createElement('p'),detail=document.createElement('p');
    note.textContent=tr(...item.text);
    detail.className='credit';
    detail.textContent=desc+' '+tr('Lower error means closer replay.','误差越低，越接近旧版。');
    body.append(numbers,note,detail);
  }
  document.addEventListener('slider-language',render);
  render();
})();
