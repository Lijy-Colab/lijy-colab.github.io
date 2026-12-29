/* Linked views of two FV histories. Only the color rendering is interpolated. */
(function () {
  'use strict';
  const lab = document.getElementById('lab');
  if (!lab) return;
  const data = window.PM_DATA;
  const T = (zh, en) => typeof window.PM_T === 'function' ? window.PM_T(zh,en) : zh;
  const $ = id => lab.querySelector('#'+id);
  const text = (id, val) => { $(id).textContent = val; };
  if (!data) {
    text('what', T('切片数据未载入，请刷新页面。','The slice data did not load. Please refresh the page.'));
    return;
  }

  const N = data.w, SIDE = $('map0').width, SCALE = SIDE / N;
  const canvases = [$('map0'),$('map1')];
  const contexts = canvases.map(c => c.getContext('2d',{alpha:false}));
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const nr = data.times.length;
  const fluid = data.mask;
  const valid = [];
  for (let i=0;i<fluid.length;i++) if (fluid[i]) valid.push(i);
  const raw = Array(nr);
  // No resampling for the readouts or reversal test. A and B, followed by A-B.
  function sample(t) {
    if (raw[t]) return raw[t];
    const r = Array.from({length:6},()=>new Float64Array(N*N));
    const changes = [];
    for (const i of valid) {
      const c = data.get(t, i%N, Math.floor(i/N));
      for (let j=0;j<4;j++) r[j][i] = c[j];
      r[4][i] = c[0]-c[1];
      r[5][i] = c[2]-c[3];
      if (r[4][i]*r[5][i]<0) changes.push(i);
    }
    const strength = i => Math.min(Math.abs(r[4][i]),Math.abs(r[5][i]));
    changes.sort((a,b) => strength(b)-strength(a) || a-b);
    return raw[t] = {r,changes};
  }

  // Separable sample-space Gaussian followed by bicubic reconstruction of the walls.
  function soften(sigma) {
    const rad = Math.ceil(3*sigma), kernel = [];
    let total = 0;
    for (let j=-rad;j<=rad;j++) {
      const v = Math.exp(-.5*(j/sigma)**2);
      kernel.push(v); total += v;
    }
    const tmp = new Float32Array(N*N), grid = new Float32Array(N*N);
    for (let z=0;z<N;z++) for (let x=0;x<N;x++) {
      let v=0;
      for (let k=-rad;k<=rad;k++) v += kernel[k+rad] * fluid[z*N+clamp(x+k,0,N-1)];
      tmp[z*N+x] = v/total;
    }
    for (let z=0;z<N;z++) for (let x=0;x<N;x++) {
      let v=0;
      for (let k=-rad;k<=rad;k++) v += kernel[k+rad] * tmp[clamp(z+k,0,N-1)*N+x];
      grid[z*N+x] = v/total;
    }
    const lines = new Float32Array(N*SIDE), hi = new Float32Array(SIDE*SIDE);
    for (let j=0;j<SIDE;j++) {
      const u=(j+.5)/SCALE-.5, k=Math.floor(u), w=u-k;
      const a=clamp(k-1,0,N-1), b=clamp(k,0,N-1), c=clamp(k+1,0,N-1), d=clamp(k+2,0,N-1);
      const l=-.5*w*(1-w)**2, m=1-2.5*w*w+1.5*w*w*w, n=.5*w+2*w*w-1.5*w*w*w, p=-.5*w*w*(1-w);
      for (let i=0;i<N;i++) {
        const o=i*N;
        lines[i*SIDE+j] = l*grid[o+a]+m*grid[o+b]+n*grid[o+c]+p*grid[o+d];
      }
    }
    for (let j=0;j<SIDE;j++) {
      const u=(j+.5)/SCALE-.5, k=Math.floor(u), w=u-k;
      const a=clamp(k-1,0,N-1)*SIDE, b=clamp(k,0,N-1)*SIDE, c=clamp(k+1,0,N-1)*SIDE, d=clamp(k+2,0,N-1)*SIDE;
      const l=-.5*w*(1-w)**2, m=1-2.5*w*w+1.5*w*w*w, n=.5*w+2*w*w-1.5*w*w*w, p=-.5*w*w*(1-w);
      for (let x=0;x<SIDE;x++) hi[j*SIDE+x] = l*lines[a+x]+m*lines[b+x]+n*lines[c+x]+p*lines[d+x];
    }
    return hi;
  }
  // Bilinear weights are renormalized over connected liquid only. Zero padding
  // would create a dark concentration halo at every solid/liquid boundary.
  function geometry() {
    const length=SIDE*SIDE, alpha=new Float32Array(length), solid=new Uint8ClampedArray(length);
    const basis=new Uint16Array(length), weights=new Float32Array(4*length);
    const coverage=soften(.47), mass=soften(2.5), edge=soften(.72);
    for (let j=0;j<SIDE;j++) {
      const uz=clamp((j+.5)/SCALE-.5,0,N-1), z=Math.min(Math.floor(uz),N-2), v=uz-z;
      for (let i=0;i<SIDE;i++) {
        const ux=clamp((i+.5)/SCALE-.5,0,N-1), x=Math.min(Math.floor(ux),N-2), u=ux-x;
        const p=j*SIDE+i, m=z*N+x;
        const a=fluid[m]*(1-u)*(1-v), b=fluid[m+1]*u*(1-v), c=fluid[m+N]*(1-u)*v, d=fluid[m+N+1]*u*v;
        const sum=a+b+c+d;
        const opacity=sum===0 ? 0 : sum>=1 ? 1 : clamp(.5+(coverage[p]-.5)*SCALE,0,1);
        alpha[p]=opacity;
        if (opacity>0) {
          basis[p]=m;
          weights[4*p]=a/sum; weights[4*p+1]=b/sum;
          weights[4*p+2]=c/sum; weights[4*p+3]=d/sum;
        }
        if (opacity<1) {
          const gx=edge[p-(i>0?1:0)]-edge[p+(i<SIDE-1?1:0)];
          const gz=edge[p-(j>0?SIDE:0)]-edge[p+(j<SIDE-1?SIDE:0)];
          solid[p]=94+33*(.45-mass[p])-11*edge[p]+14*SCALE*(.50*gx+.74*gz);
        }
      }
    }
    return {alpha,solid,basis,weights};
  }
  const geo=geometry();
  const imgs=contexts.map(c=>c.createImageData(SIDE,SIDE));
  function rangeEnd(v) {
    if (v<=0) return 0;
    const p=Math.pow(10,Math.floor(Math.log10(v)));
    return +((Math.ceil(v/p*2)/2)*p).toPrecision(6);
  }
  function palette(view,t) {
    if(view==='sign'){
      const {r}=sample(t);
      let top=0;
      for(const i of local)top=Math.max(top,Math.abs(r[4][i]),Math.abs(r[5][i]));
      const lim=t===16 ? .40:rangeEnd(top||.01);
      return [[-1,-.525,-.2625,-.1075,0,.1075,.2625,.525,1].map(x=>x*lim),['#183853','#235A7C','#468AAA','#9CC8D6','#FCFAF2','#EDC69B','#D38A59','#AF5540','#753137']];
    }
    if(view!=='diff') return data.colors.conc;
    if(t===15) return data.colors.chg;
    const [mn,mx]=data.ranges[t].chg;
    const a=rangeEnd(-mn), b=rangeEnd(mx);
    const pts=[0], colors=['#fcf7eb'];
    if(a) {
      pts.unshift(-a,-.58*a,-.19*a);
      colors.unshift('#254578','#4b85a7','#9cc9d8');
    }
    if(b) {
      pts.push(.14*b,.35*b,.68*b,b);
      colors.push('#f6cc92','#df8953','#ad4937','#762b32');
    }
    return [pts,colors];
  }
  const isNeg=x=>x<0?'−':'';
  const num=x=>isNeg(x)+Math.abs(x).toString();
  function makeScale(view,t,updateLegend=true) {
    const [stops,colors]=palette(view,t);
    const lo=stops[0],hi=stops[stops.length-1],den=hi-lo;
    const parts=colors.map((c,i)=>c+' '+(100*(stops[i]-lo)/den).toFixed(3)+'%');
    if(updateLegend){
    const scale=$('scale');
    scale.style.background='linear-gradient(90deg,'+parts.join(',')+')';
    text('lo',num(lo)); text('hi',num(hi));
    }
    const rgb=colors.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
    const table=new Uint8ClampedArray(4097*3);
    let j=0;
    for(let i=0;i<=4096;i++){
      const q=lo+i/4096*den;
      while(j<stops.length-2 && q>stops[j+1]) j++;
      const ratio=(q-stops[j])/(stops[j+1]-stops[j]);
      for(let k=0;k<3;k++) table[3*i+k]=rgb[j][k]+ratio*(rgb[j+1][k]-rgb[j][k]);
    }
    return {lo,factor:4096/den,table};
  }
  function colorImage(image,values,palette,light=false) {
    const {solid,alpha,weights,basis}=geo, {lo,factor,table}=palette;
    const bytes=image.data;
    for(let i=0;i<alpha.length;i++){
      const k=i*4, a=alpha[i], g=light?Math.min(245,solid[i]*.7+151):solid[i];
      bytes[k+3]=255;
      if(a===0){bytes[k]=g-4;bytes[k+1]=g;bytes[k+2]=g+5;continue;}
      const j=basis[i];
      const v=weights[k]*values[j]+weights[k+1]*values[j+1]+weights[k+2]*values[j+N]+weights[k+3]*values[j+N+1];
      const p=clamp(Math.round((v-lo)*factor),0,4096)*3;
      bytes[k]=a*table[p]+(1-a)*(g-4);
      bytes[k+1]=a*table[p+1]+(1-a)*g;
      bytes[k+2]=a*table[p+2]+(1-a)*(g+5);
    }
  }
  // Use the same FV samples and liquid-only interpolation as in the pore explorer.
  // Each candidate has its own texture. The ring marks the sampled voxel, not a spatial average.
  const slices = new Map();
  window.PM_SECTIONS=Object.freeze({get(index){
    if(![15,16].includes(index)) throw Error('Missing section time');
    if(!slices.has(index)){
      const palette=makeScale('a',index,false);
      const grid=sample(index).r;
      const all=grid.slice(0,4).map(values=>{
        const face=document.createElement('canvas');
        face.width=face.height=SIDE;
        const ctx=face.getContext('2d'),img=ctx.createImageData(SIDE,SIDE);
        colorImage(img,values,palette,true);
        ctx.putImageData(img,0,0);
        ctx.beginPath();ctx.arc(38.5*SCALE,56.5*SCALE,1.68*SCALE,0,Math.PI*2);
        ctx.strokeStyle='#0a2739';ctx.lineWidth=.95*SCALE;ctx.stroke();
        ctx.strokeStyle='white';ctx.lineWidth=.48*SCALE;ctx.stroke();
        return face;
      });
      slices.set(index,all);
    }
    return slices.get(index);
  }});
  // March the zero contour only in grid squares with all four fluid nodes.
  function zeroContour(v) {
    const path=new Path2D();
    for(let z=0;z<N-1;z++) for(let x=0;x<N-1;x++) {
      const k=z*N+x;
      if(!(fluid[k]&&fluid[k+1]&&fluid[k+N+1]&&fluid[k+N]))continue;
      const a=v[k],b=v[k+1],c=v[k+N+1],d=v[k+N];
      if(Math.min(a,b,c,d)>0 || Math.max(a,b,c,d)<0)continue;
      const points=[];
      if((a>=0)!==(b>=0))points.push([a/(a-b),0]);
      if((b>=0)!==(c>=0))points.push([1,b/(b-c)]);
      if((c>=0)!==(d>=0))points.push([d/(d-c),1]);
      if((d>=0)!==(a>=0))points.push([0,a/(a-d)]);
      if(points.length===4 && a*c-b*d<0)points.push(points.shift());
      for(let j=0;j+1<points.length;j+=2){
        path.moveTo(SCALE*(x+.5+points[j][0]),SCALE*(z+.5+points[j][1]));
        path.lineTo(SCALE*(x+.5+points[j+1][0]),SCALE*(z+.5+points[j+1][1]));
      }
    }
    return path;
  }

  const example=56*N+38, exampleT=16;
  const roi={x:35,z:50,w:27,h:14,cell:32};
  
  const inside=i=>i%N>=roi.x && i%N<roi.x+roi.w &&
    Math.floor(i/N)>=roi.z && Math.floor(i/N)<roi.z+roi.h;
  const local=valid.filter(inside);
  const units=$('scale').closest('.legend').lastElementChild;
  const solid=lab.querySelector('.figure-note .solid');
  let roiNote=$('roi-note');
  if(!roiNote){
    roiNote=document.createElement('div');
    roiNote.id='roi-note';
    lab.querySelector('.figure-note').before(roiNote);
  }
  let picked=example, t=exampleT, view='sign', timer=null, painted='', leftRegion=false;
  const contours=[null,null];
  
  const night='#132935',day='#fffdf7';
  const isEffect=()=>view==='diff'||view==='sign';
  const bySchedule=()=>view==='h0'||view==='h1';
  const labels=[...lab.querySelectorAll('.paired figcaption')];
  const oldTitles=labels.map(x=>x.innerHTML);
  function fieldIndex(i) { return isEffect()?4+i : bySchedule()?(view==='h0'?0:2)+i:2*i+(view==='a'?0:1); }
  function syncCanvas() {
    const zoom=view==='sign';
    const w=zoom?roi.w*roi.cell:SIDE,h=zoom?roi.h*roi.cell:SIDE;
    lab.classList.toggle('is-sign',zoom);
    for(const c of canvases){
      if(c.width!==w || c.height!==h){c.width=w;c.height=h;painted='';}
    }
    if(solid)solid.style.backgroundColor='#5c6368';
    if(units!==$('hi'))units.hidden=false;
  }
  function describeMap(changes){
    const prefix=leftRegion?T('所选孔位在局部以外，已切回全图。','The selected pore is outside the crop. Now showing the full slice. '):'';
    if(view==='sign'){
      const n=changes.filter(inside).length;
      roiNote.textContent='x 35–61 · z 50–63　'+T(
        '当前局部有 '+n+' 个位置的结果反转。黑线表示 A 和 B 浓度相同，剖线沿虚线取样。',
        'The effect changes sign at '+n+' sites in this crop. Solid curves mark A = B. Dashed lines trace the profile.');
    } else if(view==='diff') {
      roiNote.textContent=prefix+T('全切面。黑线表示 A 与 B 浓度相等，色标按帧调整。',
        'Full slice. Black lines mark A = B. The color range changes with time.');
    } else {
      if(bySchedule()){
        roiNote.textContent=T('保持早期电流相同，左图为正序 A，右图为倒序 B。浓度使用同一固定色标。','Same history. Left: original order A. Right: reversed order B. Both use a fixed scale.');
        return;
      }
      roiNote.textContent=T('左图早期电流渐强，右图渐弱。两图用同一色标。','Full slice. Both histories use the same fixed concentration scale.');
    }
  }
  const zoomFrames = canvases.map(()=>document.createElement('canvas'));
  function paintSigns(){
    const {r}=sample(t), cell=roi.cell;
    const W=roi.w*cell,H=roi.h*cell;
    if(painted!=='sign-'+t){
      const scale=makeScale(view,t);
      for(let h=0;h<2;h++){
        const v=r[4+h],buf=zoomFrames[h];
        if(buf.width!==SIDE){buf.width=SIDE;buf.height=SIDE}
        colorImage(imgs[h],v,scale);
        buf.getContext('2d').putImageData(imgs[h],0,0);
        contours[h]=zeroContour(v);
      }
      painted='sign-'+t;
    }
    for(let h=0;h<2;h++){
      const c=contexts[h], k=clamp(W/(canvases[h].clientWidth||320),1,7);
      c.save();
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      c.drawImage(zoomFrames[h],roi.x*SCALE,roi.z*SCALE,roi.w*SCALE,roi.h*SCALE,0,0,W,H);
      c.save();
      c.scale(cell/SCALE,cell/SCALE);c.translate(-roi.x*SCALE,-roi.z*SCALE);
      c.lineJoin='round';c.lineCap='round';
      c.strokeStyle='rgba(255,255,255,.84)';c.lineWidth=2.6*k*SCALE/cell;c.stroke(contours[h]);
      c.strokeStyle='#142e43';c.lineWidth=1.15*k*SCALE/cell;c.stroke(contours[h]);
      c.restore();
      const x=(picked%N-roi.x+.5)*cell,y=(Math.floor(picked/N)-roi.z+.5)*cell;
      const z=Math.floor(picked/N);
      c.beginPath();
      for(let p=0;p<roi.w;p++){
        if(!fluid[z*N+roi.x+p])continue;
        c.moveTo(p*cell,y);c.lineTo((p+1)*cell,y);
      }
      c.setLineDash([.55*cell,.45*cell]); c.lineDashOffset=-.2*cell;
      c.strokeStyle='rgba(255,255,255,.94)';c.lineWidth=2.25*k;c.stroke();
      c.strokeStyle='#183345';c.lineWidth=1.2*k;c.stroke();c.setLineDash([]);
      const radius=clamp(5.6*k,11,19);
      c.beginPath();c.arc(x,y,radius,0,Math.PI*2);
      c.strokeStyle='#fff';c.lineWidth=3.5*k;c.stroke();
      c.strokeStyle='#0b293c';c.lineWidth=1.6*k;c.stroke();
      c.beginPath();c.arc(x,y,1.65*k,0,Math.PI*2);c.fillStyle='#0b293c';c.fill();
      c.restore();
    }
  }
  function profile(){
    const holder=$('line-profile');
    if(!holder || view!=='sign')return;
    const z=Math.floor(picked/N),x=picked%N;
    const row=local.filter(i=>Math.floor(i/N)===z);
    const {r}=sample(t),vs=[r[4],r[5]];
    const narrow=holder.clientWidth<440;
    const W=narrow?353:610, H=narrow?147:147,L=narrow?48:57, R=W-14, top=14, bot=H-27;
    const xx=i=>L+(i-roi.x)/(roi.w-1)*(R-L);
    const bound=rangeEnd(Math.max(.0000001,...row.flatMap(i=>vs.map(v=>Math.abs(v[i])))));
    const yy=v=>top+(1-v/bound)*.5*(bot-top);
    const color=['#3D5C94','#805C94'];
    const unit=T('浓度差','Effect')+' A − B (mmol/L)';
    const svg=[];
    const text=(a,b,value,anchor='middle',c='#536974')=>svg.push('<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'" fill="'+c+'">'+value+'</text>');
    const line=(a,b,d,e,stroke,dash='none')=>svg.push('<line x1="'+a+'" x2="'+d+'" y1="'+b+'" y2="'+e+'" stroke="'+stroke+'" stroke-dasharray="'+dash+'"/>');
    for(let u=roi.x;u<roi.x+roi.w;u++){
      if(!fluid[z*N+u])svg.push('<rect x="'+xx(Math.max(roi.x,u-.5))+'" width="'+(xx(Math.min(roi.x+roi.w-1,u+.5))-xx(Math.max(roi.x,u-.5))+.2)+'" y="'+top+'" height="'+(bot-top)+'" fill="#e8edf0"/>');
    }
    for(const v of [bound,0,-bound]){
      line(L,yy(v),R,yy(v),v===0?'#778993':'#d7e0e3');
      text(L-9,yy(v)+4,num(v),'end');
    }
    let ticks=[35,40,45,50,55,61].filter(v=>Math.abs(x-v)>(narrow?2:1));
    for(const v of ticks)text(xx(v),bot+20,v);
    line(xx(x),top,xx(x),bot,'#354554','4 3');text(xx(x),bot+20,x,'middle','#0b3746');
    for(const [h,v] of vs.entries()){
      let d='',prev=-3;
      for(const i of row){
        const u=i%N;
        const px=xx(u),py=yy(v[i]);
        d+=(prev===u-1?'L':'M')+px.toFixed(1)+' '+py.toFixed(2);
        svg.push('<circle cx="'+px+'" cy="'+py+'" r="1.7" fill="'+color[h]+'"/>');
        prev=u;
      }
      svg.push('<path d="'+d+'" fill="none" stroke="'+color[h]+'" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/>');
      svg.push('<circle cx="'+xx(x)+'" cy="'+yy(v[picked])+'" r="4.1" fill="'+color[h]+'" stroke="#fff" stroke-width="1.5"/>');
    }
    $('line-title').textContent=unit+' · z = '+z;
    holder.setAttribute('viewBox','0 0 '+W+' '+H);
    holder.setAttribute('aria-label',unit+', x='+x+', z='+z+', H₀ '+signed(vs[0][picked])+', H₁ '+signed(vs[1][picked]));
    holder.innerHTML=svg.join('');
    holder.onclick=e=>{
      const b=holder.getBoundingClientRect(),u=(e.clientX-b.left)/b.width*W;
      if(u<L-3||u>R+3)return;
      const col=roi.x+(u-L)/(R-L)*(roi.w-1);
      picked=row.reduce((a,i)=>Math.abs(i%N-col)<Math.abs(a%N-col)?i:a);
      stop();update();
    };
  }
  function paint() {
    if(view==='sign'){paintSigns();profile();return;}
    if(painted!==view+'-'+t) {
      const {r}=sample(t), palette=makeScale(view,t);
      for(let h=0;h<2;h++){
        const v=r[fieldIndex(h)];
        colorImage(imgs[h],v,palette);
        contours[h]=view==='diff'?zeroContour(v):null;
      }
      painted=view+'-'+t;
    }
    const x=(picked%N+.5)*SCALE, y=(Math.floor(picked/N)+.5)*SCALE;
    for(let h=0;h<2;h++) {
      const c=contexts[h];
      c.putImageData(imgs[h],0,0);
      const k=clamp(SIDE/(canvases[h].clientWidth||300),1,3.25);
      c.save();c.lineCap='round';c.lineJoin='round';
      if(contours[h]) {
        c.lineWidth=2.15*k;c.strokeStyle='rgba(255,253,247,.86)';c.stroke(contours[h]);
        c.lineWidth=.83*k;c.strokeStyle='rgba(24,46,57,.9)';c.stroke(contours[h]);
      }
      const rad=7.4*k;
      c.beginPath();c.arc(x,y,rad,0,Math.PI*2);
      c.strokeStyle='rgba(12,35,48,.83)';c.lineWidth=4*k;c.stroke();
      c.strokeStyle=day;c.lineWidth=2.3*k;c.stroke();
      c.beginPath();c.arc(x,y,1.6*k,0,Math.PI*2);c.fillStyle=night;c.fill();
      c.strokeStyle=day;c.lineWidth=.95*k;c.stroke();
      c.restore();
    }
  }
  function signed(v){
    if(v===0)return '0.00000';
    const a=Math.abs(v), s=v<0?'−':'+';
    if(a<.000005) return s+a.toExponential(1).replace('e-','e−');
    return s+a.toFixed(5);
  }
  const nextBtn=$('next-probe');
  const nextZh=nextBtn.querySelector('.zh'), nextEn=nextBtn.querySelector('.en');
  const play=$('play'), time=$('time');
  const tabs=Array.from($('view-tabs').querySelectorAll('button[data-view]'));
  function nextSite() {
    for(let i=0;i<nr;i++) {
      const nextT=(t+i)%nr, list=sample(nextT).changes;
      if (list.length) {
        const at=i===0?list.indexOf(picked):-1;
        return [nextT,list[(at+1)%list.length]];
      }
    }
    return [exampleT,example];
  }
  function explain(e0,e1){
    const gap=v=>Math.abs(v).toFixed(5);
    const cn=v=>Number(gap(v))===0?'两种顺序的浓度几乎相同':(v>0?'正序高出 ':'倒序高出 ')+gap(v);
    const en=v=>Number(gap(v))===0?'both readings nearly match':(v>0?'A is higher by ':'B is higher by ')+gap(v);
    return T('早期电流渐强时，'+cn(e0)+'。早期电流渐弱时，'+cn(e1)+'。'+(e0*e1<0?'两次结果正好相反。':''),
      'After rising pulses, '+en(e0)+'. After falling pulses, '+en(e1)+'.'+(e0*e1<0?' The order flips.':''));
  }
  function playLabel(){
    const run=timer!==null;
    play.querySelector('i').className=run?'icon-pause':'icon-play';
    play.querySelector('.zh').textContent=run?'暂停':'播放';
    play.querySelector('.en').textContent=run?'Pause':'Play';
    play.setAttribute('aria-label',run?T('暂停回放','Pause replay'):T('播放仿真','Play simulation'));
  }
  function update(){
    const {r,changes}=sample(t);
    if(view==='sign'&&!inside(picked)){view='diff';leftRegion=true;}
    syncCanvas();
    describeMap(changes);
    const x=picked%N,z=Math.floor(picked/N);
    const e0=r[4][picked],e1=r[5][picked],delta=e0-e1;
    text('coords','x = '+x+'  ·  z = '+z);
    for(let h=0;h<2;h++) {
      text('a'+h,r[2*h][picked].toFixed(5));
      text('b'+h,r[2*h+1][picked].toFixed(5));
      text('d'+h,signed(r[4+h][picked]));
      const hx=bySchedule()?(view==='h0'?'H₀':'H₁'):(h===0?'H₀':'H₁');
      if(bySchedule()){
        labels[h].innerHTML='<b class="by-schedule '+(h?'last':'')+'">'+hx+' · '+(h?'B':'A')+'</b> '+(h?T('倒序','Reversed'):T('正序','Original'));
      }else if(labels[h].querySelector('.by-schedule'))labels[h].innerHTML=oldTitles[h];
      const field=isEffect()?'A − B':bySchedule()?(h?'B':'A'):view.toUpperCase(),v=r[fieldIndex(h)][picked];
      const value=(isEffect()?signed(v):v.toFixed(4));
      text('eff'+h,field+' = '+value);
      canvases[h].setAttribute('aria-label',hx+', x '+x+', z '+z+', '+field+' = '+value+' mmol/L. '+T('按方向键移动孔位。','Move the probe with the arrow keys.'));
    }
    text('delta',signed(delta));
    text('what',explain(e0,e1));
    if(changes.length) {
      nextZh.textContent='下一个反转位置';nextEn.textContent='Next reversal';
    } else {
      const k=nextSite()[0]+1;
      nextZh.textContent='查看第 '+k+' 帧的反转';nextEn.textContent='Sign change at '+k;
    }
    for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.view===view));
    time.value=String(t+1);
    text('frame',(t+1)+' / '+nr);
    $('prev').disabled=t===0;$('next').disabled=t===nr-1;
    const step=t<16?T('第 '+(t+1)+' 段末','End of interval '+(t+1)):T('静置 '+(t-15)+' / 4','Rest '+(t-15)+' / 4');
    const timeLabel=step+'  ·  '+T('归一化时间 ','Normalized time ')+data.times[t].toFixed(4);
    text('stage-time',timeLabel);
    time.setAttribute('aria-valuetext',timeLabel);
    const n=changes.length+' / '+valid.length.toLocaleString('en-US');
    text('count',T('结果相反的点 '+n,n+' sign changes across the slice'));
    playLabel();
    paint();
  }
  function stop(){
    if(timer===null)return;
    clearTimeout(timer);timer=null;playLabel();
  }
  function tick(){
    if(timer===null)return;
    t++;
    if(t===nr-1)stop();
    else timer=setTimeout(tick,t===exampleT?1800:730);
    update();
  }
  play.addEventListener('click',()=>{
    if(timer!==null){stop();return;}
    leftRegion=false;if(t===nr-1)t=0;
    timer=setTimeout(tick,730);
    update();
  });
  function setFrame(v) {stop();leftRegion=false;t=clamp(v,0,nr-1);update();}
  time.addEventListener('input',()=>setFrame(time.valueAsNumber-1));
  $('prev').addEventListener('click',()=>setFrame(t-1));
  $('next').addEventListener('click',()=>setFrame(t+1));
  $('example').addEventListener('click',()=>{stop();picked=example;t=exampleT;view='sign';leftRegion=false;update();});
  $('second-sample').addEventListener('click',()=>{
    stop();picked=example;t=exampleT+1;view='sign';leftRegion=false;update();
    lab.scrollIntoView({block:'start',behavior:'instant'});
    $('example').focus({preventScroll:true});
  });
  function changeSite(){stop();leftRegion=false;[t,picked]=nextSite();update();}
  nextBtn.addEventListener('click',changeSite);
  for(const tab of tabs)tab.addEventListener('click',()=>{
    stop();leftRegion=false;view=tab.dataset.view;
    if(view==='sign'&&!inside(picked))picked=example;
    update();
  });
  lab.addEventListener('pointerdown',e=>{if(!play.contains(e.target))stop();});
  lab.addEventListener('keydown',e=>{if(e.key==='Escape')stop();});
  // Tap selects a voxel, then snaps to the closest fluid center if necessary.
  function nearest(x,z) {
    let best=-1,dist=Infinity;
    for(const i of (view==='sign'?local:valid)) {
      const q=(i%N-x)**2+(Math.floor(i/N)-z)**2;
      if(q<dist){best=i;dist=q;}
    }
    return best;
  }
  function choose(c,event){
    const box=c.getBoundingClientRect();
    const rect=view==='sign'?roi:{x:0,z:0,w:N,h:N};
    const x=rect.x+clamp((event.clientX-box.left)/box.width*rect.w-.5,0,rect.w-1);
    const z=rect.z+clamp((event.clientY-box.top)/box.height*rect.h-.5,0,rect.h-1);
    leftRegion=false;
    const target=nearest(x,z);
    if(target!==picked){picked=target;update();}
  }
  function arrow(dx,dz) {
    const x=picked%N, z=Math.floor(picked/N);
    let best=picked,score=Infinity;
    for(const i of valid) {
      const u=i%N-x,v=Math.floor(i/N)-z;
      const along=u*dx+v*dz, across=u*dz-v*dx;
      if(along<=0)continue;
      const q=along*along+6*across*across;
      if(q<score){best=i;score=q;}
    }
    leftRegion=false;picked=best;update();
  }
  const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]};
  for(const c of canvases) {
    let pointer=null;
    c.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch',drag:false};
      if(c.setPointerCapture)c.setPointerCapture(e.pointerId);
      if(!pointer.touch)choose(c,e);
    });
    c.addEventListener('pointermove',e=>{
      if(!pointer||pointer.id!==e.pointerId)return;
      const x=Math.abs(e.clientX-pointer.x),y=Math.abs(e.clientY-pointer.y);
      if(pointer.touch&&!pointer.drag&&x<Math.max(6,y))return;
      pointer.drag=true;choose(c,e);
    });
    c.addEventListener('pointerup',e=>{
      if(!pointer||pointer.id!==e.pointerId)return;
      if(!pointer.touch||pointer.drag||Math.abs(e.clientY-pointer.y)<8)choose(c,e);
      pointer=null;
    });
    c.addEventListener('pointercancel',()=>{pointer=null;});
    c.addEventListener('lostpointercapture',()=>{pointer=null;});
    c.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey)return;
      if(Object.hasOwn(directions,e.key)){
        e.preventDefault();stop();arrow(...directions[e.key]);
      } else if(e.key==='Enter'||e.key===' '){
        e.preventDefault();changeSite();
      } else if(e.key==='Home'){
        e.preventDefault();stop();picked=example;leftRegion=false;update();
      }
    });
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('pm-probe',ev=>{
    const i=ev.detail;
    if(!Number.isInteger(i)||i<0||i>=N*N||!fluid[i])return;
    stop();picked=i;t=exampleT;view=inside(i)?'sign':'diff';leftRegion=false;update();
  });
  window.addEventListener('pm-language',update);
  if(window.ResizeObserver)new ResizeObserver(()=>paint()).observe(canvases[0]);
  update();
  window.dispatchEvent(new Event('sections-ready'));
})();


