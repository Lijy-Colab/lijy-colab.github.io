// Three linked, zoomable panels. All landscapes in the diagram are schematic.
(() => {
  'use strict';
  const scheme=document.querySelector('#scheme');
  const buttons=[...document.querySelectorAll('#stages button')];
  const ink='#202642', muted='#54627b', purple='#5346a2', orange='#b64626', teal='#117269';
  const hues=[purple,orange,teal];
  let selected=0,zh=false;
  const tr=(en,cn)=>zh?cn:en;
  const label=(x,y,s,size=16,color=ink,weight=540,align='middle')=>
    `<text x="${x}" y="${y}" fill="${color}" text-anchor="${align}" font-size="${size}" font-weight="${weight}">${s}</text>`;
  const rect=(x,y,w,h,fill,r=8,stroke='none')=>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
  const path=(d,col='#8290a5',width=1.7,dash='')=>
    `<path d="${d}" stroke="${col}" stroke-width="${width}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
  const circle=(x,y,r,col)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`;
  const right=(x,y,w)=>path(`M${x} ${y}h${w}m-5-5 5 5-5 5`,muted);
  const down=(x,y,h)=>path(`M${x} ${y}v${h}m-5-5 5 5 5-5`,muted);
  function lake(x,y,w,h,amount=0){
    return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 800 500" preserveAspectRatio="xMidYMid slice" overflow="hidden">
      <image href="../assets/landscape-a.svg" width="800" height="500"/>
      ${amount?'<image href="../assets/landscape-b.svg" opacity="'+amount+'" width="800" height="500"/>':''}
    </svg>`;
  }
  function latent(x,y,tint){
    return `<g transform="translate(${x} ${y}) skewY(-10)">
      ${[14,7,0].map(n=>rect(n,-n*.5,34,49,'white',3,tint)+rect(n,-n*.5,34,49,tint,3)).map((s,i)=>'<g opacity="'+[.4,.67,.9][i]+'">'+s+'</g>').join('')}
      ${[10,20,30,40].map(j=>path('M1 '+j+'h32','#ffffff8c',1)).join('')}
      ${[11,23].map(j=>path('M'+j+' 0v48','#ffffff8c',1)).join('')}</g>`;
  }
  function wedge(x,y,w,h,c,reverse,title){
    const d=reverse?`M0 0L${w} 15V${h-15}L0 ${h}Z`:`M0 15L${w} 0V${h}L0 ${h-15}Z`;
    return `<g transform="translate(${x} ${y})"><path d="${d}" fill="${c}" stroke-linejoin="round" stroke="${c}" stroke-width="5"/>
      ${label(w/2,h/2+7,title,22,'white',620)}</g>`;
  }
  function heading(n,en,cn){
    return circle(30,28,15,hues[n-1])+label(30,33,n,15,'white',660)+label(57,35,tr(en,cn),21,hues[n-1],660,'start');
  }
  function command(){
    const ticks=[0,.30,.55,.80,1];
    return heading(1,'Keep the command','固定编辑指令')+
      rect(12,60,376,178,'#f5f4fc',12)+
      lake(26,102,130,81)+label(91,89,tr('Source image','输入图像'),15,muted)+label(91,211,'x',19)+
      right(164,143,28)+wedge(202,102,64,82,purple,true,'E')+label(234,89,tr('Frozen','冻结'),15,purple,600)+label(234,211,tr('Encoder','编码器'),16)+
      right(278,143,27)+latent(319,123,purple)+label(343,89,tr('Latent','潜变量'),15,muted)+label(340,211,'z',19)+
      down(200,241,24)+label(200,292,tr('One path, multiple strengths','一条路径，多个编辑强度'),18,ink,645)+
      label(200,323,'z + t v',23,purple,620)+
      path('M42 360H358',purple,3)+ticks.map((t,i)=>{
        const x=42+316*t;
        return circle(x,360,8,i===2?orange:purple)+circle(x,360,4,i===2?'#ffdaa5':'white')+label(x,389,['0','0.30','0.55','0.80','1'][i],15,i===2?orange:muted,590);
      }).join('')+rect(12,411,376,47,'#efedf9')+label(200,440,tr('Sample one interior t per update','每步抽取一个内点强度 t'),16,purple,620);
  }
  function training(){
    const branch=(y,isOld)=>{
      const c=isOld?purple:orange;
      return rect(12,y,376,125,isOld?'#f5f4fc':'#fff2e9',12)
        +label(26,y+25,isOld?tr('Old decoder  ·  frozen','旧解码器  ·  冻结'):tr('New decoder  ·  train LoRA only','新解码器  ·  只训练 LoRA'),16,c,630,'start')
        +wedge(31,y+42,55,64,c,false,isOld?'D₀':'D₁')
        +right(96,y+74,26)+lake(132,y+45,88,55,1)+label(238,y+81,'−',24,ink,620)+lake(256,y+45,88,55)
        +label(176,y+118,tr('Edited','编辑后'),13.5,muted)+label(300,y+118,tr('Anchor','编辑前'),13.5,muted);
    };
    return heading(2,'Match the response','对齐编辑响应')+branch(60,true)
      +label(200,214,'R<tspan dy="5" font-size="13">D</tspan><tspan dy="-5">(t) = D(z + t v) − D(z)</tspan>',19,ink,615)
      +branch(230,false)+down(200,360,23)
      +rect(12,390,376,68,'#fff2e9')+label(200,416,tr('Reconstruction + response loss','重建损失 + 响应损失'),17,orange,640)
      +label(200,441,tr('Compare errors at t and 1 per unit strength','比较 t 和 1 处单位强度的误差'),14.5,muted);
  }
  function deployment(){
    return heading(3,'Replay a saved edit','回放保存的编辑')+
      rect(12,60,376,126,'#edf8f6',12)+
      label(200,88,tr('Merge LoRA into the decoder','将 LoRA 合并到新解码器'),16,teal,630)+
      label(74,145,'D₁',25,ink,650)+label(111,144,'+',23,muted)+
      rect(135,118,70,14,'#ec9968',3)+rect(135,136,18,26,'#c95b37',3)+label(179,153,'BA',16,orange,650)+right(226,138,40)+
      wedge(282,108,66,60,teal,false,'D*')+
      down(200,191,21)+label(200,239,tr('Add the response to the source','将响应加回原图'),17,ink,610)+
      label(200,270,'Y(t) = clip(x + R<tspan dy="5" font-size="13">D*</tspan><tspan dy="-5">(t))</tspan>',20,teal,630)+
      [0,.5,1].map((t,i)=>{
        const x=15+125*i;
        return lake(x,295,120,75,t)+label(x+60,391,'t = '+t.toFixed(1),15,muted,540);
      }).join('')+rect(12,411,376,47,'#edf8f6')+
      label(200,440,tr('One decoder for stills and transitions','一套解码器，支持单帧与连续转场'),16,teal,625);
  }
  function show(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
    const notes=[
      tr('The same command goes to both decoders during training. Only the updated decoder is needed for playback. The landscapes illustrate the computation. Select a panel for details.',
         '训练时，新旧解码器接收相同的指令。回放时只需要合并后的新解码器。图中山湖用于示意计算流程，点击任一部分可查看细节。'),
      tr('Freeze the encoder E and reuse the saved direction v. In the RAVDESS experiment each step uses the source at zero, a sampled strength and the endpoint. The diagram shows a draw of 0.55.',
         '冻结编码器 E，沿用保存的编辑方向 v。在 RAVDESS 实验中，每步都解码起点、一个抽取的中间强度和满强度。图中抽到了 0.55。'),
      tr('For each decoder, subtract its reconstruction from its edited output. The largest normalized response error at the two nonzero strengths is trained alongside reconstruction. Old responses can be cached.',
         '对每个解码器，用编辑后的输出减去它自身的重建结果。在两个非零强度中，取较大的归一化响应误差与重建损失一起训练。旧版响应可以提前缓存。'),
      tr('After merging the low-rank update, cache the new decoder’s source reconstruction. Each new slider position costs one additional decode. Add the change to the original image and clip the result to the RGB range.',
         '合并低秩更新后，先缓存新解码器对原图的重建。滑块每到一个新位置，只需要再解码一次。将变化量加回原图，并把结果限制在 RGB 的取值范围内。')
    ];
    scheme.classList.toggle('detail',!!selected);
    scheme.innerHTML=[command,training,deployment].map((fn,i)=>{
      if(selected && selected!==i+1)return '';
      const name=buttons[i+1].textContent;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 475" aria-label="${name}" role="${selected?'img':'button'}" ${selected?'':'tabindex="0"'}><title>${name}</title>${fn()}</svg>`;
    }).join('');
    document.querySelector('#model-note').textContent=notes[selected];
    if(!selected) [...scheme.children].forEach((svg,i)=>{
      const open=()=>{buttons[i+1].click();buttons[i+1].focus({preventScroll:true});document.querySelector('#model').scrollIntoView()};
      svg.addEventListener('click',open);
      svg.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open()}});
    });
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>{selected=i;show()}));
  function localize(){zh=document.documentElement.lang==='zh-Hans';show()}
  document.addEventListener('slider-language',localize);
  document.getElementById('zoom').addEventListener('click',()=>{
    const modal=document.getElementById('viewer');
    modal.classList.add('diagram-modal');
    document.querySelector('#viewer-title').textContent=tr('Model architecture','模型结构')+' · '+buttons[selected].textContent;
    const body=modal.querySelector('.full-pair');
    body.replaceChildren(...[...scheme.children].map(svg=>{
      const copy=svg.cloneNode(true);copy.removeAttribute('tabindex');copy.setAttribute('role','img');return copy;
    }));
    modal.showModal();
  });
  localize();
})();
