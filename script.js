(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const safeRead = key => {try { return localStorage.getItem(key); } catch { return null; }};
  const remember = (key, value) => {try { localStorage.setItem(key, value); } catch {}};
  const langButton = $('#lang'), modeButton = $('#theme'), copyButton = $('#copy');
  const movie = $('.movie'), video = $('video'), play = $('.video-toggle');
  const expandAll = $('.toggleAll'), expanders = $$('.expand');
  const changes = $$('[data-zh]').map(el => [el,el.textContent]);
  const localizedLinks = $$('a[data-zh-href]').map(el => [el,el.href]);
  const projectLinks = $$('#slider a, #electrodes a[href="tau-echowm/"]');
  const hashLanguage = new URL(location.href).searchParams.get('lang');
  let zh = (hashLanguage || safeRead('jl-lang')) === 'zh';
  const tr = (en, cn) => zh ? cn : en;
  function icon(button, key) {button.querySelector('use').setAttribute('href','#i-'+key)}
  function label(el, en, cn) {
    el.setAttribute('aria-label',tr(en,cn));
    el.title=tr(en,cn);
  }
  function setMode() {
    const dark = root.dataset.mode === 'dark';
    label(modeButton,dark?'Light mode':'Dark mode',dark?'切换浅色模式':'切换深色模式');
    icon(modeButton,dark?'sun':'moon');
    $('meta[name="theme-color"]').content=dark?'#101a25':'#ffffff';
  }
  function updateControls(){
    const allOpen=expanders.every(b=>b.getAttribute('aria-expanded')==='true');
    expandAll.classList.toggle('active',allOpen);
    expandAll.querySelector('span').textContent=allOpen?tr('Collapse all','全部收起'):tr('Expand all','全部展开');
    expanders.forEach(b=>{
      const opened=b.getAttribute('aria-expanded')==='true';
      const t=opened?tr('Hide details','收起详情'):tr('Details','研究详情');
      b.querySelector('span').textContent=t;
      b.setAttribute('aria-label',t+' · '+b.closest('article').querySelector('h3').textContent);
    });
  }
  function toggleOne(el,expand) {
    el.setAttribute('aria-expanded',String(expand));
    document.getElementById(el.getAttribute('aria-controls')).hidden=!expand;
  }
  function videoState(){
    const paused=video.paused;
    movie.classList.toggle('running',!paused);
    label(play,paused?'Play handover video':'Pause handover video',paused?'播放递杯演示':'暂停递杯演示');
    icon(play,paused?'play':'pause');
  }
  function language(){
    root.lang=zh?'zh-Hans':'en';
    document.title=tr('Junyun Li · 李俊运','李俊运 · Junyun Li');
    changes.forEach(([el,en])=>{el.textContent=tr(en,el.dataset.zh)});
    localizedLinks.forEach(([el,en])=>{el.href=tr(en,el.dataset.zhHref)});
    langButton.querySelector('span').textContent=tr('中文','EN');
    langButton.setAttribute('aria-label',tr('切换到中文','Switch to English'));
    label(copyButton,'Copy email address','复制邮箱');
    label($('.compare input'),'Drag to compare two illustrative color edits','拖动对比两种调色示意效果');
    $('.echo-cover img').alt=tr('τ-EchoWM · Illustration of the wound electrode layers of a lithium-ion cell','τ-EchoWM · 锂离子电芯的电极卷层示意图');
    projectLinks.forEach(a=>{a.search='?lang='+tr('en','zh')});
    label($('#full'),'Toggle full screen','切换全屏');
    $('nav').setAttribute('aria-label',tr('Main','主导航'));
    video.setAttribute('aria-label',tr('Robot adapting to a moving hand during a cup handover','递杯时机械臂跟随接杯者的手调整轨迹'));
    $('footer a').setAttribute('aria-label',tr('Back to top','回到顶部'));
    updateControls(); videoState(); setMode();
  }
  langButton.addEventListener('click',()=>{
    zh=!zh; remember('jl-lang',zh?'zh':'en');
    if(hashLanguage) {
      try {const url=new URL(location.href);url.searchParams.set('lang',zh?'zh':'en');history.replaceState(null,'',url)}catch{}
    }
    language();updateNav();
  });
  modeButton.addEventListener('click',()=>{
    root.dataset.mode=root.dataset.mode==='dark'?'light':'dark';
    remember('jl-mode',root.dataset.mode);setMode();
  });
  expandAll.addEventListener('click',()=>{
    const open=!expandAll.classList.contains('active');
    expanders.forEach(btn=>toggleOne(btn,open));updateControls();
  });
  expanders.forEach(btn=>btn.addEventListener('click',()=>{
    toggleOne(btn,btn.getAttribute('aria-expanded')!=='true');updateControls();
  }));
  let noticeTimer;
  function toast(msg){
    const el=$('.toast'); el.textContent=msg; el.classList.add('show');
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>{el.classList.remove('show');icon(copyButton,'copy')},2000);
  }
  copyButton.addEventListener('click',async()=>{
    const email=$('.email a').textContent.trim();
    let ok=false;
    try{await navigator.clipboard.writeText(email);ok=true}
    catch{
      const t=document.createElement('textarea');
      t.value=email;t.style.cssText='position:fixed;left:-2000px;top:0;opacity:0';
      document.body.append(t);t.select();
      try{ok=document.execCommand('copy')}catch{}
      t.remove();copyButton.focus();
    }
    if(ok){icon(copyButton,'check');toast(tr('Email copied','邮箱已复制'))}
    else{window.prompt(tr('Copy email','复制邮箱'),email)}
  });
  const slider=$('.compare input');
  const split=()=>slider.parentElement.style.setProperty('--split',slider.value+'%');
  slider.addEventListener('input',split);split();
  play.addEventListener('click',async()=>{
    if(!video.paused){video.pause();return}
    try{await video.play()}
    catch{toast(tr('Video unavailable. Open the project page.','视频无法播放，可以前往项目主页。'))}
  });
  video.addEventListener('play',videoState);
  video.addEventListener('pause',videoState);
  video.addEventListener('timeupdate',()=>{
    if(video.duration) $('.progress i').style.width=(100*video.currentTime/video.duration)+'%';
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause()});
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
    if(!entries[0].isIntersecting&&!document.fullscreenElement)video.pause();
  }).observe(movie);
  if(!(document.fullscreenEnabled||video.webkitEnterFullscreen))$('#full').hidden=true;
  $('#full').addEventListener('click',async()=>{
    try{
      if(document.fullscreenElement){await document.exitFullscreen();return}
      if(document.fullscreenEnabled)await movie.requestFullscreen();
      else{await video.play();video.webkitEnterFullscreen()}
    }catch{toast(tr('Full screen unavailable','当前浏览器不支持全屏播放'))}
  });
  const navigation=$$('nav a');
  const sections=navigation.map(a=>$(a.hash));
  function updateNav(){
    const bottom=scrollY+innerHeight>=root.scrollHeight-3;
    let current=0;
    sections.forEach((section,i)=>{
      const top=section.getBoundingClientRect().top;
      if(top<innerHeight*.29)current=i;
    });
    if(bottom){
      // Several section links can land on the same final scroll position.
      const target=navigation.findIndex(a=>a.hash===location.hash);
      current=target>=0 && sections[target].getBoundingClientRect().top>=-1
        ? target : navigation.length-1;
    }
    navigation.forEach((a,i)=>{
      if(i===current)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  window.addEventListener('hashchange',updateNav);
  window.addEventListener('scroll',updateNav,{passive:true});
  window.addEventListener('resize',updateNav);
  language();updateNav();
})();
