(()=> {
'use strict';
const doc=document, $=id=>doc.getElementById(id), all=q=>[...doc.querySelectorAll(q)];
const T=window.PM_T=(zh,en)=>doc.documentElement.lang==='en'?en:zh;
const D=window.PM_DATA,S=window.PM_SIGNALS;
const onLang=fn=>{window.addEventListener('pm-language',fn);fn()};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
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
  const step=+$('bank-time').value;
  $('bank-event').textContent=step+' / 20';
  $('step-load').textContent=step?'q = '+D.F[f][step-1].toFixed(3):T('共享起点','Shared state');
  for(let k=0;k<2;k++){
   const {a,size,max,cells}=fields[k],idx=((h*2+f)*21+step)*size;
   for(let j=0;j<size;j++){
    const n=k?(j%12)*8+(j/12|0):j,v=a[idx+n]/65535;
    cells[j].style.opacity=(.065+.935*Math.sqrt(v)).toFixed(4);
    cells[j].title=(k?'y['+((n/8|0)+1)+', '+(n%8+1)+']':'x['+(n+1)+']')+' = '+(max*v).toFixed(5);
   }
  }
 }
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
