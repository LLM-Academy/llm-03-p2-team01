// 노래잔치 꾸미기(선글라스, 중절모, 여름 모자, 넥타이, 꽃모자, 꽃핀, 진주 목걸이) 그림을 입체 모형으로 만들어 투명 배경 webp로 뽑는다. 결과는 demo/public/deco/에 둔다.
// 실행: node render_deco.mjs <playwright-core의 index.mjs file:// 주소> <sharp 폴더> <저장할 폴더>
import { createRequire } from "node:module";
const [,, PW, SHARP, OUT] = process.argv; const { chromium } = await import(PW); const sharp = createRequire(import.meta.url)(SHARP);
const frag = `#version 300 es
precision highp float; out vec4 o; uniform vec2 res; uniform int kind,pal; uniform vec4 view; uniform vec2 jit; uniform vec4 pts[48]; uniform int np;
float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return noise(p)*.55+noise(p*2.1)*.3+noise(p*4.3)*.15;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float ell(vec3 p,vec3 r){float k=length(p/r),k2=length(p/(r*r));return k*(k-1.)/max(k2,1e-4);}
vec3 jewel(){return pal==2?vec3(.70,.05,.36):pal==3?vec3(.10,.24,.72):pal==4?vec3(.90,.34,.05):pal==5?vec3(.03,.46,.27):vec3(.80,.05,.13);}
float mat; void add(inout float d,float e,float m){if(e<d){d=e;mat=m;}}
float brimH(vec3 p){return kind==0? .13*p.x*p.x*.42 - .1*max(p.z,0.)*max(p.z,0.)*.55+.02 : .035*sin(atan(p.z,p.x)*3.+.6)*smoothstep(1.,1.7,length(p.xz)) - .07*(dot(p.xz,p.xz)-1.)*.35-.05*max(p.x*p.x-.8,0.);}
float crown(vec3 p,float g){ // g: 띠처럼 겉에 두르는 두께
  if(kind==0){float t=clamp(p.y/.86,0.,1.);float r=mix(1.,.80,t*t*.8+t*.2)+g;
    float q=length(p.xz*vec2(1.,.86));float d=smax(q-r,p.y-.86-.05*p.z,.32);
    d=smax(d,-ell(p-vec3(0,1.08,-.05),vec3(.27,.36,1.4)),.3);
    d=smax(d,-ell(vec3(abs(p.x),p.yz)-vec3(.92,.74,.72),vec3(.32,.42,.42)),.28);return smax(d,-p.y-.1,.02);}
  float d=ell(p-vec3(0,-.02,0),vec3(1.+g,.86+g,1.12+g));return smax(d,-p.y-.1,.02);}
float flower(vec3 p,float s,float turn,float m,inout float d){p/=s;float a=atan(p.y,p.x)+turn,k=6.28318/5.;a=mod(a+k*.5,k)-k*.5;float r=length(p.xy);vec3 q=vec3(r*cos(a),r*sin(a),p.z-.16*r*r);
  add(d,ell(q-vec3(.55,0,0),vec3(.47,.37,.12))*s*.8,m);add(d,ell(p-vec3(0,0,.1),vec3(.22,.22,.16))*s,8.);return d;}
vec3 onBand(vec3 p,float a,float y){float c=cos(a),s=sin(a);vec3 q=vec3(c*p.x-s*p.z,p.y-y,s*p.x+c*p.z);q.z-=1.12;return q;}
float map(vec3 p){float d=1e3;mat=0.;
 if(kind<2){
  float R=kind==0?1.36:1.5;float q=length(p.xz*vec2(1.,.93)),h=brimH(p);
  float th=kind==0?.032:.03;vec2 e=vec2(q-R,abs(p.y-h)-th);float b=min(max(e.x,e.y),0.)+length(max(e,0.))-.018;add(d,b*.75,kind==0?1.:4.);
  if(kind==0)add(d,(length(vec2(q-R,p.y-h))-.045)*.8,2.);
  float c=crown(p,0.);float jd=smin(d,c,.07);if(c<d)mat=kind==0?1.:4.;d=jd;
  float bandTop=kind==0?.30:.32;float bd=crown(p,.035+.006*sin(p.y*46.));bd=smax(bd,abs(p.y-bandTop*.5-.03)-bandTop*.5,.02);add(d,bd,3.);
  if(kind==0){vec3 k=onBand(p,-1.05,.2);k.z+=.02;float w=.13+.1*smoothstep(0.,.3,abs(k.x));add(d,(max(abs(k.x)-.3,length(vec2(k.y/w,k.z/.07))-1.)*.06),3.);add(d,ell(k-vec3(0,0,.03),vec3(.07,.13,.08)),2.);}
  else{ flower(onBand(p,.62,.20),.27,.2,5.,d);flower(onBand(p,.28,.17),.22,.9,6.,d);flower(onBand(p,.94,.17),.21,.5,6.,d);
   vec3 l=onBand(p,.06,.13);add(d,ell(l,vec3(.17,.065,.035)),7.);l=onBand(p,1.2,.12);add(d,ell(l,vec3(.17,.065,.035)),7.);l=onBand(p,.46,.40);l.xy=mat2(.6,.8,-.8,.6)*l.xy;add(d,ell(l+vec3(0,0,.05),vec3(.15,.06,.035)),7.);}
 }else if(kind==3){
  // 알의 자리는 아래 strands()에서 정한다. 첫 알이 바깥 줄 맨 아래 알이고 그 밑에 장식을 단다
  for(int i=0;i<np;i++)add(d,length(p-pts[i].xyz)-pts[i].w,10.);
  vec3 e=p-pts[0].xyz;add(d,length(e-vec3(0,-.3,.06))-.115,11.);add(d,ell(e-vec3(0,-.58,.04),vec3(.22,.29,.2)),10.);
 }else if(kind==5){ // 선글라스. 할머니는 오른쪽, 할아버지는 왼쪽으로 조금 돌아선 얼굴에 맞춘다
  float yaw=pal==0?-.2:.2;p.xz=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xz;
  float x=abs(p.x);vec3 q=vec3(x-.5,p.y,p.z+.26*x*x);
  if(pal==0)q.y-=.16*q.x*smoothstep(-.4,.3,q.y);
  vec2 hs=pal==0?vec2(.43,.35):vec2(.43,.36);float rr=q.y>0.?(pal==0?.27:.2):.345;vec2 bq=abs(q.xy)-hs+rr;float d2=min(max(bq.x,bq.y),0.)+length(max(bq,0.))-rr;
  vec2 fr=vec2(abs(d2)-.004,abs(q.z)-.014);add(d,(min(max(fr.x,fr.y),0.)+length(max(fr,0.))-.019)*.8,13.);
  float dome=.05*(1.-clamp(dot(q.xy,q.xy)/.17,0.,1.));add(d,max(d2,abs(q.z-dome)-.014)*.7,14.);
  vec3 bg=vec3(x,p.y-.1+.9*x*x,p.z);add(d,max(length(bg.yz)-.027,x-.12)*.7,13.);
  // 다리는 캐릭터마다 귀와 머리카락 자리가 달라 demo/components/deco.tsx에서 그린다
 }else if(kind==4){
  vec3 l=p-vec3(-.62,-.2,-.06);l.xy=mat2(.9,.43,-.43,.9)*l.xy;add(d,ell(l,vec3(.34,.13,.05)),7.);l=p-vec3(.66,.12,-.06);l.xy=mat2(.85,.53,-.53,.85)*l.xy;add(d,ell(l,vec3(.34,.13,.05)),7.);
  flower(p-vec3(-.36,.12,0),.36,.3,6.,d);flower(p-vec3(.40,-.14,.02),.33,.8,6.,d);flower(p-vec3(.03,-.02,.12),.46,.1,5.,d);
 }else{
  // 금빛 큰 리본 위에 색 리본을 겹치고, 짧은 꼬리와 가운데 보석을 단다
  vec3 q=vec3(abs(p.x),p.yz);
  vec3 t=q-vec3(.13,-.12,-.16);t.xy=mat2(.88,.475,-.475,.88)*t.xy;float tw=.13+.17*clamp(-t.y,0.,1.);float tl=max(abs(t.x)-tw,max(t.y,-t.y-.82+.5*abs(t.x)));tl=max(tl,abs(t.z-.03*sin(t.x*16.))-.035)-.012;add(d,tl*.7,abs(t.x)>tw-.045?11.:9.);
  for(int k=0;k<2;k++){float big=k==0?1.:.84;vec3 w=q/big;w.z+=k==0?.12:-.06;float x=clamp((w.x-.08)/.95,0.,1.);float h=mix(.2,.56,pow(x,.75))*(1.-.12*smoothstep(.8,1.,x));float v=w.y/h;
   float fold=.05*(1.-x*.75)*sin(v*7.5+.6)+.03*sin(v*3.+x*4.)*x;float th=.1+.13*sin(x*2.6);float e=(length(vec2(v,(w.z-fold-.02)/th))-1.)*min(h,th)*.75;e=smax(e,w.x-1.04+.05*v*v,.07);e=smax(e,.02-w.x,.02);
   add(d,e*.7*big,k==0?11.:(abs(v)>.88||w.x>.985)?11.:9.);}
  vec3 g=p-vec3(0,0,.24);add(d,ell(g,vec3(.2,.235,.13)),12.);
  for(int i=0;i<12;i++){float a=float(i)*.5236;add(d,length(g-vec3(.235*cos(a),.27*sin(a),0.))-.058,11.);}
 }return d;}
vec3 nrm(vec3 p){vec2 e=vec2(.0015,0);float m=mat;vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx)));mat=m;return n;}
float shadow(vec3 p,vec3 l){float s=1.,t=.04;for(int i=0;i<28;i++){float h=map(p+l*t);s=min(s,7.*h/t);t+=clamp(h,.03,.16);if(s<.01||t>3.)break;}return smoothstep(0.,1.,clamp(s,0.,1.));}
float ao(vec3 p,vec3 n){float a=0.,s=1.;for(int i=1;i<6;i++){float h=.05*float(i);a+=(h-map(p+n*h))*s;s*=.75;}return clamp(1.-1.7*a,0.,1.);}
void main(){vec2 uv=(gl_FragCoord.xy+jit)/res;vec2 s=mix(view.xy,view.zw,uv);float pitch=kind>=2?0.:kind==1?.115:.08;float c=cos(pitch),n0=sin(pitch);
 vec3 rd=vec3(0,-n0,-c),up=vec3(0,c,-n0);vec3 ro=vec3(s.x,0,0)+up*s.y-rd*5.;float t=2.;bool hit=false;for(int i=0;i<220;i++){float d=map(ro+rd*t);if(d<.0012){hit=true;break;}t+=d*.7;if(t>9.)break;}
 if(!hit){o=vec4(0);return;}vec3 p=ro+rd*t;map(p);float m=mat;vec3 n=nrm(p);vec3 col;float alpha=1.,gloss=.05,shin=12.,fuzz=0.;
 if(m<1.5){float f=fbm(p*26.);col=(pal==1?vec3(.93,.87,.76):vec3(.40,.315,.245))*(.86+.28*f);n=normalize(n+.10*(vec3(noise(p*60.),noise(p*60.+9.),noise(p*60.+21.))-.5));fuzz=.35;}
 else if(m<2.5){col=vec3(.17,.115,.09);gloss=.12;}
 else if(m<3.5){col=kind==0?vec3(.20,.13,.105):vec3(.60,.27,.31);col*=.94+.1*sin(p.y*90.);gloss=.22;shin=22.;}
 else if(m<4.5){float r=length(p.xz),a=atan(p.z,p.x);float row=(p.y>.1&&r<1.13)?p.y*24.:r*24.;float id=floor(row);float w=.5+.5*sin(a*95.+mod(id,2.)*3.1416);float g=abs(fract(row)-.5)*2.;
  col=mix(vec3(.66,.47,.24),vec3(.93,.77,.50),.35+.65*w*(1.-g*g*.7));col*=.92+.16*fbm(p*9.);n=normalize(n+.13*vec3(cos(a*95.)*.6,(fract(row)-.5)*1.2,0.));gloss=.1;shin=18.;}
 else if(m<5.5){col=vec3(.90,.52,.56);fuzz=.2;}else if(m<6.5){col=vec3(.96,.90,.82);fuzz=.2;}else if(m<7.5){col=vec3(.33,.45,.27);}else if(m<8.5){col=vec3(.90,.66,.22);}
 else if(m>13.5){ // 렌즈는 위가 짙고 아래로 갈수록 옅어 눈이 은은하게 비친다. 빛은 줄 대신 부드럽게 번진다
  float g=clamp(.5-p.y*1.4,0.,1.);col=pal==0?mix(vec3(.20,.10,.12),vec3(.42,.25,.25),g):mix(vec3(.10,.09,.08),vec3(.27,.23,.19),g);
  vec2 k=vec2(p.x-(p.x>0.?.5:-.5)+.13,p.y-.15);k=mat2(.94,.34,-.34,.94)*k;float hl=exp(-dot(k/vec2(.17,.06),k/vec2(.17,.06)))*(p.x>0.?.75:1.);col+=vec3(.20,.19,.19)*hl;alpha=mix(pal==0?.93:.95,pal==0?.80:.86,g);gloss=.12;shin=40.;}
 else if(m>12.5){col=pal==0?vec3(.40,.15,.19):vec3(.25,.16,.11);gloss=.25;shin=24.;}
 else if(m>11.5){vec2 g=p.xy*9.;float a=hash(vec3(floor(g+.5),3.));col=jewel()*(.8+.6*a);n=normalize(n+.5*vec3(a-.5,hash(vec3(floor(g+.5),7.))-.5,0.));gloss=1.1;shin=30.;}
 else if(m>10.5){float a=hash(floor(p*34.));col=mix(vec3(.80,.56,.17),vec3(1.,.84,.42),a);gloss=.55;shin=20.;}
 else if(m>8.5&&m<9.5){ // 고운 반짝이 천에 금빛 물방울무늬
  float a=hash(floor(p*38.));col=jewel()*(.82+.36*a);if(a>.965)col=mix(col,vec3(1.),.45);
  vec2 g=p.xy*5.2;g.x+=mod(floor(g.y),2.)*.5;float dt=length(fract(g)-.5);col=mix(vec3(1.,.83,.40),col,smoothstep(.19,.25,dt));gloss=.4;shin=24.;}
 else if(m>9.5){col=mix(vec3(.80,.70,.65),vec3(.90,.83,.76),clamp(n.y*.5+.5,0.,1.))*mix(.62,1.,smoothstep(.1,-.85,p.y));gloss=.55;shin=46.;fuzz=.12;} // 턱 밑은 그늘져 어둡다
 else{col=vec3(.42,.075,.125)*(.95+.1*noise(p*vec3(6,90,6)));gloss=.5;shin=26.;}
 col=pow(col,vec3(1.9));vec3 l=normalize(vec3(-.5,.75,.85));float sh=shadow(p+n*.01,l),a=ao(p,n);float df=max(dot(n,l),0.);float wrap=max((dot(n,l)+.35)/1.35,0.);
 vec3 lit=vec3(1.9,1.78,1.6)*mix(wrap*.45,df,.62)*mix(.4,1.,sh)+vec3(.52,.50,.52)*a*(.65+.35*n.y)+vec3(.35,.3,.27)*max(dot(n,normalize(vec3(.8,.1,.6))),0.)*a;
 vec3 h=normalize(l-rd);float fr=pow(1.-max(dot(n,-rd),0.),3.);vec3 r=col*lit+gloss*pow(max(dot(n,h),0.),shin)*sh*vec3(1.,.95,.88)+(fuzz*col+.03)*fr*a*1.2;
 if(kind==2)r+=vec3(.5,.3,.32)*.35*pow(max(dot(n,normalize(vec3(.6,.5,.9)-rd*.4)),0.),30.);
 r=r/(1.+r*.22);o=vec4(pow(r,vec3(1./2.2)),alpha);}`;
// 진주 목걸이 두 줄. 목 너비의 절반이 1이고, 양 끝은 턱 뒤에 숨는다. 몸이 조금 돌아서 있어 아래로 갈수록 shift만큼 옷의 가운데 선 쪽으로 옮겨 간다. 알은 서로 닿게 잇는다.
const strands = (shift) => [[1.1, 1.2, -0.5, 2.15, 0.215, 0.16], [0.98, 0.98, -0.04, 1.75, 0.175, 0.145]].flatMap(([wide, deep, drop, end, big, small]) => {
  const at = (a) => { const y = drop - deep * Math.cos(a); return [wide * Math.sin(a) + shift * Math.min(1, Math.max(0, -y / 1.7)), y, 0.12 * Math.cos(a)]; };
  const size = (a) => big + (small - big) * Math.abs(a / end);
  const side = (way) => { const out = []; let last = at(0), r = size(0); for (let t = 0; t <= end; t += 0.004) { const p = at(way * t), n = size(t); if (Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) >= (r + n) * 0.97) { out.push([...p, n]); last = p; r = n; } } return out; };
  return [[...at(0), size(0)], ...side(1), ...side(-1)];
});
const items = [["fedora", 0, [-1.65, -0.75, 1.65, 1.2]], ["flower", 1, [-1.75, -0.7, 1.75, 1.05]], ["bowtie", 2, [-1.25, -1.05, 1.25, .75], 2], ["bowtie-classy", 2, [-1.25, -1.05, 1.25, .75], 3], ["bowtie-lively", 2, [-1.25, -1.05, 1.25, .75], 4], ["bowtie-hobby", 2, [-1.25, -1.05, 1.25, .75], 5], ["bowtie-steady", 2, [-1.25, -1.05, 1.25, .75], 6], ["panama", 0, [-1.65, -0.75, 1.65, 1.2], 1], ["pearls", 3, [-1.5, -2.65, 1.5, .35], 0, .33], ["pearls-lively", 3, [-1.5, -2.65, 1.5, .35], 0, .21], ["pearls-hobby", 3, [-1.5, -2.65, 1.5, .35], 0, .38], ["pearls-steady", 3, [-1.5, -2.65, 1.5, .35], 0, .36], ["sunglasses-grandma", 5, [-1.5, -.65, 1.5, .65], 0], ["sunglasses-grandpa", 5, [-1.5, -.65, 1.5, .65], 1], ["pin", 4, [-1.05, -.6, 1.05, .6]]];
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] }); const p = await b.newPage();
for (const [name, kind, v, pal = 0, shift = 0] of items) { const pts = strands(shift); const W = 720, H = Math.round(W * (v[3] - v[1]) / (v[2] - v[0]));
  const px = await p.evaluate(async ({ frag, kind, v, pal, W, H, pts }) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("webgl2", { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    const pr = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}"], [g.FRAGMENT_SHADER, frag]]) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); g.attachShader(pr, x); } g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(g.getAttribLocation(pr, "a"), 2, g.FLOAT, false, 0, 0);
    const u = (n) => g.getUniformLocation(pr, n); g.uniform2f(u("res"), W, H); g.uniform1i(u("kind"), kind); g.uniform1i(u("pal"), pal); g.uniform4fv(u("pts"), pts.flat()); g.uniform1i(u("np"), pts.length); g.uniform4f(u("view"), ...v); g.viewport(0, 0, W, H); const sum = new Float32Array(W * H * 4), one = new Uint8Array(W * H * 4); const N = 3;
    for (let j = 0; j < N * N; j++) { g.uniform2f(u("jit"), ((j % N) + .5) / N - .5, (Math.floor(j / N) + .5) / N - .5); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, one); for (let i = 0; i < sum.length; i += 4) if (one[i + 3]) { const a = one[i + 3] / 255; sum[i] += one[i] * a; sum[i + 1] += one[i + 1] * a; sum[i + 2] += one[i + 2] * a; sum[i + 3] += a; } await new Promise((r) => setTimeout(r)); }
    const o = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4, k = sum[s + 3]; if (k) { o[d] = sum[s] / k; o[d + 1] = sum[s + 1] / k; o[d + 2] = sum[s + 2] / k; o[d + 3] = k / (N * N) * 255; } }
    let s = ""; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(s); }, { frag, kind, v, pal, W, H, pts });
  const im = sharp(Buffer.from(px, "base64"), { raw: { width: W, height: H, channels: 4 } }); await im.clone().resize({ width: 480 }).webp({ quality: 90 }).toFile(`${OUT}/${name}.webp`); await im.flatten({ background: "#fff1c4" }).png().toFile(`${OUT}/${name}.png`); console.log(name, W, H); }
await b.close();
const c = []; let y = 0; for (const [n] of items) { const m = await sharp(`${OUT}/${n}.png`).metadata(); c.push({ input: `${OUT}/${n}.png`, left: 0, top: y }); y += m.height; } await sharp({ create: { width: 720, height: y, channels: 3, background: "#fff" } }).composite(c).png().toFile(`${OUT}/all.png`);
