(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const movie = $('#project-film'), deck = $('#film-deck'), range = $('#film-progress');
  const volume = $('#film-volume'), captions = $('#film-cc'), sub = $('#film-subtitle');
  const stage = $('#watch-view'), lab = $('#delta-lab'), tabs = [...document.querySelectorAll('#film-mode button')];
  const format = v => Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2,'0');
  const zh = () => document.documentElement.lang === 'zh-Hans';
  const tr = (english, chinese) => zh() ? chinese : english;
  const chapters = [
    [0, 'A saved sunset','保存的落日','M2 17h20M5 20h14M7 14a5 5 0 0 1 10 0M12 3v3M4 6l2 2M20 6l-2 2M2 13h2m16 0h2'],
    [11, 'A new decoder','更换解码器','M3 12h6m0 0V6h5m-5 6v6h5M14 4l7-2v8l-7-2zM14 16l7-2v8l-7-2z'],
    [22, 'The midpoint gap','中段偏移','M3 3v18h18M3 21 21 3M3 21Q21 21 21 3M12 12v6'],
    [34, 'Response distillation','响应蒸馏','M2 6h2m4 0h14M2 12h12m4 0h4M2 18h6m4 0h10M4 6a2 2 0 1 1 4 0a2 2 0 1 1-4 0M14 12a2 2 0 1 1 4 0a2 2 0 1 1-4 0M8 18a2 2 0 1 1 4 0a2 2 0 1 1-4 0'],
    [51, 'Unseen strengths','未见强度实测','M3 3v18h18M7 5h13v3H7ZM7 13h9v3H7Z'],
    [62, 'From stills to transitions','从单帧到转场','M7 5H2v14h5ZM15 5h-5v14h5ZM22 5h-4v14h4Z']
  ];
  const markers=chapters.map(([s,,,path],i)=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.innerHTML='<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg><b></b><time>'+format(s)+'</time>';
    btn.onclick=()=>{seek(s); play();};
    $('#film-chapters').append(btn);
    if(i>0){
      const tick=document.createElement('i');
      tick.style.left=100*s/76+'%';
      $('.film-rail').append(tick);
    }
    return btn;
  });
  const label = (el,s) => {
    if(el.title===s)return;
    el.title=s;
    el.setAttribute('aria-label',s);
  };
  // Keep the full bilingual transcript available even before the subtitle tracks load.
  const lines=[
    [0.3,2.85,"Imagine warming up a mountain sunset,","想象一下，你把山间的落日调暖了些，"],
    [2.85,5.48,"then saving the slider at halfway.","把滑块停在一半，保存了这个预设。"],
    [5.58,8.38,"You reopen the project after an update.","软件升级后，你重新打开了工程。"],
    [8.38,10.95,"Same setting, different light. Why?","同一个刻度，光线怎么变了？"],
    [11.12,13.59,"The editor stores an instruction.","编辑器保存的是一条指令。"],
    [13.59,16.46,"A decoder turns it into pixels.","解码器负责把它变成像素。"],
    [16.56,19.3,"Even with the same input, a new decoder","即使输入完全相同，换了解码器，"],
    [19.3,21.9,"can change how strongly the edit comes through.","同一条指令产生的效果也可能变强或变弱。"],
    [22.12,24.23,"Look at these two curves.","看这两条曲线。"],
    [24.23,27.57,"Both start together and agree at full strength.","它们从同一点出发，满强度时也一致。"],
    [27.62,31.05,"But halfway along, one delivers just a quarter of the effect.","滑到一半时，其中一条却只给出了四分之一的效果。"],
    [31.05,33.91,"Checking the endpoint misses this gap.","只检查终点，就会漏掉这个差距。"],
    [34.1,36.77,"δReplay teaches the new decoder","δReplay 让新解码器学习，"],
    [36.77,39.43,"what changed when you moved the slider.","移动滑块究竟让画面发生了哪些变化。"],
    [39.52,42.39,"We subtract each decoder’s own starting image,","我们让每个解码器的输出减去各自的起始画面，"],
    [42.39,44.98,"then compare the changes per unit of strength.","再比较每单位强度带来的变化。"],
    [45,48.5,"During training, we pair full strength with a sampled point in between.","训练时，除了满强度，每步还在中间抽取一个刻度。"],
    [48.5,50.93,"That leaves room to improve reconstruction.","这样还能给重建质量留出提升空间。"],
    [51.08,53.53,"We tested 96 facial motion commands","我们测试了 96 条面部运动指令，"],
    [53.53,56.12,"at two strengths held out of training.","使用两个训练时没见过的强度。"],
    [56.12,58.65,"Compared with training on the endpoint alone,","与只在终点对齐编辑响应相比，"],
    [58.65,61.82,"replay error fell by 20 to 25 percent.","回放误差降低了约 20% 到 25%。"],
    [62.12,65.34,"For a transition, we also compare the change between frames.","对于连续转场，我们还要比较相邻帧之间的变化。"],
    [65.34,68.74,"Matching those steps can still leave individual frames off target.","即使每一步都很接近，单帧画面仍可能偏离目标。"],
    [68.82,70.45,"So we check both.","因此，两个指标都要检查。"],
    [70.45,72.97,"The goal is to replay the edit you saved,","我们希望你保存的编辑能准确重现，"],
    [72.97,75.76,"even when the decoder changes.","即使解码器已经换了。"],
  ];
  const transcript=$('#film-lines');
  const linesUI=lines.map(([start])=>{
    const piece=document.createElement('button');
    piece.type='button';
    piece.innerHTML='<time>'+format(start)+'</time><span></span>';
    piece.onclick=()=>{
      deck.scrollIntoView({block:'center',behavior:'instant'});
      seek(start);play();
    };
    transcript.append(piece);
    return piece.querySelector('span');
  });
  $('#film-text').onclick=()=>{
    transcript.hidden=!transcript.hidden;
    $('#film-text').setAttribute('aria-expanded',String(!transcript.hidden));
  };
  const cues=[...movie.querySelectorAll('track')];
  let frame,hasPlayed=false,index=-1,labAt=null,selected=null,dragging=false,ios=false;
  function captionText() {
    if(!hasPlayed) {
      sub.textContent=tr('Can the same slider setting give you a different sunset?', '保存时的滑块没动，为什么再打开时，落日却变了？');
      return;
    }
    const t=movie.currentTime;
    const row=lines.find(([start,end])=>start<=t && t<end);
    const str=selected && row ? row[selected.srclang==='zh'?3:2] : '';
    if(sub.textContent!==str)sub.textContent=str;
  }
  function setCC(){
    selected=cues.find(t=>t.srclang===captions.value);
    deck.classList.toggle('no-cc',!selected);
    for(const tr of movie.textTracks)tr.mode='disabled';
    if(selected)selected.track.mode=ios?'showing':'hidden';
    captionText();
  }
  for(const c of cues) {
    c.track.addEventListener('cuechange',captionText);
    c.addEventListener('load',captionText);
  }
  captions.onchange=setCC;
  function state() {
    const paused=movie.paused||movie.ended;
    deck.classList.toggle('playing',!paused);
    deck.classList.toggle('started',hasPlayed);
    deck.classList.toggle('ended',movie.ended);
    const action=paused?(movie.ended?tr('Replay','重新播放'):tr('Play','播放')):tr('Pause','暂停');
    for(const q of ['#film-play','.film-trigger']){
      label($(q),action);
      $(q).querySelector('use').setAttribute('href',paused?'#play':'#pause');
    }
    label(volume,movie.muted?tr('Unmute','取消静音'):tr('Mute','静音'));
    volume.querySelector('use').setAttribute('href',movie.muted?'#quiet':'#speaker');
    captionText();
  }
  function update(){
    captionText();
    const t=dragging?+range.value:movie.currentTime;
    if(!dragging)range.value=t;
    $('.film-seek').style.setProperty('--progress',t/76*100+'%');
    const stamp=format(t);
    if($('#film-current').textContent!==stamp){
      $('#film-current').textContent=stamp;
      range.setAttribute('aria-valuetext',stamp+' / 1:16');
    }
    const i=chapters.reduce((m,[s],j)=>s<=t?j:m,0);
    if(index!==i){
      index=i;
      markers.forEach((button,j)=>i===j?button.setAttribute('aria-current','step'):button.removeAttribute('aria-current'));
    }
    const start=chapters[i][0],end=chapters[i+1]?.[0]||76;
    markers[i].style.setProperty('--played',100*(t-start)/(end-start)+'%');
    const v=exampleValue(t);
    const msg=tr('Try the sunset at strength ','试试落日效果，强度 ')+v.toFixed(3);
    if($('#film-explore span').textContent!==msg)$('#film-explore span').textContent=msg;
  }
  // Match the illustrative slider motion and the strength markers in the film.
  function exampleValue(t) {
    function ease(a,b){const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);}
    if(t>0 && t<5.55)return .5*ease(.4,4.27);
    if(t>=22 && t<34)return ease(22.35,26.45)-.5*ease(27.7,30.15);
    if(t>=45 && t<51)return [.55,.30,.80][Math.min(2,Math.floor((t-45)/1.82))];
    if(t>=51 && t<62)return t<53.35?.425:.675;
    if(t>=62 && t<68.7)return Math.floor(32*ease(62.36,65.6))/32;
    if(t>=68.7)return .5+.5*ease(69,75);
    return .5;
  }
  function tick(){
    update();
    if(!movie.paused && !movie.ended)frame=requestAnimationFrame(tick);
  }
  async function play(){
    try { await movie.play();$('#film-error').hidden=true; }
    catch(e) { if(e.name!=='AbortError'&&e.name!=='NotAllowedError')$('#film-error').hidden=false; }
  }
  function toggle(){if(movie.paused)play();else movie.pause();}
  function seek(t){
    if(movie.preload==='none') movie.preload='metadata';
    movie.currentTime=t;
    hasPlayed=true;
    update();state();
  }
  movie.controls=false;
  movie.onplay=()=>{hasPlayed=true;cancelAnimationFrame(frame);tick();state()};
  movie.onpause=movie.onended=()=>{cancelAnimationFrame(frame);update();state()};
  movie.onseeked=()=>{update();captionText()};
  movie.onvolumechange=state;
  movie.onloadedmetadata=()=>{setCC();update()};
  movie.onerror=()=>{$('#film-error').hidden=false};
  for(const el of [movie,$('#film-play'),$('.film-trigger')])el.addEventListener('click',toggle);
  range.onpointerdown=()=>{dragging=true;movie.pause()};
  for(const event of ['change','pointerup','pointercancel','blur']){
    range.addEventListener(event,()=>{dragging=false});
  }
  range.oninput=()=>{movie.pause();seek(+range.value)};
  range.onkeydown=e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();movie.pause();seek(Math.min(76,Math.max(0,movie.currentTime+(e.key==='ArrowLeft'?-1:1))));
    }
  };
  volume.onclick=()=>{movie.muted=!movie.muted;};
  $('#film-speed').onchange=e=>{movie.playbackRate=Number(e.target.value)};
  $('#film-full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(deck.requestFullscreen)await deck.requestFullscreen();
    else if(movie.webkitEnterFullscreen){if(!hasPlayed)await play();movie.webkitEnterFullscreen()}
  };
  if(!deck.requestFullscreen&&!movie.webkitEnterFullscreen)$('#film-full').hidden=true;
  movie.addEventListener('webkitbeginfullscreen',()=>{ios=true;setCC()});
  movie.addEventListener('webkitendfullscreen',()=>{ios=false;setCC()});
  function fsLabel(){label($('#film-full'),document.fullscreenElement?tr('Exit full screen','退出全屏'):tr('Full screen','全屏'))}
  document.addEventListener('fullscreenchange',fsLabel);
  function selectView(interactive,align=false) {
    movie.pause();
    stage.hidden=interactive;lab.hidden=!interactive;
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(Boolean(i)===interactive)));
    if(interactive) {
      window.deltaLab?.open(movie.currentTime===labAt?undefined:exampleValue(movie.currentTime));
      labAt=movie.currentTime;
    } else window.deltaLab?.pause();
    if(align)$('#film').scrollIntoView({block:'start',behavior:'instant'});
  }
  function switchTab(tryIt,align=false) {
    history.replaceState(null,'',tryIt?'#lab':'#film');
    selectView(tryIt,align);
  }
  tabs.forEach((btn,i)=>btn.onclick=()=>{if(btn.getAttribute('aria-pressed')!=='true')switchTab(!!i)});
  $('#film-explore').onclick=()=>switchTab(true,true);
  $('#try').onclick=e=>{e.preventDefault();switchTab(true,true)};
  $('#watch').onclick=e=>{e.preventDefault();switchTab(false,true);play()};
  $('nav a[href="#film"]').onclick=()=>selectView(false);
  function route(){if(location.hash==='#lab')selectView(true,true);else if(location.hash==='#film'&&!lab.hidden)selectView(false,true)}
  window.addEventListener('hashchange',route);
  document.addEventListener('DOMContentLoaded',route);
  const observer=new IntersectionObserver(entries=>{
    if(!entries[0].isIntersecting&&!document.fullscreenElement&&!ios){movie.pause();window.deltaLab?.pause()}
  });
  observer.observe($('#film'));
  function translate(){
    linesUI.forEach((span,i)=>{span.textContent=tr(lines[i][2],lines[i][3])});
    markers.forEach((btn,i)=>btn.querySelector('b').textContent=chapters[i][zh()?2:1]);
    if(captions.value!=='off')captions.value=zh()?'zh':'en';
    label(captions,tr('Subtitles','字幕语言'));label(range,tr('Seek','播放进度'));
    label($('#film-speed'),tr('Playback speed','播放速度'));label(movie,tr('δReplay film','δReplay 项目讲解'));
    $('#film-mode').setAttribute('aria-label',tr('Film or experiment','短片或交互实验'));
    $('#film-chapters').setAttribute('aria-label',tr('Chapters','章节'));
    fsLabel();setCC();update();state();
  }
  document.addEventListener('slider-language',translate);
  translate();
})();
