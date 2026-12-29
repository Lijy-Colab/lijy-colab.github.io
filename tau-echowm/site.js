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
let cut=false;
function updateVol(){
 const ready=vol.dataset.ready==='true';
 $('rot-hint').textContent=ready?T('左右拖动旋转电极','Drag sideways to rotate'):T('切换剖面查看液相浓度','Show section to see the liquid');
 $('reset-angle').hidden=!ready;
 $('volume-fallback').style.visibility=ready?'hidden':'visible';
 vol.tabIndex=ready?0:-1;
 $('cut-scale').hidden=!cut;
}
new MutationObserver(updateVol).observe(vol,{attributes:true,attributeFilter:['data-ready']});
onLang(updateVol);
for(const b of all('#volume-tabs button'))b.onclick=()=>{
 cut=b.dataset.cut==='1';pressed($('volume-tabs'),b);
 $('volume-fallback').src=cut?'./section.png':'./surface.png';
 window.PM_VOLUME?.cut(cut);updateVol();
};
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
 [0,'电极','Electrode','把一组脉冲倒过来施加，同一孔位的浓度会升高还是降低？','Reverse a pulse sequence. Will the concentration at one pore rise or fall?', '旋转电极','Rotate the electrode'],
 [5,'脉冲','Pulses','先让电流从弱到强，或者从强到弱。总电量相同，最后 8 段也相同。','The two histories match in charge and in their final eight intervals. Each branches into two pulse orders.', '对照波形','Compare the loads'],
 [12,'浓度','Pore','看圆圈里的同一个孔位。用正序 A 的浓度减去倒序 B 的浓度，正数表示正序更高。','The circles mark the same pore. Subtract the two concentrations to measure the effect of order, A − B.', '查看这一帧','Inspect this frame'],
 [19,'反转','Reversal','同一个孔，早期电流渐强时正序更高，渐弱时倒序更高。首次静置读数有 89 个格点出现反转。','At the first rest sample, the sign of the effect reverses at 89 of 2,055 liquid sites in the slice.', '定位这个孔位','Inspect this pore'],
 [26,'记忆','Memory','先将同一时刻的响应相乘，再沿时间积分。停止加载后，一些乘积记忆仍在累积。','Multiply simultaneous responses, then integrate. Some product memories keep rising after the load stops.', '查看记忆状态','Inspect the states'],
 [35,'误差','Errors','算早期电流让浓度差变了多少，联合训练把这项误差从 41.29% 降至 12.44%。','Error in predicting how earlier pulses change the gap drops from 41.29% to 12.44%.', '查看对比','Compare errors']
];
const clockStr=t=>'00:'+String(Math.floor(t)).padStart(2,'0');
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
 if(!dragging)scrub.value=t;
 $('film-clock').textContent=clockStr(t)+' / 00:42';
 if(i!==segment||force){
   segment=i;
   const [start,z,e,zc,ec,za,ea]=clipData[i];
   $('clip-title').textContent=T(z,e);
   $('clip-copy').textContent=T(zc,ec);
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
filmLink.onclick=ev=>{
 if(ev.ctrlKey||ev.metaKey||ev.altKey||ev.shiftKey)return;
 ev.preventDefault();openClip()
};
resume.onclick=()=>openClip();
$('exit-film').onclick=()=>cinema.close();
cinema.addEventListener('close',()=>{film.pause();cancelAnimationFrame(trackRAF);dragging=false});
cinema.addEventListener('click',ev=>{if(ev.target===cinema){const r=cinema.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)cinema.close()}});
cinema.onkeydown=e=>{
 if(e.target===scrub)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();film.currentTime=Math.max(0,Math.min(42,film.currentTime+(e.key==='ArrowLeft'?-3:3)))}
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
function release(){if(dragging){dragging=false;if(carry&&cinema.open&&film.currentTime<42)clipPlay();syncClip()}}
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
 const target=$(['holder','histories','lab','lab','memory-live','training-comparison'][idx]);
 if(idx===0){
   $('reset-angle').click();
   $('volume-tabs').querySelector('[data-cut="'+(film.currentTime>=2.325?'1':'0')+'"]').click();
 }else if(idx===2||idx===3){
   $('example').click();
   if(idx===2){
    doc.querySelector('[data-view="h0"]').click();
    $('time').value=playHead(12,2.65,1,16);
    $('time').dispatchEvent(new Event('input'));
   }
 }else if(idx===4){
   doc.querySelector('[data-h="0"]').click();doc.querySelector('[data-f="0"]').click();
   $('bank-time').value=playHead(26,3.4,0,17);$('bank-time').dispatchEvent(new Event('input'));
 }
 const container=idx===0?doc.querySelector('.structure-grid'):target;
 cinema.close();
 updateBack();
 if(idx===4)target.prepend(back);else if(idx===1)target.previousElementSibling.before(back);else container.before(back);
 requestAnimationFrame(()=>{resume.focus({preventScroll:true});back.scrollIntoView({block:'start'})})
};
$('visit-sample').onclick=()=>$('example')?.click();
$('show-cut').onclick=()=>{if(!cut)$('volume-tabs').querySelector('[data-cut="1"]').click()};
const viewer=$('big-figure'),diagram=$('network-image'),large=$('large-image'),pan=large.parentElement;
function sizing(big){
 pan.classList.toggle('zoom-in',big);
 $('zoom-level').textContent=big?T('适应窗口','Fit'):T('原尺寸','Actual size');
 if(!big)pan.scrollTo(0,0)
}
onLang(()=>{
 diagram.src=T('./network-zh.webp','./network-en.webp');diagram.alt=T('三维空间编码、乘积记忆和液相浓度读出','Spatial encoding, product memory and concentration readout');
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
  out.innerHTML='<span class="bank-sr">'+pair+' · '+when+' · </span>'+(step?T(zh,en):T('同一历史的 A、B 分支共享这 128 个状态值。','A and B share all 128 values for this history.'));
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
