(()=> {
'use strict';
const doc=document, $=id=>doc.getElementById(id), all=q=>[...doc.querySelectorAll(q)];
const T=window.PM_T=(zh,en)=>doc.documentElement.lang==='en'?en:zh;
const D=window.PM_DATA,S=window.PM_SIGNALS;
const onLang=fn=>{window.addEventListener('pm-language',fn);fn()};

const pressed=(p,selector)=>p.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===selector)));
$('language').onclick=()=>{
 doc.documentElement.lang=T('en','zh-CN');
 const u=new URL(location.href);
 if(doc.documentElement.lang==='en')u.searchParams.set('lang','en');else u.searchParams.delete('lang');
 try{history.replaceState(history.state,'',u)}catch{}
 dispatchEvent(new CustomEvent('pm-language'));
};
onLang(()=>{doc.title=T('τ-EchoWM · 面向三维电极输运的世界模型','τ-EchoWM: A World Model for Ion Transport in 3D Electrodes')});
const header=$('header'),nav=$('chapters'),chapters=[...nav.querySelectorAll('a')],progress=doc.querySelector('.readline');
function toggleMenu(status){
 $('menu').setAttribute('aria-expanded',String(status));
 nav.classList.toggle('open',status);
}
$('menu').onclick=()=>toggleMenu(!nav.classList.contains('open'));
doc.addEventListener('pointerdown',e=>{if(!header.contains(e.target))toggleMenu(false)});
nav.onclick=()=>toggleMenu(false);
doc.onkeydown=e=>{if(e.key==='Escape'&&nav.classList.contains('open')){toggleMenu(false);$('menu').focus()}};
let raf=0;
function scroll(){
 if(raf)return;
 raf=requestAnimationFrame(()=>{
  raf=0;
  const y=scrollY,total=doc.documentElement.scrollHeight-innerHeight;
  progress.style.transform='scaleX('+Math.min(1,Math.max(0,y/Math.max(1,total)))+')';
  header.classList.toggle('scrolled',y>55);
  let at=0;
  for(let i=1;i<chapters.length;i++)if($(chapters[i].hash.slice(1)).getBoundingClientRect().top<innerHeight*.35)at=i;
  if(y>=total-6)at=chapters.length-1;
  chapters.forEach((l,i)=>{if(i===at)l.setAttribute('aria-current','location');else l.removeAttribute('aria-current')});
 });
}
window.addEventListener('scroll',scroll,{passive:true});window.addEventListener('resize',scroll);onLang(scroll);
const vol=$('volume');
const viewerBox=$('electrode-viewer'), grid=$('cut-grid');
const cases=all('#cut-grid .cut-read'), cutTabs=all('#volume-tabs button');
let cut=!new URLSearchParams(location.search).has('render'), enlarged=-1, snapshot=15;
function highlightCase(k){
 for(const id of ['histories','futures']){
   const n=k<0?-1:id==='histories'?Math.floor(k/2):k%2;
   [...$(id).children].forEach((e,i)=>e.classList.toggle('active-trace',i===n));
 }
}
function updateVol(){
 const ready=vol.dataset.ready==='true';
 const single=cut && enlarged>=0;
 const a=window.PM_SECTIONS;
 viewerBox.dataset.mode=!cut?'volume':single?'detail':'quad';
 viewerBox.dataset.webgl=String(ready);
 grid.hidden=!cut;
 $('cut-data').hidden=!cut;
 $('volume-fallback').style.visibility=ready||cut?'hidden':'visible';
 $('reset-angle').hidden=!ready;
 vol.tabIndex=ready?0:-1;
 $('rot-hint').textContent=cut
   ? (single?T('点图返回四组对照','Tap to compare all four'):T('点图放大','Tap to enlarge'))
     +(ready?T(' · 拖动旋转',' · Drag to rotate'):'')
   : ready?T('左右拖动旋转电极','Drag sideways to rotate'):T('切换到四组剖面查看浓度','Choose Four sections to see concentrations');
 pressed($('volume-tabs'),cutTabs[cut?1:0]);
 pressed(viewerBox.querySelector('.cut-when'),viewerBox.querySelector('[data-sample="'+snapshot+'"]'));
 const val=D.get(snapshot,38,56);
 for(const [k,button] of cases.entries()){
    const tag=(k<2?'H₀':'H₁')+' → '+(k%2?'B':'A');
    button.parentElement.hidden=single&&k!==enlarged;
    const num=val[k].toFixed(5);
    button.querySelector('output').textContent=num;
    button.title=(single?T('返回四组剖面','Back to all four'):T('放大剖面','Enlarge section'))+' · '+tag;
    button.setAttribute('aria-label',button.title+' · '+num+' mmol/L');
    button.setAttribute('aria-pressed',String(single&&k===enlarged));
    if(cut&&!ready&&a&&(!single||k===enlarged)){
      const flat=button.previousElementSibling;
      if(flat.dataset.t!==String(snapshot)){
        flat.getContext('2d').drawImage(a.get(snapshot)[k],0,0,flat.width,flat.height);
        flat.dataset.t=String(snapshot);
      }
    }
 }
 vol.setAttribute('aria-label',cut?T('旋转电极剖面','Rotate electrode sections'):T('旋转电极','Rotate electrode'));
 highlightCase(cut?enlarged:-1);
 window.PM_VOLUME?.cut(cut,enlarged,snapshot);
}
function showSections(mode=true,k=-1,i=snapshot){
 cut=mode; enlarged=k; snapshot=i;updateVol();
}
new MutationObserver(updateVol).observe(vol,{attributes:true,attributeFilter:['data-ready']});
onLang(updateVol);
window.addEventListener('sections-ready',updateVol);
for(const b of cutTabs)b.onclick=()=>showSections(b.dataset.cut==='1');
for(const b of cases){
 const k=+b.dataset.branch;
 b.onclick=()=>showSections(true,enlarged===k?-1:k);
 for(const e of ['pointerenter','focus'])b.addEventListener(e,()=>highlightCase(k));
 for(const e of ['pointerleave','blur'])b.addEventListener(e,()=>highlightCase(enlarged));
}
for(const b of all('[data-sample]'))b.onclick=()=>showSections(true,enlarged,+b.dataset.sample);
let startTap=null;
vol.addEventListener('pointerdown',e=>{
  startTap=cut&&e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY,id:e.pointerId}:null;
});
vol.addEventListener('pointermove',e=>{
  if(startTap&&Math.hypot(e.clientX-startTap.x,e.clientY-startTap.y)>5)startTap=null;
});
vol.addEventListener('pointercancel',()=>{startTap=null});
vol.addEventListener('pointerup',e=>{
 if(startTap&&e.pointerId===startTap.id&&cut&&Math.hypot(e.clientX-startTap.x,e.clientY-startTap.y)<=5){
    const which=cases.findIndex(button=>{
      if(button.parentElement.hidden)return false;
      const r=button.previousElementSibling.getBoundingClientRect();
      return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    });
    if(which>=0)cases[which].click();
 }
 startTap=null;
});
grid.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&enlarged>=0)showSections();
});
vol.addEventListener('keydown',e=>{
 if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){
  e.preventDefault();let api=window.PM_VOLUME;
  if(e.key==='Home')api?.reset();else api?.rotate(e.key==='ArrowLeft'?-.16:.16);
 }
});
$('reset-angle').onclick=()=>window.PM_VOLUME?.reset();
function plot(id,arr,lengths,colors,tags){
 const range=lengths.reduce((a,b)=>a+b),max=Math.max(...arr[0],...arr[1]);
 for(let j=0;j<2;j++){
  let x=0,path='M0,40';
  arr[j].forEach((v,i)=>{x+=lengths[i]/range*720;path+='V'+(39-37*v/max).toFixed(2)+'H'+x.toFixed(3)});
  const row=doc.createElement('div');row.style.color=colors[j];
  row.innerHTML='<b>'+tags[j]+'</b><svg viewBox="0 0 720 41" aria-hidden="true" preserveAspectRatio="none"><path fill="currentColor" fill-opacity=".10" d="'+path+'V40Z"/><path stroke="currentColor" stroke-width="1.35" vector-effect="non-scaling-stroke" stroke-linejoin="round" fill="none" d="'+path+'V40"/><path stroke="#7d979f" opacity=".65" d="M0,40H720"/></svg>';
  $(id).append(row);
 }
}
if(D){
 plot('histories',D.H,D.dh,['#30648a','#755599'],['H₀','H₁']);plot('futures',D.F,D.df,['#087979','#aa603e'],['A','B'])
}
const film=$('project-film'), filmLink=$('film-start'), cinema=$('cinema');
const scrub=$('film-time'), transport=$('play-film'), jump=$('jump-scene');
const clipData=[
 [0, '电极', 'Electrode', '旋转三维电极', 'Rotate the electrode'],
 [5, '脉冲', 'Pulses', '对照两组波形', 'Compare the pulses'],
 [12, '浓度', 'Pore', '查看这一帧', 'Inspect this frame'],
 [19, '反转', 'Reversal', '定位这个孔位', 'Inspect this pore'],
 [26, '网络', 'Network', '查看网络架构图', 'View the network'],
 [36.5, '记忆', 'Memory', '查看当前记忆', 'Inspect the state'],
 [46.5, '分支', 'Branches', '对照两条分支', 'Compare the branches'],
 [52, '误差', 'Errors', '查看 609 组测试结果', 'Explore the 609 tests']
];
const clockStr=t=>[Math.floor(t/60),Math.floor(t%60)].map(x=>String(x).padStart(2,'0')).join(':');
const playLength=()=>Number.isFinite(film.duration)&&film.duration>0?film.duration:65;
let segment=-1,trackRAF=0,dragging=false,carry=false;
const tracks=all('.chapters');
for(const track of tracks){
  clipData.forEach((d,k)=>{
    const button=doc.createElement('button');
    button.type='button';button.dataset.section=k;
    button.innerHTML='<time>'+clockStr(d[0])+'</time><span class="zh">'+d[1]+'</span><span class="en" lang="en">'+d[2]+'</span>';
    button.onclick=()=>openClip(d[0]);
    track.append(button);
  })
}
function syncClip(force=false){
 const t=film.currentTime, i=clipData.reduce((at,c,j)=>t>=c[0]?j:at,0);
 if(!dragging){scrub.max=playLength();scrub.value=t}
 $('film-clock').textContent=clockStr(t)+' / '+clockStr(playLength());
 if(i!==segment||force){
   segment=i;
   const [,z,e,za,ea]=clipData[i];
   $('clip-title').textContent=T(z,e);
   jump.textContent=T(za,ea)+' ↘';
   for(const row of tracks)for(const b of row.children){
     if(+b.dataset.section===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
   }
 }
 transport.firstElementChild.className=film.paused?'icon-play':'icon-pause';
 transport.setAttribute('aria-label',film.ended?T('重播','Replay'):film.paused?T('播放','Play') : T('暂停','Pause'));
 scrub.setAttribute('aria-valuetext',T(t.toFixed(1)+' 秒',''+t.toFixed(1)+' seconds'));
}
const back=doc.createElement('div');
back.className='resume-row';
const resume=doc.createElement('button');
resume.type='button';resume.className='text-button';back.append(resume);
const updateBack=()=>{resume.textContent='↖ '+T('回到短片','Back to film')+'  ·  '+clockStr(film.currentTime)};
onLang(()=>{syncClip(true);updateBack()});
function loop(){if(!film.paused&&cinema.open){if(!dragging)scrub.value=film.currentTime;trackRAF=requestAnimationFrame(loop)}}
film.addEventListener('play',()=>{cancelAnimationFrame(trackRAF);syncClip();loop()});
for(const evt of ['pause','ended','seeked','loadedmetadata','timeupdate'])film.addEventListener(evt,()=>syncClip());
function clipPlay(){
 film.play().catch(e=>{if(e.name!=='AbortError'&&e.name!=='NotAllowedError')$('direct-film').hidden=false});
}
function toggleClip(){if(film.paused)clipPlay();else film.pause()}
function openClip(at){
 if(!film.canPlayType('video/mp4')||!cinema.showModal){location.href=filmLink.href;return}
 if(back.isConnected){back.remove();filmLink.focus({preventScroll:true});filmLink.scrollIntoView({block:'center',behavior:'instant'})}
 if($('play').querySelector('.icon-pause'))$('play').click();
 if(!cinema.open)cinema.showModal();
 if(!film.getAttribute('src'))film.src=filmLink.href;
 if(typeof at==='number')film.currentTime=at;
 syncClip(true);clipPlay()
}
$('watch-intro').onclick=filmLink.onclick=ev=>{
 if(ev.ctrlKey||ev.metaKey||ev.altKey||ev.shiftKey)return;
 ev.preventDefault();openClip()
};
resume.onclick=()=>openClip();
$('exit-film').onclick=()=>cinema.close();
cinema.addEventListener('close',()=>{film.pause();cancelAnimationFrame(trackRAF);dragging=false});
cinema.addEventListener('click',ev=>{if(ev.target===cinema){const r=cinema.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)cinema.close()}});
cinema.onkeydown=e=>{
 if(e.target===scrub)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();film.currentTime=Math.max(0,Math.min(playLength(),film.currentTime+(e.key==='ArrowLeft'?-3:3)))}
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggleClip()}
};
film.addEventListener('error',()=>{$('direct-film').hidden=false});
transport.onclick=toggleClip;
const soundBtn=$('sound-film');
function updateSound(){
  const quiet=film.muted || film.volume===0;
  const label=quiet?T('打开英文旁白','Unmute English narration'):T('静音','Mute');
  soundBtn.title=label+' (M)';
  soundBtn.setAttribute('aria-label',label);
  soundBtn.dataset.muted=quiet?'yes':'no';
}
soundBtn.onclick=()=>{
 if(!film.volume){film.volume=1;film.muted=false}
 else film.muted=!film.muted;
 updateSound();
};
film.addEventListener('volumechange',updateSound);
onLang(updateSound);
cinema.addEventListener('keydown',e=>{
 if(e.key.toLowerCase()==='m'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat){e.preventDefault();soundBtn.click()}
});
film.onclick=()=>{if(!film.controls)toggleClip()};
scrub.onpointerdown=()=>{dragging=true;carry=!film.paused;film.pause()};
scrub.oninput=()=>{film.currentTime=+scrub.value;syncClip()};
function release(){if(dragging){dragging=false;if(carry&&cinema.open&&film.currentTime<playLength())clipPlay();syncClip()}}
scrub.onchange=scrub.onpointerup=scrub.onpointercancel=release;
window.addEventListener('pointerup',release);
const exp=$('expand-film');
if(!film.requestFullscreen&&!film.webkitEnterFullscreen)exp.hidden=true;
exp.onclick=async()=>{
 try{
   if(doc.fullscreenElement)await doc.exitFullscreen();
   else if(film.requestFullscreen){film.controls=true;await film.requestFullscreen()}
   else film.webkitEnterFullscreen();
 }catch{film.controls=false;$('direct-film').hidden=false}
};
doc.addEventListener('fullscreenchange',()=>{film.controls=doc.fullscreenElement===film});
function playHead(start,rate,offset,max){
  return Math.min(max,offset+Math.floor((Math.floor(film.currentTime*24+1e-6)/24-start)*rate));
}
jump.onclick=()=>{
 film.pause();syncClip(true);
 const idx=segment;
 const target=$(['holder','histories','lab','lab','memory','memory-live','memory-live','results'][idx]);
 if(idx===0){
   $('reset-angle').click();
   if(film.currentTime>=2.325)showSections(true,-1,15);else showSections(false);
 }else if(idx===2||idx===3){
   $('example').click();
   if(idx===2){
    doc.querySelector('[data-view="h0"]').click();
    $('time').value=playHead(12,2.65,1,16);
    $('time').dispatchEvent(new Event('input'));
   }
 }else if(idx===5||idx===6){
   doc.querySelector('[data-h="0"]').click();doc.querySelector('[data-f="0"]').click();
   const t=Math.floor(film.currentTime*24+1e-6)/24;
   const p=Math.min(1,Math.max(0,(t-46.5-.54)/4.12));
   $('bank-time').value=idx===5?playHead(36.5,2.25,0,17):Math.floor(16*p*p*(3-2*p));
   $('bank-time').dispatchEvent(new Event('input'));
 }else if(idx===7){
   doc.querySelector('[data-bm-switch="all"]').click();
 }
 cinema.close();
 updateBack();
 if(idx===5||idx===6)target.prepend(back);
 else if(idx===1)target.previousElementSibling.before(back);
 else if(idx===4)$('open-network').closest('figure').before(back);
 else if(idx===7)target.querySelector('.benchmark').before(back);
 else (idx===0?doc.querySelector('.structure-grid'):target).before(back);
 requestAnimationFrame(()=>{resume.focus({preventScroll:true});back.scrollIntoView({block:'start'})})
};
$('visit-sample').onclick=()=>$('example')?.click();
$('show-cut').onclick=()=>{window.PM_VOLUME?.reset();showSections(true,-1,15)};
const viewer=$('big-figure'),diagram=$('network-image'),large=$('large-image'),pan=large.parentElement;
function sizing(big){
 pan.classList.toggle('zoom-in',big);
 $('zoom-level').textContent=big?T('适应窗口','Fit'):T('原尺寸','Actual size');
 if(!big)pan.scrollTo(0,0)
}
onLang(()=>{
 diagram.src=T('./network-v8-zh.webp','./network-v8-en.webp');diagram.alt=T('新版空间网络的 149,024 个可训练参数由所有分支共享。每条分支独立更新 32 维电流响应和 96 维乘积记忆，读出液相锂离子浓度。','The spatial network shares 149,024 trainable parameters across branches. Each branch updates 32 filtered responses and 96 product integrals to predict liquid-phase lithium-ion concentrations.');
 if(viewer.open){large.src=diagram.src;large.alt=diagram.alt}
 sizing(false);
});
$('open-network').onclick=()=>{large.src=diagram.src;large.alt=diagram.alt;sizing(false);viewer.showModal()};
$('dismiss').onclick=()=>viewer.close();
viewer.addEventListener('click',e=>{if(e.target===viewer&&(!viewer.matches(':hover')||e.clientY<viewer.getBoundingClientRect().top||e.clientY>viewer.getBoundingClientRect().bottom))viewer.close()});
$('zoom-level').onclick=()=>sizing(!pan.classList.contains('zoom-in'));
function bytes(s){
 const b=atob(s),u=new Uint8Array(b.length);
 for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
 return u;
}
if(S&&D){
 const fields=S.bank.map(([max,base],k)=>{
  const a=new Uint16Array(bytes(base).buffer),size=k?96:32;
  const div=$(k?'products':'filters'),cells=[];
  for(let i=0;i<size;i++){let cell=doc.createElement('i');div.append(cell);cells.push(cell)}
  return {a,size,max,cells};
 });
 let h=0,f=0;
 function showMemory(){
  const slider=$('bank-time'),step=+slider.value;
  const phase=!step?T('分叉点','Split'):step>16?T('静置 ','Rest ')+(step-16)+' / 4':T('脉冲序列','Pulse sequence');
  const pair=['H₀','H₁'][h]+' · '+(f?'B':'A');
  const when=step?(step-1)+' → '+step+'　'+phase:phase;
  $('bank-event').textContent=step+' / 20';
  $('step-load').textContent=step?'q = '+D.F[f][step-1].toFixed(3):T('共享起点','Shared state');
  $('bank-phase').textContent=when;
  slider.setAttribute('aria-valuetext',pair+' · '+when);
  const rising=[0,0];
  for(let k=0;k<2;k++){
   const {a,size,max,cells}=fields[k],idx=((h*2+f)*21+step)*size;
   for(let j=0;j<size;j++){
    const n=k?(j%12)*8+(j/12|0):j;
    // Compare adjacent codes on a fixed group scale. Rounded tooltip values
    // and the visual square-root transform never enter this test.
    const code=a[idx+n],diff=step?code-a[idx+n-size]:0;
    const cell=cells[j];
    if(diff>0)rising[k]++;
    cell.classList.toggle('is-rising',diff>0);
    cell.style.setProperty('--strength',(.065+.935*Math.sqrt(code/65535)).toFixed(4));
    const label=k?'y['+((n/8|0)+1)+', '+(n%8+1)+']':'x['+(n+1)+']';
    const change=step?'  ('+(diff>0?'+':'')+(max*diff/65535).toPrecision(3)+')':'';
    cell.title=label+' ≈ '+(max*code/65535).toPrecision(6)+change;
   }
  }
  const out=$('bank-count');
  const zh='滤波响应 <b>'+rising[0]+'/32</b> 上升，乘积积分 <b>'+rising[1]+'/96</b> 上升';
  const en='<b>'+rising[0]+'/32</b> filters and <b>'+rising[1]+'/96</b> product integrals rose';
  out.innerHTML='<span class="bank-sr">'+pair+' · '+when+' · </span>'+(step?T(zh,en):T('A、B 从相同的 128 维动态状态出发，随后各自更新。','A and B start from the same 128-dimensional state and update it independently.'));
 }
 $('bank-rest').onclick=()=>{$('bank-time').value=17;showMemory()};
 for(let b of all('#which-history button,#which-future button'))b.onclick=()=>{
  if('h' in b.dataset)h=+b.dataset.h;else f=+b.dataset.f;
  pressed(b.parentElement,b);showMemory()
 };
 $('bank-time').oninput=showMemory;
 $('bank-reset').onclick=()=>{$('bank-time').value=0;showMemory()};
 onLang(showMemory);
 const pix=S.delta.map(s=>new Float32Array(bytes(s).buffer)),ix=new Int32Array(4096).fill(-1);
 const sites=[];
 for(let i=0;i<D.mask.length;i++)if(D.mask[i]){ix[i]=sites.length;sites.push(i)}
 const maps=[$('err0'),$('err1'),$('err2')],art=new Image();
 let point=56*64+38;
 function probe(x,z){
  let nearest=Infinity,which=0;
  for(let k of sites){
   let d=(k%64-x)**2+(Math.floor(k/64)-z)**2;
   if(d<nearest){nearest=d;which=k}
  }
  point=which;paint();
 }
 function paint(){
  const x=point%64,z=Math.floor(point/64),i=ix[point];
  const [y,v,w]=pix.map(f=>f[i]);
  $('err-data').innerHTML='<span>(x, y, z) = ('+x+', 32, '+z+')</span><span>Δ<sub>FV</sub> = <b>'+((y>=0?'+':'')+y.toFixed(5))+'</b></span><span>'+T('仅全场误差','Field-only |error|')+' <b>'+Math.abs(v-y).toFixed(5)+'</b></span><span>'+T('联合训练误差','Joint |error|')+' <b>'+Math.abs(w-y).toFixed(5)+'</b> mmol/L</span>';
  if(!art.naturalWidth)return;
  for(let k=0;k<3;k++){
   const c=maps[k],width=c.width,s=art.naturalHeight;
   let g=c.getContext('2d');
   g.drawImage(art,k*s,0,s,s,0,0,width,width);
   g.beginPath();g.arc((x+.5)*width/64,(z+.5)*width/64,width*.021,0,Math.PI*2);
   g.strokeStyle='#fff';g.lineWidth=5;g.stroke();g.strokeStyle='#142c3e';g.lineWidth=2.5;g.stroke();
  }
 }
 maps.forEach((c,i)=>{
  c.tabIndex=0;c.setAttribute('aria-label',['Δ FV','Field-only error','Joint error'][i]);
  const choose=e=>{const r=c.getBoundingClientRect();probe((e.clientX-r.left)/r.width*64-.5,(e.clientY-r.top)/r.height*64-.5)};
  c.addEventListener('click',choose);
  c.addEventListener('pointermove',e=>{if(e.buttons===1&&e.pointerType==='mouse')choose(e)});
  c.addEventListener('keydown',e=>{
   if(e.key==='Home'||e.key==='Enter'){e.preventDefault();probe(38,56)}
   let dir={ArrowRight:1,ArrowLeft:-1,ArrowDown:64,ArrowUp:-64}[e.key];
   if(!dir)return;e.preventDefault();let next=point+dir;
   while(next>=0&&next<4096&&(Math.abs(dir)>1||Math.floor(next/64)===Math.floor(point/64))){
    if(D.mask[next]){point=next;paint();break}
    next+=dir;
   }
  });
 });
 art.onload=paint;art.src='./maps.webp';onLang(paint);
 $('point-better').onclick=()=>probe(38,56);
 $('point-worse').onclick=()=>probe(62,30);
 $('return-probe').onclick=()=>{window.dispatchEvent(new CustomEvent('pm-probe',{detail:point}));location.hash='lab';$('lab').scrollIntoView({block:'start'})};
}
})();
