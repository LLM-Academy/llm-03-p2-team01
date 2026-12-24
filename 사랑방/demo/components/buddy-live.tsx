"use client";
import { useEffect, useRef } from "react";
import type { BuddyId } from "@/lib/options";
import Buddy from "./buddy";

// 한 장의 얼굴 그림을 부분별로 조금씩 늘이고 줄여 살아 있는 것처럼 보여준다. 숨쉬기, 고개 움직임, 눈 깜빡임, 대답을 읽을 때의 입 모양이 있다.
// 그림을 그리지 못하는 기기나 움직임 줄이기를 켠 기기에서는 멈춘 그림을 그대로 보여준다.
export type Mood = "idle" | "listen" | "think";

// 그림을 300칸으로 보고 잰 자리. mouth는 [가운데 x, 입술 선 y, 반 너비, 입꼬리가 올라간 정도], open은 벌린 입의 높이다. size는 눈의 반 너비와 반 높이다. 웃느라 눈을 감은 그림에는 eyes가 없다.
type Face = { eyes?: [number, number, number, number]; size?: [number, number]; mouth: [number, number, number, number]; open?: number };
const FACES: Record<BuddyId, Face> = {
  warm_f: { mouth: [177, 220, 40, 15] },
  new_f: { eyes: [124, 160, 204, 160], size: [17.5, 15], mouth: [162, 211, 29, 6], open: 19 },
  hobby_f: { eyes: [130, 164, 209, 170], size: [20, 17], mouth: [170, 219, 31, 10] },
  firm_f: { eyes: [125, 153, 202, 157], size: [19, 15.5], mouth: [166, 214, 29, 8] },
  fun_f: { mouth: [175, 204, 38, 8], open: 30 },
  warm_m: { mouth: [145, 214, 47, 12] },
  new_m: { eyes: [100, 150, 170, 147], size: [15.5, 13], mouth: [138, 206, 34, 6], open: 18 },
  hobby_m: { eyes: [99, 146, 174, 146], size: [15.5, 12.5], mouth: [144, 217, 21, 4] },
  firm_m: { eyes: [101, 143, 173, 141], size: [16, 12.5], mouth: [140, 215, 24, 3] },
  fun_m: { mouth: [132, 207, 42, 6], open: 34 },
};

const VERTEX = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5)*300.;gl_Position=vec4(a,0.,1.);}";
const FRAGMENT = `precision highp float;
varying vec2 v;uniform sampler2D pic;uniform vec4 eyes,mouth;uniform vec2 eye;uniform vec3 head;uniform float turn,blink,talk,breath,gap;
vec3 at(vec2 p){return texture2D(pic,clamp(p/300.,.002,.998)).rgb;}
// 눈 아래 살색으로 눈꺼풀을 위에서부터 덮고, 끝에 속눈썹 선을 긋는다
vec3 lid(vec3 color,vec2 q,vec2 e){
  if(blink<.03)return color;
  vec2 d=q-e;float x=d.x/eye.x;if(abs(x)>1.)return color;
  float arc=eye.y*sqrt(1.-x*x),edge=mix(-arc,arc*.8,blink);
  vec3 skin=(at(e+vec2(-5.,eye.y+4.))+at(e+vec2(0.,eye.y+4.))+at(e+vec2(5.,eye.y+4.)))/3.;
  skin*=mix(1.,.95,smoothstep(eye.y,-eye.y,d.y));
  float side=1.-smoothstep(.9,1.,abs(x));
  float bottom=mix(edge,arc+2.,smoothstep(.75,1.,blink));
  color=mix(color,skin,side*smoothstep(-arc-3.,-arc-1.,d.y)*(1.-smoothstep(bottom-.6,bottom+.6,d.y)));
  return mix(color,vec3(.24,.15,.12),side*(1.-smoothstep(.8,1.9,abs(d.y-edge))));
}
void main(){
  vec2 q=(v-150.)*.96+150.;
  float w=1.-smoothstep(222.,292.,q.y);
  q.y+=breath*(1.-w*.5);
  vec2 pivot=vec2(mouth.x,262.),r=q-pivot;float a=-head.z*w,c=cos(a),s=sin(a);
  q=pivot+vec2(c*r.x-s*r.y,s*r.x+c*r.y)-head.xy*w;
  vec2 m=(q-vec2(mouth.x,168.))/vec2(85.,80.);
  q.x-=turn*exp(-dot(m,m)*1.6);
  vec2 still=q;
  float x=(q.x-mouth.x)/mouth.z,bow=max(0.,1.-x*x);
  float line=mouth.y-mouth.w*min(x*x,1.4),d=q.y-line,dark=0.;
  if(gap>0.){
    float side=1.-smoothstep(.95,1.35,abs(x)),k=mix(1.,mix(.4,1.08,talk),side);
    if(d>0.){float tall=gap*k;q.y=d<tall?line+d/k:q.y-(tall-gap)*(1.-smoothstep(tall,tall+34.,d));}
  }else{
    float o=talk*15.*sqrt(bow),up=o*.2,down=o*.8;
    if(o>.4){
      dark=smoothstep(-up-.7,-up+.7,d)*(1.-smoothstep(down-.7,down+.7,d));
      q.y=d>0.?q.y-down*(1.-smoothstep(down,down+38.,d)):q.y+up*(1.-smoothstep(up,up+12.,-d));
    }
  }
  vec3 color=at(q);
  if(eyes.x>0.){color=lid(color,still,eyes.xy);color=lid(color,still,eyes.zw);}
  vec3 inside=mix(vec3(.36,.11,.10),vec3(.80,.42,.38),smoothstep(3.,11.,d));
  gl_FragColor=vec4(mix(color,inside,dark),1.);
}`;

function start(canvas: HTMLCanvasElement, img: HTMLImageElement, face: Face, mood: { current: Mood }) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, value);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [head, turn, blink, talk, breath] = ["head", "turn", "blink", "talk", "breath"].map(at);
  gl.uniform4f(at("eyes"), ...(face.eyes ?? [0, 0, 0, 0]));
  gl.uniform2f(at("eye"), ...(face.size ?? [0, 0]));
  gl.uniform4f(at("mouth"), ...face.mouth);
  gl.uniform1f(at("gap"), face.open ?? 0);

  let frame = 0, last = 0, speak = 0, listen = 0, think = 0;
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    if (gl.isContextLost()) { canvas.style.opacity = "0"; return; }
    const t = now / 1000, ease = 1 - Math.exp(-Math.min(.1, Math.max(0, t - last)) * 6);
    last = t;
    // 기기가 대답을 소리로 읽는 동안에만 입이 움직인다
    speak += (("speechSynthesis" in window && speechSynthesis.speaking ? 1 : 0) - speak) * ease;
    listen += ((mood.current === "listen" ? 1 : 0) - listen) * ease;
    think += ((mood.current === "think" ? 1 : 0) - think) * ease;
    // 들을 때는 고개를 기울이고 가끔 끄덕이며, 생각할 때는 옆을 본다
    const nod = listen * Math.max(0, Math.sin(t * 2.1)) ** 6 * 5 + speak * Math.sin(t * 3.1) * 1.4;
    const wink = t % 3.9;
    gl.uniform3f(head, Math.sin(t * .7) * 1.6 + speak * Math.sin(t * 1.9) * 1.5, Math.sin(t * 1.1) * 1 + nod, Math.sin(t * .55) * .022 + listen * .045 - think * .04 + speak * Math.sin(t * 1.4) * .02);
    gl.uniform1f(turn, Math.sin(t * .43) * 3 + think * 5);
    gl.uniform1f(blink, wink < .24 ? Math.sin(wink / .24 * Math.PI) : 0);
    gl.uniform1f(breath, Math.sin(t * 1.5) * 1.3);
    // 입을 벌린 그림은 쉴 때 원래 모양(약 .88)으로 둔다
    const lips = Math.min(1, Math.max(0, .45 + .35 * Math.sin(t * 13) + .3 * Math.sin(t * 7.7 + 1)));
    gl.uniform1f(talk, face.open ? .88 + (lips - .88) * speak : lips * speak);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.style.opacity = "1";
  };
  frame = requestAnimationFrame(draw);
  return () => { cancelAnimationFrame(frame); };
}

export default function BuddyLive({ id, mood, className = "" }: { id: BuddyId; mood: Mood; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(mood);
  useEffect(() => { now.current = mood; }, [mood]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let alive = true;
    let stop: (() => void) | undefined;
    const img = box.current!.querySelector("img")!;
    img.decode().then(() => { if (alive && canvas.current) stop = start(canvas.current, img, FACES[id], now); }, () => {});
    return () => { alive = false; stop?.(); };
  }, [id]);
  return (
    <div ref={box} className={`relative aspect-square ${className}`} aria-hidden="true">
      <Buddy id={id} className="size-full" />
      <canvas ref={canvas} width={600} height={600} className="absolute inset-0 size-full rounded-full border-4 border-white opacity-0" />
    </div>
  );
}
