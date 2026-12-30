/* τ-EchoWM, an infinite electrode web. Orthographic studio camera.
 * World units are frame heights. x is right, y is down, z is toward the lens.
 * The winding is an illustration, independent of the CT and finite-volume data. */
(() => {
  'use strict';
  let canvas = document.getElementById('foil');
  if (!canvas) return;
  const container = canvas.parentElement;
  const motion = document.getElementById('foil-motion');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const movie = document.getElementById('cinema');
  const TWO_PI = 2 * Math.PI;
  const {sin, cos, sqrt, max, min, PI} = Math;
  const unit = v => max(0,min(1,v));
  function smooth(x) {x=unit(x);return x*x*(3-2*x)}
  const vertex = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 origin;
  layout(location = 1) in vec3 across;
  layout(location = 2) in vec3 along;
  layout(location = 3) in vec3 torsion;
  layout(location = 4) in vec2 uv;
  uniform float aspect;
  out vec3 P;
  out vec3 N;
  out vec2 web;


  void main(){
    P=origin+across*uv.y;
    vec3 T=normalize(along+torsion*uv.y);
    N=normalize(cross(across,T));
    web=uv;
    gl_Position=vec4(2.*P.x/aspect-1.,1.-2.*P.y,-.25*P.z,1.);
  }`;

  const fragment = `#version 300 es
  precision highp float;
  in vec3 P;
  in vec3 N;
  in vec2 web;

  uniform sampler2D pattern;
  uniform vec4 track;
  uniform vec2 rotation;
  uniform float kind;

  out vec4 color;
  const float TAU=6.283185307;
  const vec3 foil=vec3(.87,.554,.435);
  const vec3 graphite=vec3(.235,.304,.409);
  const vec3 silver=vec3(.788,.833,.91);
  const vec3 rose=vec3(.808,.442,.307);
  const vec3 pearl=vec3(.99,.958,.922);
  const vec3 sky=vec3(.695,.848,.993);
  float sat(float x) {return clamp(x,0.,1.);}

  float band(float x,float mid,float w){float t=(x-mid)/w;return 1./(1.+t*t);}
  // The square-cut face of the roll. Winding phase is continuous across atan's seam.
  vec3 rim(){
    float a=web.x, r=web.y;
    vec2 radial=vec2(sin(a),-cos(a));
    vec2 unitR=mat2(rotation.x,-rotation.y,rotation.y,rotation.x)*radial;
    float theta=atan(unitR.x,-unitR.y)/TAU;
    float rings=6.83;
    float dr=max(.0001,fwidth(r)*rings);
    vec2 q=unitR*(.20+r*.268);
    float grain=texture(pattern,q*1.37).g-.5;
    float uneven= .034*sin(3.*a-atan(rotation.y,rotation.x)*3.+.8*r)
                 +.015*sin(7.*a-atan(rotation.y,rotation.x)*7.+r*7.);
    float pitch=r*rings-theta+uneven+.012*grain+.163*sin(1.73*TAU*r+unitR.x+unitR.y);
    pitch+=.086*cos(3.1*TAU*r-2.24*unitR.x+.94*unitR.y)+.18*r*(r-1.);
    float w=min(.125,max(.009,.46*dr));
    float x=fract(pitch);
    float conv=smoothstep(.205-w,.205+w,x);
    vec3 tint=mix(foil,graphite,conv);
    tint=mix(tint,silver,smoothstep(.545-w,.545+w,x));
    tint=mix(tint,rose,smoothstep(.794-w,.794+w,x));
    float lip=min(abs(x-.205),min(abs(x-.545),min(abs(x-.794),abs(x-1.))));
    lip=min(x,lip);
    float bevel=1.-smoothstep(.0,.098+dr,lip);
    float slit=1.-smoothstep(.0,.023+dr*.36,lip);
    float light=.33+.59*sat(-radial.y+.33*radial.x);
    float sheen=band(radial.x,.57,.22)+band(radial.x,-.58,.29);
    float streak=.87*band(unitR.x+.26*r,.78,.07)+1.0*band(unitR.x-.23*r,-.78,.095);
    float side=sin(TAU*pitch*3.+.8);
    vec3 edge=mix(tint,vec3(1.),.056+.09*side)*(.58+.38*light);
    edge*=1.-.29*bevel-.52*slit;
    float cut=sin(TAU*pitch+1.2*unitR.x+.8*unitR.y);
    float trimLight=sat(radial.x-.35*radial.y)*band(side,.93,.28);
    edge+=pearl*(.175*sheen+.168*streak+.096*side+.19*trimLight)*(.46+.54*light);
    edge*=.79+.19*cut+.13*sat(-radial.y+.33*radial.x);
    edge+=pearl*(.19+.58*sheen)*(1.-smoothstep(.0,.035+dr,abs(x-.173)));
    edge+=foil*(.41+.33*sheen)*(1.-smoothstep(.0,.052+dr,abs(x-.88)));
    edge+=.166*pearl*(1.-smoothstep(.0,.083+dr,abs(x-.10)));
    edge+=.13*pearl*(1.-smoothstep(.0,.1+dr,abs(x-.58)));
    edge+=.078*grain;
    edge+=.22*sky*band(x-.022*unitR.x,.49,.073);
    edge*=.8+.2*smoothstep(.1,.36,r);
    edge+=.075*pearl*band(r,.84,.29);
    edge+=foil*.099*band(unitR.y+.084*r,.47,.07);
    edge*=.75+.25*smoothstep(-.02,.13,r);
    float soften=smoothstep(.10,.4,dr);
    edge=mix(edge,mix(foil,silver,.46)*(.83+.17*light),.44*soften);
    float trim=smoothstep(.967,.99,r);
    edge=mix(edge,foil*(.65+.3*light)+pearl*.32*sheen,trim);
    edge+=(.25*band(r,.991,.006)+.35*band(r,.006,.01))*pearl;
    float lipPhase=fract(theta+.38);
    float fold=.111*lipPhase;
    // The cut end of the separator follows the rotation of the inner turn.
    float tip=1.-smoothstep(fold-.004,fold+.004,r);
    vec3 interior=mix(vec3(.284,.188,.15),vec3(.855,.744,.681),.29+.32*radial.y+.19*radial.x);
    edge=mix(edge,interior,tip);
    edge=mix(edge,pearl*(.71+.24*light)+.15*streak,
        smoothstep(-.031,-.024,r-fold)*(1.-smoothstep(-.013,-.006,r-fold)));
    edge+=pearl*.173*band(r-fold,-.014,.0065);
    return edge;
  }
  vec3 sheet(){
    vec3 n=normalize(N);
    n*=n.z<0.?-1.:1.;
    float run=web.x, across=web.y;
    float shift=kind*.1732;
    // Mip-filtered anisotropic grain in advected material coordinates.
    float thread=texture(pattern,vec2(run*.86-track.x,across*5.27+shift)).r-.5;
    float brush=texture(pattern,vec2(run*2.73-track.y,across*1.35+shift)).g-.5;
    float cloud=texture(pattern,vec2(run*.173-track.z,across*.09+shift)).b-.5;
    // Elongated softboxes in a studio, reflected in brushed metal. Their shapes
    // follow the surface normal, whereas the fine striations travel with the web.
    const vec3 apricot=vec3(1.,.78,.62);
    const vec3 cold=vec3(.68,.78,.98);
    vec3 base=kind<.5?vec3(.779,.431,.336):kind<1.5?vec3(.143,.19,.29):kind<2.5?vec3(.715,.738,.81):vec3(.758,.393,.265);
    float metal=kind<.5||kind>2.5?1.:0.;
    float graph=kind==1.?1.:0.;
    float grain=thread*.139+brush*.127+cloud*.047;
    vec3 lamp=mix(cold,apricot,metal);
    vec3 r=reflect(vec3(0.,0.,-1.),n);
    float bias=grain*.087;
    float x=n.x+.205*n.z+.11*across+.03*P.y+bias;
    float l=band(x,.476,.099);
    float h=band(x,-.247,.095);
    float silverLine=band(x,.443,.032);
    float broad=band(x,.23,.23);
    float soft=band(n.z-.18*n.x-.07*across+bias,.70,.127);
    float edgeGlint=band(n.x+.55*n.z+.25*across+bias,-.01,.078);
    float dark=band(n.z-.29*n.x,.36,.115);
    float rough=band(n.x+.55*n.z-.1*across,.74,.19);
    // A shallow ripple in the rolled finish moves in phase with the brushed grain.
    float feed=TAU*(run*.754-track.w);
    float striation=cos(feed+.18*across+.13*shift);
    float belt=.14*band(striation-.15*across,.50,.31)-.097*striation;
    float window=.327*l+.414*h+.078*silverLine+.10*broad+.121*soft+.206*edgeGlint+belt;
    float highlight=window*(1.-.39*graph);
    float value=.78+.14*sat(-n.y)-.33*dark-.17*rough-.089*across;
    vec3 col=base*value + mix(lamp,pearl,.32)*highlight;
    col+=grain*(.64+highlight*1.9-.30*graph)*vec3(1.,.95,.96);
    col+=metal*sky*(.068+.135*sat(-r.x))*across;
    float Fresnel=pow(1.-sat(n.z),3.);
    col+=mix(sky,pearl,metal)*(.116-.06*graph)*Fresnel;
    float shade=smoothstep(0.,.78,across);
    if(kind>.5&&kind<3.5)col*=1.-.55*shade;
    if(kind>.5&&kind<3.5)col*=.82+.18*exp(-7.*across);
    if(kind<.5)col*=1.-.48*smoothstep(.02,.85,n.y);
    float edge=min(across,1.-across);
    float footprint=max(fwidth(across),.00001);
    float wire=(1.-smoothstep(0.,.009+footprint,edge));
    col+=wire*lamp*.375+.072*pearl*band(across,.021,.015);
    if(kind>3.5){
      col=mix(vec3(.32,.208,.151),vec3(.93,.799,.69),.22+.68*sat(-n.y-.65*n.x));
      col*=.22+.78*exp(-5.1*across);
      col+=.046*apricot*band(n.y-.1*across,.82,.065);
      col+=wire*.3*apricot;
    }
    return col;
  }
  void main() {
    vec3 value=kind<-.5?rim():sheet();
    color=vec4(clamp(value,0.,1.),1.);
  }`;

  // The texture is brushed along the feed direction. It is generated once.
  function weave(gl){
    const n=256, pix=new Uint8Array(n*n*4);
    let code=14473;
    function rnd(){ code=Math.imul(code,1664525)+1013904223|0;return code>>>24 }
    for(let i=0;i<n*n;i++){pix[i*4]=rnd();pix[i*4+1]=rnd();pix[i*4+2]=rnd();pix[i*4+3]=255}
    const scratch=new Uint8Array(pix.length);
    function pass(c,step){
      for(let i=0;i<n*n;i++){
        const j=i*4+c, a=((i+step)&65535)*4+c,b=((i-step)&65535)*4+c;
        scratch[j]=min(255,max(0,Math.round(128+1.4*(.5*pix[j]+.25*(pix[a]+pix[b])-128))));
      }
      for(let i=c;i<pix.length;i+=4)pix[i]=scratch[i]
    }
    for(let i=1;i<=4;i*=2)pass(0,i);
    for(let i=1;i<=8;i*=2){pass(2,i);pass(2,256*i)}
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pix);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  }

  const segments=196;
  const points=new Float64Array((segments+1)*7);
  function point(i,x,y,z,dx,dy,dz,s){
    const p=i*7;
    points[p]=x;points[p+1]=y;points[p+2]=z;
    points[p+3]=dx;points[p+4]=dy;points[p+5]=dz;
    points[p+6]=s
  }
  function webGLBackend(gl){
    function fract(x){return x-Math.floor(x)}
    const shaderProgram=gl.createProgram();
    function attach(stage,source){
      const s=gl.createShader(stage);
      gl.shaderSource(s,source);gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(shaderProgram,s);gl.deleteShader(s)
    }
    attach(gl.VERTEX_SHADER,vertex);attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(shaderProgram);
    if(!gl.getProgramParameter(shaderProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(shaderProgram));
    gl.useProgram(shaderProgram);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    const loc=k=>gl.getUniformLocation(shaderProgram,k);
    const material=loc('kind'), rotation=loc('rotation'), drift=loc('track'), viewport=loc('aspect');
    weave(gl);
    // A ruled strip is specified by its near edge, extrusion and their tangents.
    const F=14,lanes=8;
    const stream=new Float32Array((segments+1)*(lanes+1)*F);
    const triangles=new Uint16Array(segments*lanes*6);
    let k=0;
    for(let i=0;i<segments;i++)for(let j=0;j<lanes;j++){
      const left=i*(lanes+1)+j,right=left+lanes+1;
      triangles.set([left,right,left+1,right,right+1,left+1],k);k+=6
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles,gl.STATIC_DRAW);
    const data=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,data);
    gl.bufferData(gl.ARRAY_BUFFER,stream.byteLength,gl.DYNAMIC_DRAW);
    for(let a=0;a<5;a++){
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a,a===4?2:3,gl.FLOAT,false,F*4,a*12)
    }
    function draw(kind,n){
      let p=0;
      for(let i=0;i<=n;i++){
        const a=max(0,i-1)*7,b=min(n,i+1)*7,c=i*7;
        for(let j=0;j<=lanes;j++){
          for(let q=0;q<6;q++)stream[p++]=points[c+q];
          for(let q=0;q<6;q++)stream[p++]=points[b+q]-points[a+q];
          stream[p++]=points[c+6];stream[p++]=j/lanes;
        }
      }
      gl.uniform1f(material,kind);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,stream,0,p);
      gl.drawElements(gl.TRIANGLES,n*lanes*6,gl.UNSIGNED_SHORT,0)
    }
    function prepare({aspect,turn,distance}){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(viewport,aspect);
      gl.uniform2f(rotation,cos(turn),sin(turn));
      gl.uniform4f(drift,fract(distance*.86),fract(distance*2.73),fract(distance*.173),fract(distance*.754));
    }
    return {prepare,surface:draw}
  }

  // Lightweight renderer for browsers without WebGL2. Project the same moving
  // surface edges and shade the strips using a few travelling bands of light.
  function canvasBackend(ctx){
    function ramp(x,y,u,v,colors){
      const tone=ctx.createLinearGradient(x,y,u,v);
      colors.forEach((c,i)=>tone.addColorStop(i/(colors.length-1),c));
      return tone
    }
    const palettes=[
      ['#844537','#d88769','#ffe6d3'],
      ['#122231','#394964','#92accb'],
      ['#7f8498','#c6cdda','#fbfdff'],
      ['#7b3b2b','#cf785a','#fad1ae']
    ].map(set=>set.map(hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16))));
    function tint(palette,v){
      const a=palette[1], b=palette[v<0?0:2];
      const mix=unit(Math.abs(v));
      return 'rgb('+a.map((c,i)=>Math.round(c+(b[i]-c)*mix)).join(',')+')'
    }
    function prepare(g){
      const {ox,oy,h,R,width,tilt,f}=g;
      const H=canvas.height,reach=width*f;
      ctx.setTransform(H,0,0,H,0,0);
      ctx.clearRect(0,0,g.aspect,1);
      ctx.save();ctx.translate(ox,oy);ctx.rotate(-tilt);
      ctx.fillStyle=ramp(0,-R,0,R,['#cc927e','#ffdec9','#c8795d','#774334','#a9654b','#6d4239']);
      ctx.beginPath();ctx.moveTo(0,-R);
      ctx.ellipse(reach,0,h*R,R,0,-PI/2,PI/2);ctx.lineTo(0,R);ctx.fill();ctx.restore()
    }
    function cap({ox,oy,h,R,hub,tilt,turn}){
      ctx.save();ctx.translate(ox,oy);ctx.rotate(-tilt);ctx.scale(h,1);
      ctx.fillStyle=ramp(0,-hub,0,hub,['#382723','#946448','#ebcbaa']);
      ctx.beginPath();ctx.arc(0,0,R,0,TWO_PI);ctx.fill();ctx.clip();
      ctx.save();ctx.rotate(turn);
      const step=(R-hub)/6.83;
      const path=new Path2D();
      for(let j=0;j<=760;j++){
        const a=j*TWO_PI/96-2.34,r=hub+j*step/96;
        path.lineTo(r*cos(a),r*sin(a))
      }
      for(const [w,c] of [[1.04,'#e19575'],[.83,'#653b2c'],[.715,'#ede4df'],[.46,'#667288'],[.33,'#253344'],[.065,'#535f73']]){
        ctx.strokeStyle=c;ctx.lineWidth=w*step;ctx.stroke(path)
      }
      ctx.restore();
      ctx.fillStyle=ramp(-R*.6,-R,R*.6,R,['#3d1e1566','#fff3eab8','#ffe6da12','#0b1a2e33','#c29b814a']);
      ctx.fillRect(-R,-R,2*R,2*R);
      ctx.strokeStyle='#f1b592';ctx.lineWidth=.007;
      ctx.beginPath();ctx.arc(0,0,R,0,TWO_PI);ctx.stroke();ctx.restore()
    }
    function surface(kind,n,g){
      const path=new Path2D();
      const stops=ctx.createLinearGradient(0,.2,g.aspect,.02);
      const pal=palettes[kind];
      for(let j=0;j<=n;j++){
        const i=j*7,x=points[i],y=points[i+1],l=points[i+6]-g.distance;
        path.lineTo(x,y);
        if(j%3===0||j===n){
          const v=sin(l*5.47+kind*.62+.35*sin(4.29*l))+.43*sin(10.11*l-.8);
          stops.addColorStop(unit((x-.1*y)/g.aspect),tint(pal,.48*v+.36*max(0,v-.61)**2+.29*sin(18.4*l+kind*.3)))
        }
      }
      for(let i=n*7;i>=0;i-=7)path.lineTo(points[i]+points[i+3],points[i+1]+points[i+4]);
      path.closePath();
      ctx.fillStyle=stops;ctx.fill(path);
      ctx.strokeStyle='#fff3e4a3';ctx.lineWidth=.0018;ctx.stroke(path)
    }
    return {prepare,surface,cap};
  }

  function renderer(gl){
    const backend=gl?webGLBackend(gl):canvasBackend(canvas.getContext("2d"));
    function blend(a,b,u){return a+(b-a)*u}
    function cubic(a,b,c,d,u){
      let v=1-u;return v*v*v*a+3*v*v*u*b+3*v*u*u*c+u*u*u*d
    }
    // The roll is a constant-radius supply of web. Its drive and the moving
    // material use the same accumulated length. Nothing restarts at one turn.
    return function frame(feed){
      const aspect=canvas.width/canvas.height;
      const compact=smooth((1.99-aspect)/.93);
      const R=.348-.075*compact, hub=.175*R;
      const ox=min(aspect*.069,.17)-.008*compact, oy=.584+.011*compact;
      const scale=R/.355;
      const tilt=.238, h=.615, f=sqrt(1-h*h), C=cos(tilt),S=sin(tilt);
      const width=.457*scale;
      const qx=width*f*C,qy=-width*f*S,qz=-width*h;
      const turn=feed/.348, distance=turn*R;
      const g={ox,oy,h,R,hub,width,tilt,f,turn,distance,aspect};
      backend.prepare(g);
      function ring(radius,face,kind){
        for(let i=0;i<=segments;i++){
          const a=TWO_PI*(i/segments-.5);
          const x=h*C*sin(a)-S*cos(a),y=-h*S*sin(a)-C*cos(a),z=f*sin(a);
          const dr=R-hub;
          point(i,ox+x*radius,oy+y*radius,z*radius,face?dr*x:qx,face?dr*y:qy,face?dr*z:qz,face?a:R*a)
        }
        backend.surface(kind,segments,g)
      }
      if(gl){ring(hub,false,4);ring(hub,true,-1)}
      const skin=.0078*scale;
      // Each sheet is tangent to its winding. The outer copper turns away first.
      for(let layer=0;layer<4;layer++){
        const i=gl?layer:3-layer;
        const r=R-i*skin, release=.768+.148*compact+.036*i;
        const m=aspect*(.505+.072*compact);
        const dx=sin(release)*h*C-cos(release)*S,dy=-sin(release)*h*S-cos(release)*C;
        const sx=ox+dx*r,sy=oy+dy*r,sz=f*sin(release)*r;
        const tx=h*C*cos(release)+S*sin(release),ty=-h*S*cos(release)+C*sin(release);
        const span=m-sx;
        const slope=ty/tx;
        const len=span/3;

        const yM=.853+i*.062-.026*compact;
        const taper=.41*compact;
        if(gl){
          const nArc=i===0?144:24;
          for(let j=0;j<=nArc;j++){
            const a=release-((nArc-j)/nArc)*(i===0?TWO_PI:.31);
            const x=h*C*sin(a)-S*cos(a),y=-h*S*sin(a)-C*cos(a);
            point(j,ox+r*x,oy+r*y,r*f*sin(a),qx,qy,qz,R*a);
          }
          backend.surface(i,nArc,g);
        }
        const n1=86,n2=segments-n1;
        let lastX=sx,lastY=sy,lastZ=sz,length=R*release;
        let lastTX=qx/-qz,lastTY=qy/-qz;
        for(let j=0;j<=segments;j++){
          const u=min(1,j/n1);
          const t=max(0,(j-n1)/n2);
          let x=sx+u*span+t*(aspect-m+.1);
          const d=x-sx;
          const rise=smooth((x-m)/(aspect-m));
          const guide=smooth(d/span);
          const bend=smooth((d/span+.001)/1.28);
          const flex=smooth((d/span-.07)/.92);
          // A tangent release, followed by elastic waves propagating down the web.
          const s=x-ox;
          const p=sin(4.12*s-4.03*distance+.39*sin(1.47*s-1.08*distance)+.61);
          const a=sin(7.57*s-6.41*distance+.64*i+.45*sin(3.14*s-1.77*distance));
          const b=sin(11.66*s-10.13*distance+.26*i+.6);
          const roll=sin(5.93*s-5.29*distance+.26*i+.35*sin(2.31*s-.94*distance));
          const wave=(.051*p+.026*a+.010*b)*(1.-taper*.56);
          let y=cubic(sy,sy+len*slope,yM,yM,u)
                -rise*(.259-.038*i)+flex*wave;
          const wx=blend(qx,width*(.053+.066*roll-.067*compact),bend);
          const wy=blend(qy,-width*(.292+.044*roll+.156*rise+.041*p+.026*compact),guide);
          const wz=-sqrt(max(.001,width*width-wx*wx-wy*wy));
          // Enforce an orthogonal feed direction and an inextensible transverse
          // span. Integrate along the near edge, including depth, for the grain.
          const tx=wx/-wz,ty=wy/-wz;
          const dz=.5*((tx+lastTX)*(x-lastX)+(ty+lastTY)*(y-lastY));
          const z=lastZ+dz;
          length+=sqrt((x-lastX)**2+(y-lastY)**2+dz*dz);
          point(j,x,y,z,wx,wy,wz,length);
          lastX=x;lastY=y;lastZ=z;lastTX=tx;lastTY=ty;
        }
        backend.surface(i,segments,g)
      }
      if(!gl)backend.cap(g);
    }
  }

  let gl, paint, clock=0, last=null, id=0;
  let onscreen=false, paused=media.matches;
  let frameMS=1000/30;
  function tick(now){
    id=0;
    if(last===null || now-last>=frameMS-1.25){
      if(last!==null)clock+=Math.min(now-last,100)*.001;
      last=now;
      paint(.095*clock);
    }
    id=requestAnimationFrame(tick)
  }
  function run(){
    const active=onscreen&&!paused&&!document.hidden&&!movie.open&&paint;
    if(!active){cancelAnimationFrame(id);last=null;id=0}
    else if(!id)id=requestAnimationFrame(tick);
  }
  function label(){
    const en=document.documentElement.lang==='en';
    const title=paused?(en?'Play background motion':'播放背景动画'):(en?'Pause background motion':'暂停背景动画');
    motion.dataset.motion=paused?'pause':'play';
    motion.setAttribute('aria-label',title);motion.title=title;
  }
  function resize(){
    if(!paint)return;
    const w=container.clientWidth,h=container.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio||1,2,Math.sqrt(1480000/(w*h)),2400/w);
    const width=Math.round(w*d),height=Math.round(h*d);
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height
    }
    paint(.095*clock);
  }
  function ready(){
    if(paint||!onscreen||document.hidden)return;
    try{
      try {
        gl=gl||canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power',depth:true});
        if(gl&&gl.isContextLost())return;
        if(gl)paint=renderer(gl);
      }catch(error){
        // A driver may expose WebGL but reject the shaders. Use a fresh 2D canvas.
        const flat=canvas.cloneNode(false);
        canvas.replaceWith(flat);canvas=flat;gl=null;
      }
      if(!gl){paint=renderer(null);frameMS=1000/24}
      resize();
      container.classList.add('painted');
      motion.hidden=false;
      label();run()
    }catch(err){
      motion.hidden=true;container.classList.remove('painted');paint=null;
      console.warn('Foil illustration unavailable',err)
    }
  }
  // A page restored from the back-forward cache keeps its winding position.
  window.addEventListener('pagehide',()=>{cancelAnimationFrame(id);id=0;last=null});
  window.addEventListener('pageshow',()=>{ready();run()});
  motion.onclick=()=>{paused=!paused;label();run()};
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();paint=null;run();container.classList.remove('painted');motion.hidden=true
  });
  canvas.addEventListener('webglcontextrestored',ready);
  window.addEventListener('pm-language',label);
  document.addEventListener('visibilitychange',()=>{ready();run()});
  new MutationObserver(run).observe(movie,{attributes:true,attributeFilter:['open']});
  const changePreference=()=>{paused=media.matches;label();run()};
  if(media.addEventListener)media.addEventListener('change',changePreference);
  else media.addListener(changePreference);
  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(entries=>{onscreen=entries[entries.length-1].isIntersecting;ready();run()}).observe(container);
})();
