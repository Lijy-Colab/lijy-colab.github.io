(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const strings = $$('[data-zh]').map(el => [el, el.textContent]);
  const alternatives = $$('[data-alt]').map(el => [el, el.alt || el.getAttribute('aria-label')]);
  let zh = root.lang === 'zh-Hans';
  const tr = (en, cn) => zh ? cn : en;
  const wipe = $('#wipe'), strength = $('#strength');
  function split() {
    $('.art').style.setProperty('--split',wipe.value+'%');
    wipe.setAttribute('aria-valuetext',tr(wipe.value+'% cool light', '冷调占 '+wipe.value+'%'));
  }
  wipe.addEventListener('input',split);
  function probe() {
    const t = +strength.value/100;
    const x = 24 + 400*t, a = 205 - 180*t, b = 205 - 180*t*t;
    $('#guide').setAttribute('d','M'+x+' '+a+' V205');
    $('#gap-line').setAttribute('d','M'+x+' '+a+' V'+b);
    for(const [id,y] of [['#old',a],['#new',b]]) {
      $(id).setAttribute('cx',x);
      $(id).setAttribute('cy',y);
    }
    $('#t').value=t.toFixed(2);
    $('#distance').value=(t-t*t).toFixed(2);
    strength.setAttribute('aria-valuetext',tr('Strength '+$('#t').value+', gap '+$('#distance').value,'强度 '+$('#t').value+'，响应差 '+$('#distance').value));
  }
  strength.addEventListener('input',probe);

  // RAVDESS, seed 11, actor averages from the three held-out folds.
  // Entries in 10^-3 units, endpoint first and response second.
  const measurements = [
    [[2.17649185,1.79058269],[2.80186127,1.99315444],[1.98114486,1.52720317]],
    [[.31424559,.24526063],[.36259832,.25073678],[.21860584,.16157597]]
  ];
  const metrics = $$('.evidence .switch button');
  let metric=0;
  function showMetric(){
    const data=measurements[metric];
    const peak=Math.max(...data.flat());
    const gains=data.map(([a,b])=>(1-b/a)*100);
    $('#reduction').textContent=Math.min(...gains).toFixed(1)+'–'+Math.max(...gains).toFixed(1)+'%';
    $('#explanation').textContent=metric
      ? tr('less error in how the image changes between consecutive frames, compared with endpoint distillation.', '相比端点蒸馏，响应蒸馏让相邻帧之间的变化更接近旧版。上方是三组实验的帧间误差降幅。')
      : tr('less RGB drift across the full transition, compared with endpoint distillation.', '相比端点蒸馏，响应蒸馏让整段转场更接近旧版。上方是三组实验的画面误差降幅。');
    metrics.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===metric)));
    $('#bars').replaceChildren(...data.map((pair,i)=>{
      const group=document.createElement('div');
      group.className='group';
      const label=document.createElement('span');
      label.textContent=tr('Fold '+(i+1),'第 '+(i+1)+' 组');
      group.append(label);
      pair.forEach((v,j)=>{
        const row=document.createElement('div');
        row.className='bar-row';
        const bar=document.createElement('div');
        bar.style.width=(v/peak*100)+'%';
        const value=document.createElement('span');
        value.textContent=v.toFixed(3);
        row.setAttribute('role','img');
        row.setAttribute('aria-label',(j ? tr('Response','响应蒸馏') : tr('Endpoint','端点蒸馏'))+' '+value.textContent);
        bar.append(value);
        row.append(bar);
        group.append(row);
      });
      return group;
    }));
  }
  metrics.forEach((button,i)=>button.addEventListener('click',()=>{metric=i;showMetric()}));

  function translate(){
    root.lang=zh?'zh-Hans':'en';
    strings.forEach(([el,en])=>{el.textContent=tr(en,el.dataset.zh)});
    alternatives.forEach(([el,en])=>el.setAttribute(el.tagName==='IMG'?'alt':'aria-label',tr(en,el.dataset.alt)));
    $$('[data-home]').forEach(a=>{a.href='../?lang='+tr('en','zh')+'#slider';a.setAttribute('aria-label',tr('Junyun Li · Homepage','李俊运 · 个人主页'))});
    for(const [selector,en,cn] of [
      ['nav','Sections','页内导航'],['#language','切换到中文','Switch to English'],
      ['#wipe','Compare cool and warm versions of a mountain illustration','拖动对比山湖插画的冷暖色调'],
      ['#strength','Illustrative edit strength','示意图编辑强度'],['#close','Close','关闭'],
      ['#zoom','Enlarge figure','放大模型图'],['#stages','Diagram view','选择模型图部分'],
      ['.evidence .switch','Replay metric','回放指标']
    ]) $(selector).setAttribute('aria-label',tr(en,cn));
    split(); probe(); showMetric();
    document.dispatchEvent(new Event('slider-language'));
  }
  $('#language').addEventListener('click',()=>{
    zh=!zh;
    const url=new URL(location.href);
    url.searchParams.set('lang',tr('en','zh'));
    try { history.replaceState(null,'',url); } catch {}
    try { localStorage.setItem('jl-lang',tr('en','zh')); } catch {}
    translate();
  });
  const viewer=$('#viewer');
  $$('.pair').forEach(btn=>btn.addEventListener('click',()=>{
    $('#viewer-title').textContent=btn.nextElementSibling.firstElementChild.textContent;
    $('.full-pair').replaceChildren(...[...btn.querySelectorAll('img')].map((img,i)=>{
      const figure=document.createElement('figure'), caption=document.createElement('figcaption');
      const node=img.cloneNode(); node.loading='eager';
      caption.textContent=i?tr('FLUX.2 reference','FLUX.2 编辑参考'):tr('Source','原图');
      figure.append(node,caption);
      return figure;
    }));
    viewer.showModal();
    viewer.scrollTop=0;
  }));
  $('#close').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',e=>{
    if(e.target!==viewer)return;
    const r=viewer.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();
  });
  viewer.addEventListener('close',()=>{
    viewer.classList.remove('diagram-modal');
    $('.full-pair').replaceChildren();
  });
  const links=$$('nav a'), sections=links.map(a=>$(a.hash));
  const active=()=>{
    let pos=0;
    sections.forEach((sec,i)=>{if(sec.getBoundingClientRect().top<innerHeight*.25)pos=i});
    if(scrollY+innerHeight>=root.scrollHeight-5) pos=sections.length-1;
    links.forEach((link,i)=>{
      if(i===pos)link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll',active,{passive:true});
  addEventListener('resize',active);
  translate();active();
})();
