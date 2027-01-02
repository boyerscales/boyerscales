/* The backdrop: a glossy candy blue panel with water beads on it, the way fresh ceramic looks. One fullscreen
   WebGL shader, no library. It runs at 60 frames a second, steps down to 30 and then to a
   softer picture on a slow phone, and stops
   when the tab is hidden, when something opens over the page, or when the visitor asks for less motion. */
(() => {
  const c = document.getElementById('paint'); if (!c) return;
  const gl = c.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { c.remove(); return; }
  const FS = `
precision highp float;
uniform vec2 R; uniform float T, D, Q, B; uniform vec2 L;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }

// The curve of the panel, as a slope. Long and slow, like a hood.
vec2 slope(vec2 p){
  float t=T*.15;
  vec2 g=vec2(0.);
  g+=vec2(.80,.55)*cos(dot(p,vec2(.80,.55))*2.1+t*2.2);
  g+=vec2(-.45,.90)*.75*cos(dot(p,vec2(-.45,.90))*2.9-t*1.7+1.3);
  g+=vec2(.95,-.30)*.28*cos(dot(p,vec2(.95,-.30))*5.3+t*2.9+4.);
  return g;
}
// The color at a spot: deep blue in the valleys, bright blue on top, and two long shop lights sliding across it.
vec3 paint(vec2 p){
  vec2 g=slope(p);
  float k=dot(g,vec2(.55,.75))+p.y*.55+p.x*.18+L.y*.25;
  vec3 deep=vec3(.016,.050,.60), mid=vec3(.050,.200,1.0), hot=vec3(.0,.47,1.0);
  vec3 col=mix(deep,mid,smoothstep(-1.25,.55,k));
  col=mix(col,hot,smoothstep(.45,1.65,k)*mix(.55,.80,Q));
  float r=g.x*.62+p.x*.85-p.y*.30+L.x*.35;
  float wide=smoothstep(.20,.52,r)*smoothstep(1.02,.66,r);
  float thin=smoothstep(.02,.05,r+.16)*smoothstep(.13,.09,r+.16);
  col+=vec3(.05,.17,.30)*wide*.55+vec3(.16,.22,.30)*thin*.45;
  return col;
}
// One bead. q is the spot inside it, from -1 to 1.
vec3 bead(vec3 under, vec2 p, vec2 q, float r, float a){
  float d=dot(q,q); if(d>=1.) return under;
  float z=sqrt(1.-d);
  vec3 c=paint(p-q*(r*2.4+.05))*mix(.62,1.12,z);
  float s=dot(q,normalize(vec2(.55,-.83)));          // away from the light
  c+=vec3(.16,.48,.66)*smoothstep(.05,.95,s)*(1.-z*.55)*.95;
  c*=1.-.50*smoothstep(.35,1.,-s)*(1.-z);
  vec2 hq=q-vec2(-.34,.42);
  c+=vec3(1.)*smoothstep(.20,.07,length(hq*vec2(1.,1.35)))*.92;
  float edge=smoothstep(1.,1.-min(.9,3.*D/r),d);
  return mix(under,c,edge*a);
}
float quiet(float x){ return mix(1.,smoothstep(-.30,.40,x)*.94+.06,Q)*B; }
void main(){
  float m=min(R.x,R.y*1.15);
  vec2 p=(gl_FragCoord.xy-.5*R)/m*1.25;
  float px=1.25/m;
  vec3 col=paint(p);
  // metallic flake, only where light hits
  vec3 f=h3(floor(gl_FragCoord.xy/max(1.,D*m/1.25))+.5);
  col+=vec3(.5,.75,1.)*pow(f.x,26.)*(.16+.30*col.g)*(.55+.45*sin(T*.9+f.y*40.));
  // Fewer beads behind the words (left side on a wide screen, everywhere on a phone).

  // small beads that sit still, slowly growing and drying
  for(int i=0;i<2;i++){
    float s=i==0?15.:6.5;
    vec2 gp=p*s+float(i)*7.3, id=floor(gp), uv=fract(gp);
    vec3 n=h3(id+float(i)*31.7);
    float lim=(i==0?.42:.30)*quiet((id.x+.5-float(i)*7.3)/s);
    if(n.z<lim){
      float life=.5+.5*sin(T*(.25+.25*n.x)+n.y*40.);
      float r=mix(.10,i==0?.25:.30,n.x)*mix(.72,1.,life)*smoothstep(0.,.05,lim-n.z);
      vec2 ce=mix(vec2(r+.06,r*1.25+.14),vec2(1.-r*1.25-.10,1.-r-.06),n.xy);
      vec2 q=(uv-ce)/r; q.x*=1.+.10*sin(n.y*20.); 
      vec2 sq=(uv-ce-vec2(.05,-.08))/(r*1.18);
      col*=1.-.34*smoothstep(1.,.35,dot(sq,sq));
      col=bead(col,p,q,r/s,1.);
    }
  }
  // beads that got heavy and roll down, leaving a few behind them
  float W=.235, H=R.y/m*1.25;
  for(int i=-1;i<=1;i++){
    float cid=floor(p.x/W)+float(i), a=h1(cid+3.), b=h1(cid+17.), e=h1(cid+41.);
    float lim=.74*min(1.,quiet((cid+.5)*W)*mix(2.1,1.15,Q)); if(e>lim) continue;
    float path=H+1.6, u=T*(.055+.075*a)*mix(1.5,1.,Q)/path+b*7.; u+=.018*sin(u*31.)+.005*sin(u*73.);
    float head=H*.5+.15-fract(u)*path, round_=floor(u);
    float side=(h1(cid+round_*9.)-.5)*.35;
    float y=p.y;
    float cx=(cid+.5+side+.10*sin(y*6.+b*20.))*W;
    float r=mix(.020,.034,a)*smoothstep(0.,.08,lim-e);
    // the wet streak it leaves, then the small beads that stay behind
    float up=y-head;
    if(up>0.) col+=vec3(.03,.11,.20)*smoothstep(r*.62,r*.25,abs(p.x-cx))*exp(-up*3.2)*smoothstep(0.,r,up);
    float st=.055, j=floor(y/st), nj=h1(j+cid*57.);
    float ty=(j+.5+(nj-.5)*.4)*st, gap=ty-head;
    if(gap>r*1.2&&nj>.35){
      float tr=r*.34*(.5+.5*nj)*exp(-gap*2.1);
      if(tr>px*1.2) col=bead(col,p,vec2(p.x-cx,y-ty)/tr,tr,1.);
    }
    float hx=(cid+.5+side+.10*sin(head*6.+b*20.))*W;
    vec2 q=vec2(p.x-hx,y-head)/r; q.y*=q.y>0.?.74:.95;
    vec2 sq=q-vec2(.25,-.35); col*=1.-.36*smoothstep(1.35,.4,dot(sq,sq));
    col=bead(col,p,q,r,1.);
  }
  // Safari paints the strip behind the clock in one flat color, so the top of the panel settles into it.
  float top=(R.y-gl_FragCoord.y)/R.y;
  col=mix(vec3(.071,.216,1.),col,smoothstep(0.,.16,top));
  // Same at the bottom on a phone, behind Safari's toolbar.
  col=mix(col,vec3(.071,.216,1.),(1.-Q)*smoothstep(.80,.985,top));
  gl_FragColor=vec4(min(col,1.),1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn('paint:', gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { c.remove(); return; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uR = U('R'), uT = U('T'), uD = U('D'), uL = U('L'), uQ = U('Q'), uB = U('B');

  const still = matchMedia('(prefers-reduced-motion: reduce)'), hover = matchMedia('(hover: hover)').matches;
  let step = 15;
  let scale = Math.min(devicePixelRatio || 1, hover ? 1.25 : 1.5), w = 0;
  function size() {
    const W = c.clientWidth, H = c.clientHeight; if (!W || !H) return; w = W;
    c.width = Math.round(W * scale); c.height = Math.round(H * scale);
    gl.viewport(0, 0, c.width, c.height); gl.uniform2f(uR, c.width, c.height);
    gl.uniform1f(uD, 1.25 / Math.min(c.width, c.height * 1.15)); gl.uniform1f(uQ, W >= 900 ? 1 : 0);
  }
  // Only a new width counts: on a phone the toolbar changes the height on every scroll.
  addEventListener('resize', () => { if (c.clientWidth && (c.clientWidth !== w || hover)) { size(); draw(); } });
  let lx = 0, ly = 0, tx = 0, ty = 0;
  if (hover) addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = .5 - e.clientY / innerHeight; }, { passive: true });
  // Past the first screen the panel dries off a little, so the words there sit on clean paint.
  let beads = 0, want = 1;
  const wet = () => { const big = innerWidth >= 900; want = scrollY < innerHeight * .7 ? (big ? 1 : .36) : (big ? .34 : .24); };
  addEventListener('scroll', wet, { passive: true }); wet(); beads = want;
  let t = 40, last = 0, slow = 0, seen = 0;
  function draw() { gl.uniform1f(uT, t); gl.uniform2f(uL, lx, ly); gl.uniform1f(uB, beads); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || still.matches || document.documentElement.classList.contains('lock')) { last = now; return; }
    const dt = now - last; if (dt < step) return;
    last = now; t += Math.min(dt, 100) / 1000;
    // The light leans as the page scrolls, the way it slides over a hood when you walk past it.
    const k = Math.min(dt, 100) / 1000, s = scrollY / 520;
    lx += (tx + Math.sin(s) * .9 - lx) * k * 2.6; ly += (ty + Math.sin(s * .7) * .8 - ly) * k * 2.6; beads += (want - beads) * k * 1.2;
    draw();
    // A phone that can't keep up gets a softer picture, never a stuttering page.
    if (++seen > 20 && dt < 500) { slow += dt > step + 12 ? 1 : -.5; if (slow < 0) slow = 0; if (slow > 14) { slow = 0; if (step < 31) step = 31; else if (scale > .6) { scale *= .75; size(); } } }
  }
  size(); draw(); c.classList.add('on'); requestAnimationFrame(loop);
  c.addEventListener('webglcontextlost', e => { e.preventDefault(); c.classList.remove('on'); });
  window.__paint = { at: s => { t = s; beads = want; draw(); }, px: () => { draw(); const a = new Uint8Array(c.width * c.height * 4); gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, a); return [a, c.width, c.height]; } };
})();
