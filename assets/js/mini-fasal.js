// Mini Fasal. Local, procedural 3D rig. No portrait or network requests.
(() => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', {alpha:true, antialias:true});
  if (!gl) return;
  const program = gl.createProgram();
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  shader(gl.VERTEX_SHADER, `
    attribute vec3 p;
    uniform mat4 pose;
    uniform vec3 size;
    varying vec3 normal;
    void main(){
      vec3 v=(pose*vec4(size*p,1.)).xyz;
      normal=mat3(pose)*(p/size);
      gl_Position=vec4(v.x/2.26,(v.y-3.08)/3.23,-v.z/5.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec3 normal;
    uniform vec3 color;
    void main(){
      vec3 n=normalize(normal);
      float l=dot(n,normalize(vec3(-.5,.85,.8)));
      float rim=pow(1.-max(0.,n.z),3.);
      float shine=pow(max(0.,dot(n,normalize(vec3(-.35,.47,.85)))),20.);
      vec3 c=color*(vec3(.62,.51,.5)+.63*max(0.,l+.15))
         +.09*shine+vec3(.2,.41,.49)*rim*(.6+.4*n.x);
      gl_FragColor=vec4(c,1.);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const {sin,cos,PI}=Math;
  const vertices=[], indices=[];
  for(let i=0;i<=16;i++) {
    const a=i*PI/16;
    for(let j=0;j<=24;j++) {
      const b=j*PI/12, k=i*25+j;
      vertices.push(sin(a)*cos(b),cos(a),sin(a)*sin(b));
      if(i<16 && j<24) indices.push(k,k+1,k+25,k+1,k+26,k+25);
    }
  }
  function buffer(target,data) {
    gl.bindBuffer(target,gl.createBuffer());
    gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER,new Float32Array(vertices));
  buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
  const p=gl.getAttribLocation(program,'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p,3,gl.FLOAT,false,0,0);
  const [pose,size,color]=['pose','size','color'].map(n=>gl.getUniformLocation(program,n));
  const base=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  // Joint transforms in parent space, Z toward the viewer.
  function joint(parent,x,y,z,roll=0,yaw=0,pitch=0) {
    const m=parent.slice();
    for(let i=0;i<3;i++) m[12+i]+=x*m[i]+y*m[4+i]+z*m[8+i];
    function rotate(a,b,t) {
      if(!t) return;
      for(let i=0;i<3;i++) {
        const u=m[a+i],v=m[b+i];
        m[a+i]=u*cos(t)+v*sin(t);
        m[b+i]=v*cos(t)-u*sin(t);
      }
    }
    rotate(0,4,roll);
    rotate(8,0,yaw);
    rotate(4,8,pitch);
    return m;
  }
  function shape(parent,c,x,y,z,w,h,d,r=0,yaw=0,pitch=0) {
    gl.uniformMatrix4fv(pose,false,joint(parent,x,y,z,r,yaw,pitch));
    gl.uniform3f(size,w,h,d);
    gl.uniform3f(color,(c>>16)/255,((c>>8)&255)/255,(c&255)/255);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
  }
  const skin=0xc67a50, hair=0x16131a, suit=0x232836, mint=0x55f5c2;
  function draw(t,look,up,walk,emotion,age) {
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const wave=emotion==='wave', happy=emotion==='party', wow=emotion==='wow';
    const gesture=clamp(Math.min(age*6,(1.65-age)*5),0,1);
    const step=sin(t*13)*walk, breath=sin(t*2.6);
    const jump=happy?Math.max(0,sin(age*7))*gesture*.26:0;
    const root=joint(base,0,1.56+jump+.065*Math.abs(step),0,0,.48*walk);
    const chest=joint(root,0,0,0,.022*breath-.04*step,-.09*step);
    const body=(...args)=>shape(chest,...args);
    body(suit,0,.85,0,.67,.99+.016*breath,.42);
    body(0x101421,0,1.16,.24,.33,.68,.2);
    body(skin,0,1.78,0,.3,.43,.3);
    for(const s of [-1,1]) {
      body(0x394151,.27*s,1.17,.375,.105,.61,.07,-s*.37);
      body(0x474f61,.4*s,1.46,.36,.135,.28,.07,s*.48);
      const hip=joint(root,s*.29,0,0,s*.06,0,s*step*.64);
      shape(hip,suit,0,-.29,0,.295,.621,.31);
      const knee=joint(hip,0,-.68,0,0,0,Math.max(0,-s*cos(t*13)*Math.abs(walk))*.8);
      shape(knee,0x1b2030,0,-.24,0,.248,.51,.25);
      shape(knee,0xe4ebee,0,-.7,.12,.295,.116,.445);
      shape(knee,0x30394a,0,-.59,.11,.29,.195,.42);
      shape(knee,mint,0,-.55,.51,.14,.03,.033);
      const raised=happy || (wave && s===1);
      const arm=joint(chest,s*.55,1.48,0,s*(raised ? .21+1.21*gesture:.21+.04*breath),0,-s*step*.8);
      shape(arm,suit,0,-.23,0,.24,.46,.26);
      const elbow=joint(arm,0,-.56,0,raised?s*gesture*(1.35+.38*sin(t*10)):0,0,-.31);
      shape(elbow,suit,0,-.23,0,.195,.38,.21);
      shape(elbow,0x495268,0,-.48,0,.18,.084,.19);
      shape(elbow,skin,0,-.69,0,.17,.219,.14);
      shape(elbow,skin,-s*.139,-.66,.08,.08,.126,.085,-s*.4);
      if(raised) for(let j=-1;j<=1;j++)
        shape(elbow,skin,j*.107,-.87,0,.062,.16-.03*Math.abs(j),.072,j*.14);
    }
    body(mint,.413,1.27,.378,.063,.069,.04);
    body(mint,0,.45,.419,.04,.04,.024);
    const head=joint(chest,0,2.52+.025*breath,.06,wave ? .1*gesture:happy ? .13*gesture*sin(t*8):-.06*look,
      look*.45-.19*walk,-up*.24+.03*breath);
    const face=(...args)=>shape(head,...args);
    face(hair,0,-.24,-.045,.943,.844,.834);
    face(skin,0,.05,0,.98,1.022,.9);
    face(skin,0,-.34,.155,.85,.65,.738);
    face(hair,0,.49,-.27,1.09,.91,.93);
    const blink=t%3.7<.13 || (emotion==='wink' && age<.72);
    for(const s of [-1,1]) {
      face(skin,s*.949,-.1,0,.195,.298,.17,-s*.21);
      face(0x98482f,s*1.02,-.1,.133,.094,.176,.048);
      face(hair,s*.904,.37,.084,.138,.467,.29,-s*.1);
      const shut=blink && (s<0 || emotion!=='wink');
      const eye=joint(head,s*.398,-.064,.79,0,s*.36);
      const h=wow ? .265:happy ? .147:.201;
      shape(eye,hair,0,.022,0,.25,shut ? .026:h+.012,.088);
      if(!shut) {
        shape(eye,0xfff5e8,0,0,.017,.238,h,.102);
        const x=.05*look-s*.02,y=.04*up;
        shape(eye,0x51291e,x,y,.1,.147,h*.92,.063);
        shape(eye,0x100d14,x,y+.012,.14,.115,h*.764,.042);
        shape(eye,0xffffff,x-.045,y+.081,.18,.046,.044,.019);
        shape(eye,0xffdfa9,x+.052,y-.048,.18,.017,.017,.012);
      }
      shape(eye,hair,-.034,.328+(wow ? .126:shut ? .053:0),-.013,.268,.075,.074,s*.063);
      shape(eye,hair,.183,.318+(wow ? .126:shut ? .053:0),-.019,.124,.048,.053,-s*.39);
      face(0x281a1c,s*.21,-.479,.825,.242,.08,.081,-s*.251,s*.26);
      face(hair,s*.33,-.792,.54,.114,.35,.099,-s*.98,s*.49);
    }
    face(skin,0,-.197,.881,.118,.179,.105);
    face(0xd6885c,0,-.29,.941,.14,.097,.112);
    face(hair,0,-.909,.459,.409,.154,.183);
    face(hair,0,-.773,.685,.113,.077,.059);
    face(0x501d22,0,-.588,.794,wow ? .118:.3,wow ? .114:happy||wave ? .109:.066,.061);
    if(!wow) face(0xfff6e8,0,-.563,.844,.239,happy||wave ? .05:.023,.025);
    // Offset rows of swept curls, with smaller locks along the temples.
    for(let row=0;row<3;row++) for(let i=-4;i<=4;i++) {
      const x=i*.239+.034*sin(row*18+i);
      const y=.894+.17*row-.38*x*x+.089*x+.058*sin(i*4+row);
      face(i%3===0?0x201d25:hair,x,y,.59-.38*row-.31*x*x,
        .297,.295+.043*cos(i*7),.369,-.58+.36*sin(i));
    }
    face(hair,-.33,.748,.767,.191,.305,.177,-.87);
  }

  const host=document.createElement('div');
  const ui=host.attachShadow({mode:'open'});
  ui.innerHTML=`
    <style>
      :host{position:fixed;bottom:max(8px,env(safe-area-inset-bottom));left:0;z-index:14;
        width:98px;height:140px;pointer-events:none;filter:drop-shadow(0 4px 6px #0004)}
      canvas{position:absolute;inset:0;width:100%;height:100%}
      button{position:absolute;cursor:pointer;pointer-events:auto;border:0;background:none;color:white}
      button:focus-visible{outline:3px solid #59eac6}
      #actor{inset:4% 19% 0;border-radius:40%}
      #toggle{right:-9px;top:0;width:25px;height:25px;background:#101925df;border-radius:50%;font:16px system-ui}
      #thought{position:absolute;bottom:102%;width:max-content;max-width:min(200px,74vw);
        font:600 13px/1.4 system-ui;color:#f4fffc;background:#101925;
        border:1px solid #55e5bd;border-radius:15px;padding:9px 13px}
      #thought:after{content:'';position:absolute;left:var(--tail);bottom:-6px;
        width:10px;height:10px;transform:rotate(45deg);background:#101925;
        border:solid #55e5bd;border-width:0 1px 1px 0}
      :host([small]) #toggle{left:6px;top:auto;bottom:0;width:38px;height:38px;font-size:12px;color:#65f2be}
      @media(max-width:650px),(max-height:530px){:host{width:63px;height:90px}}
    </style>
    <div id="thought" role="status" hidden></div>
    <button id="actor" aria-label="Show a thought from Mini Fasal"></button>
    <button id="toggle" aria-label="Hide Mini Fasal">×</button>`;
  ui.prepend(canvas);
  document.body.append(host);
  const actor=ui.querySelector('#actor'), toggle=ui.querySelector('#toggle'), bubble=ui.querySelector('#thought');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let stride=0, x=4, target=4, look=0, up=0, pointer=innerWidth/2, py=innerHeight/2;
  let mood='', since=0, timer, homeTimer, last=0, frame, small=false, joke=0;
  const jokes=[
    ['wink','My curls have more layers than my firewall.'],
    ['party','It worked on the first try! Suspicious.'],
    ['wow','Wait… who left 42 tabs open?'],
    ['wave','I’m the only bug Fasal kept on purpose.']
  ];
  const reactions={
    projects:['party','My favourite part! I supervised every semicolon.'],
    contact:['wave','Say hi! I’ll let the tall Fasal reply.'],
    resume:['wink','One résumé, zero tiny footprints.'],
    skills:['wow','Still working on my coffee-making skills.'],
    research:['wow','Tiny detective mode activated.'],
    about:['wave','That’s me, but taller!'],
    certifications:['party','Still waiting for my certificate in waving.']
  };
  function position() {
    host.style.transform='translateX('+x+'px)';
    if(bubble.hidden) return;
    const center=host.offsetWidth/2, width=bubble.offsetWidth;
    const left=clamp(x+center-width/2,8,innerWidth-width-8)-x;
    bubble.style.left=left+'px';
    bubble.style.setProperty('--tail',clamp(center-left-5,12,width-22)+'px');
  }
  function schedule() {
    if(host.isConnected && !frame && !small && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function tick(now) {
    frame=0;
    if(!motion.matches) schedule();
    if(!motion.matches && now-last<(Math.abs(target-x)>1 || now-since<1800 ? 32 : 55)) return;
    const dt=Math.min(.075,(now-last)/1000);
    last=now;
    const age=(now-since)/1000, dx=target-x;
    stride=motion.matches?0:stride+(clamp(dx/65,-1,1)-stride)*Math.min(1,dt*11);
    if(dx) x+=Math.sign(dx)*Math.min(Math.abs(dx),dt*330);
    const gaze=clamp((pointer-x-host.offsetWidth/2)/230,-1,1);
    look+=(gaze-look)*dt*9;
    up+=(clamp((innerHeight-py-100)/350,-.5,1)-up)*dt*9;
    if(dx) position();
    draw(motion.matches?1:now/1000, motion.matches?0:look, motion.matches?0:up,stride,
      age<1.65 || motion.matches?mood:'',motion.matches ? .3:age);
  }
  function resize() {
    canvas.width=host.offsetWidth*2;
    canvas.height=host.offsetHeight*2;
    gl.viewport(0,0,canvas.width,canvas.height);
    x=target=4;
    position();
    schedule();
  }
  function react(emotion,message) {
    mood=emotion;
    since=performance.now();
    bubble.textContent=message;
    bubble.hidden=false;
    clearTimeout(timer);
    timer=setTimeout(()=>{bubble.hidden=true;mood='';schedule();},3500);
    position();
    schedule();
  }
  actor.onclick=()=>react(...jokes[joke++%jokes.length]);
  function minimize(value) {
    small=value;
    host.toggleAttribute('small',value);
    canvas.hidden=actor.hidden=value;
    toggle.textContent=value?'MF':'×';
    toggle.setAttribute('aria-label',value?'Show Mini Fasal':'Hide Mini Fasal');
    bubble.hidden=true;
    clearTimeout(homeTimer);
    x=target=4;
    position();
    if(value) {cancelAnimationFrame(frame);frame=0;}
    else resize();
    try {localStorage.setItem('mf-mini',value?'off':'on');} catch {}
  }
  toggle.onclick=()=>minimize(!small);
  document.addEventListener('pointermove',e=>{pointer=e.clientX;py=e.clientY;},{passive:true});
  document.addEventListener('click',e=>{
    if(!host.isConnected || small || e.target===host || e.target.closest('dialog,input,textarea,select,form')) return;
    const link=e.target.closest('a,button');
    if(e.detail && !motion.matches) {
      pointer=e.clientX;py=e.clientY;
      target=clamp(pointer-host.offsetWidth/2,4,innerWidth-host.offsetWidth-72);
      clearTimeout(homeTimer);
      homeTimer=setTimeout(()=>{target=4;},4400);
    }
    if(!link) return;
    const section=link.hash?.slice(1) || link.closest('section')?.id;
    if(link.matches('.theme-toggle')) react('wink','New lighting. Same fabulous hair.');
    else if(reactions[section]) react(...reactions[section]);
    else react('wave','I’m coming too!');
  });
  addEventListener('resize',resize);
  motion.addEventListener('change',resize);
  document.addEventListener('visibilitychange',schedule);
  canvas.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);host.remove();});
  try {small=localStorage.getItem('mf-mini')==='off';} catch {}
  if(small) minimize(true);
  else {
    resize();
    if(!motion.matches) react('wave','Hi, I’m Mini Fasal! Tap me for a thought.');
  }
})();
