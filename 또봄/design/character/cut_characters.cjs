// 할머니·할아버지 캐릭터 12명을 원본 두 장에서 머리부터 발끝까지 오려낸다. 결과는 demo/public/character/full/에 둔다.
// 실행: node cut_characters.cjs <sharp 폴더> <원본 폴더> <저장할 폴더>
// 배경색을 매끈한 곡면으로 추정하고, 가장자리에서 이어진 배경만 지운다. 바닥의 그림자는 배경과 색조가 같고 어둡기만 하므로 함께 지운다.
const sharp=require(process.argv[2]);const [,,,D,O]=process.argv;
const fs=require("fs");
function solve(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let r=0;r<n;r++)if(r!==i){const f=A[r][i]/A[i][i];for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i]}}return b.map((v,i)=>v/A[i][i])}
exports.matte=async f=>{const lim=f.includes("할무니")?228:300;
 const {data,info}=await sharp(f).removeAlpha().raw().toBuffer({resolveWithObject:true});const W=info.width,H=info.height,N=W*H;
 const basis=(x,y)=>{const u=x/W*2-1,v=y/H*2-1;return[1,u,v,u*u,u*v,v*v,u*u*u,u*u*v,u*v*v,v*v*v]};
 let co=null;const est=(x,y)=>{const b=basis(x,y);return co.map(c=>c.reduce((s,v,i)=>s+v*b[i],0))};
 for(let it=0;it<5;it++){const A=[0,1,2].map(()=>Array.from({length:10},()=>Array(10).fill(0))),B=[0,1,2].map(()=>Array(10).fill(0));
  for(let y=0;y<H*0.8;y+=3)for(let x=0;x<W;x+=3){const i=(y*W+x)*3,p=[data[i],data[i+1],data[i+2]];if(co){const e=est(x,y);if(Math.hypot(p[0]-e[0],p[1]-e[1],p[2]-e[2])>8)continue}else if(Math.hypot(p[0]-236,p[1]-230,p[2]-220)>28)continue;const b=basis(x,y);for(let c=0;c<3;c++)for(let r=0;r<10;r++){B[c][r]+=b[r]*p[c];for(let k=0;k<10;k++)A[c][r][k]+=b[r]*b[k]}}
  co=[0,1,2].map(c=>solve(A[c],B[c]))}
 const dist=new Float32Array(N),bg=new Float32Array(N*3);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const e=est(x,y),i=y*W+x;bg.set(e,i*3);dist[i]=Math.hypot(data[i*3]-e[0],data[i*3+1]-e[1],data[i*3+2]-e[2])}
 const raw=dist.slice(),dc=new Float32Array(N),dl=new Float32Array(N);for(let i=0;i<N;i++){dc[i]=(data[i*3]-data[i*3+2])-(bg[i*3]-bg[i*3+2]);dl[i]=(data[i*3]+data[i*3+1]+data[i*3+2]-bg[i*3]-bg[i*3+1]-bg[i*3+2])/3}
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){let s=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)s+=dc[(y+a)*W+x+b];dist[y*W+x]=Math.hypot(3*s/9,0.45*dl[y*W+x])}
 const shoes=await SHOES(f,W,H);
 const shade=new Uint8Array(N);for(let i=300*W;i<N;i++){const y=i/W|0;if(shoes[i])continue;const p=[0,1,2].map(c=>data[i*3+c]),b=[0,1,2].map(c=>bg[i*3+c]);const k=(p[0]*b[0]+p[1]*b[1]+p[2]*b[2])/(b[0]**2+b[1]**2+b[2]**2);if(k>(y>625?.35:y>560?.5:.7)&&k<1.06&&Math.hypot(...p.map((v,c)=>v-k*b[c]))<(y>560?14:y>470?9:5))shade[i]=1}
 const out=new Uint8Array(N),st=[];const push=i=>{if(!out[i]&&!shoes[i]&&(dist[i]<13&&raw[i]<((i/W|0)<lim?13:30)||shade[i])){out[i]=1;st.push(i)}};
 for(let x=0;x<W;x++)push(x);for(let y=0;y<H*0.8|0;y++){push(y*W);push(y*W+W-1)}
 const run=()=>{while(st.length){const i=st.pop(),x=i%W;if(x)push(i-1);if(x<W-1)push(i+1);if(i>=W)push(i-W);if(i<N-W)push(i+W)}};run();
 // 팔과 몸 사이처럼 갇힌 배경: 거의 배경색 그대로인 넓은 곳만
 const seen=new Uint8Array(N);for(let i=0;i<N;i++){if(out[i]||seen[i]||(raw[i]>=6&&!(shade[i]&&i>590*W))||shoes[i])continue;const q=[i],r=[];seen[i]=1;while(q.length){const j=q.pop();r.push(j);for(const k of [j-1,j+1,j-W,j+W])if(k>=0&&k<N&&!seen[k]&&!out[k]&&(raw[k]<6||shade[k]&&k>590*W)&&!shoes[k]){seen[k]=1;q.push(k)}}if(r.length>(i>590*W?20:45)){r.forEach(j=>{out[j]=2;for(const k of [j-1,j+1,j-W,j+W])push(k)});run()}}
 for(const [gx,gy] of GAPS[f.includes("할무니")?"할무니":"할부지"]){const q=[];for(let y=gy-3;y<=gy+3;y++)for(let x=gx-3;x<=gx+3;x++)if(raw[y*W+x]<30&&!out[y*W+x]){out[y*W+x]=2;q.push(y*W+x)}while(q.length){const j=q.pop();for(const n of [j-1,j+1,j-W,j+W])if(!out[n]&&raw[n]<30&&Math.abs(n%W-gx)<9&&Math.abs((n/W|0)-gy)<45){out[n]=2;q.push(n)}}}
 // 가장자리 두 칸은 배경과 섞인 만큼 투명하게 하고 섞인 배경색을 뺀다
 const near=new Uint8Array(N);for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){const i=y*W+x;if(out[i])continue;l:for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(out[i+dy*W+dx]){near[i]=1;break l}}
 const px=Buffer.alloc(N*4);for(let i=0;i<N;i++){let a=out[i]?0:near[i]?Math.min(1,Math.max(0,(raw[i]-10)/45)):1;for(let c=0;c<3;c++){let v=data[i*3+c];if(a>0&&a<1)v=(v-bg[i*3+c]*(1-a))/a;px[i*4+c]=Math.max(0,Math.min(255,v))}px[i*4+3]=Math.round(a*255)}
 return{px,W,H}};


// 밑창이나 끈이 배경처럼 밝은 신발과, 색이 옅은 바짓단과 치맛단. 이 안쪽은 지우지 않는다.
const LIGHT_SHOES={"할부지":[
 [[413.5,394],[431.5,394],[432.5,397],[427,411],[415,430]],[[450,350],[456,346],[466,345],[497,344],[503,337],[508,342],[509,356],[505,370],[450,372]],
 [[321.5,588],[349,588],[348.5,605],[322,605]],[[367,588],[393,588],[392,603],[368,603]],[[567,545],[671,545],[673,572],[662,581],[620,584],[572,579],[563,573]],
 [[324,608],[341,608],[343,620],[343.5,632],[341,637],[336,640],[334,645],[326,646.7],[313,646.5],[309.5,642],[310,637],[313,630],[318,622],[318,617],[324,614]],
 [[370.5,606],[387,606],[390,611],[397,620],[406,626],[410.8,631],[410.5,638],[404,640.8],[394,640.5],[384,636.5],[372,633.5],[366,631],[366,625],[368,612]],
 [[450,605],[478,605],[480,615],[481.5,622],[481.5,630],[474,633],[464,636],[454,639],[440,639.5],[429,638.5],[425,635],[425.5,629],[432,621],[441,617],[446,609]],
 [[498,609],[522,609],[526,617],[531,628],[533,634],[534,641],[529,645.5],[516,647],[505,645.5],[500,642],[499.5,634],[500,620]]],
"할무니":[
 [[1124,585],[1171,587],[1169,604],[1124,600]],[[1195.5,588],[1241,586],[1240,603],[1200,606]],
 [[936,600],[956,600],[955,610],[958,618],[958.5,633],[951,640],[947,644],[935,646],[918,645.5],[915,641],[915.5,633],[921,623],[926,613],[931,605]],
 [[997,612],[999,603],[1003,600],[1027,600],[1037,609],[1048,621],[1053,631],[1053,639],[1046,642],[1028,642],[1018,640],[1010,635],[997,632]],
 [[1123,600],[1170,600],[1169.5,612],[1171,622],[1171,631],[1160,634.5],[1146,638],[1138,641.5],[1124,642],[1108,641],[1099,637],[1097.5,632],[1101,623],[1111,615],[1117,605]],
 [[1200,608],[1240,604],[1243,612],[1249,624],[1252,635],[1252.5,644],[1247,647.5],[1225,648.8],[1212,646],[1207,641],[1200,635],[1200,620]]]};
// 팔과 몸, 머리카락과 귀 사이에 갇힌 좁은 배경
const GAPS={"할부지":[[437,493],[422,297]],"할무니":[[695,462],[1085,245]]};
const mask=async(W,H,shapes)=>(await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${shapes.map(pts=>`<path d="M${pts.map(p=>p.join(" ")).join("L")}z" fill="#fff"/>`).join("")}</svg>`)).ensureAlpha().raw().toBuffer()).filter((_,i)=>i%4===3);
const SHOES=async(f,W,H)=>(await mask(W,H,LIGHT_SHOES[f.includes("할무니")?"할무니":"할부지"])).map(v=>v>110?1:0);
// 두 사람이 맞닿은 경계. 이 선의 왼쪽이 할머니, 오른쪽이 할아버지다.
const SEAM={
 "":[[246,0],[246,285],[240,305],[232,316],[226,330],[227,345],[231,365],[235,383],[242.5,400],[249,418],[252,440],[252,756]],
 lively:[[1088,0],[1088,220],[1087.5,245],[1090,258],[1096,267],[1097,275],[1090,290],[1085,320],[1078,335],[1075,350],[1072,370],[1070.8,385],[1073.5,400],[1079,416],[1083,430],[1098,455],[1106,470],[1114,480],[1115.5,492],[1113,503],[1085,520],[1080,756]],
 trendy:[[419,0],[419,270],[423,280],[424.5,290],[426.2,300],[429,310],[433,320],[435,345],[430,362],[424,380],[427,393],[434,394.5],[434.4,398],[429,411],[429.8,416],[430.2,424],[431.8,437],[432.6,442],[431.5,448],[425.5,455],[418,458.5],[417.8,463],[419.8,476],[419.2,490],[419.5,512],[419,756]],
 hobby:[[680,0],[680,280],[683,300],[687,312],[689.5,322],[689,335],[686,350],[675,365],[674,385],[671,392],[669.5,405],[669,412],[670,420],[672.3,428],[677,436],[681.5,443],[683,455],[683,560],[671,600],[671,756]],
 steady:[[922,0],[922,275],[924,280],[927.5,290],[930.3,300],[934,310],[938,320],[939.5,332],[938.5,345],[933.5,353],[927.5,359],[920,366],[914,374],[917.8,382],[920.5,390],[924,400],[928,410],[932.5,420],[937.5,430],[939.5,440],[939.7,450],[936.5,460],[932,470],[933,490],[933,540],[924,570],[918,605],[918,756]]};
// 옆 사람에게 조금 가려진 소매는 자기 옷감을 옆에서 옮겨 와 잇는다. [영역, 옮겨 올 거리, 밝기]
const FILL={"grandpa-trendy":[[[427.6,391],[425,410],[421.5,430],[419,447],[418.2,460],[440,460],[440,391]],15,.92],"grandpa-steady":[[[918,382],[914,398],[912.5,415],[914.5,432],[920.5,446],[929,455],[938,460],[944,460],[944,382]],28,.8]};
const L=[["할무니","",[40,460]],["할무니","classy",[480,870]],["할무니","lively",[870,1320]],["할부지","trendy",[285,565]],["할부지","hobby",[550,811]],["할부지","steady",[811,1075]]];
(async()=>{const cuts={};for(const f of ["할무니","할부지"])cuts[f]=await exports.matte(D+"/"+f+".webp");const {W,H}=cuts["할무니"];
 const draw=async pts=>mask(W,H,[pts]);
 for(const [f,name,[x0,x1]] of L)for(const k of [0,1]){const id=(k?"grandpa":"grandma")+(name&&"-"+name),o=Buffer.from(cuts[f].px);
  const seam=SEAM[name],side=seam&&await draw(k?[...seam,[W,H],[W,0]]:[...seam.map(([x,y])=>[x-1.2,y]),[0,H],[0,0]]);
  for(let i=0;i<W*H;i++){const x=i%W;if(x<x0||x>x1)o[i*4+3]=0;else if(side)o[i*4+3]=Math.round(o[i*4+3]*side[i]/255)}
  if(FILL[id]){const [pts,dx,lum]=FILL[id],m=await draw(pts),src=Buffer.from(o);for(let i=0;i<W*H;i++){const a=m[i]/255,b=src[i*4+3]/255;if(!a||b>=1)continue;const j=(i+dx)*4;for(let c=0;c<3;c++)o[i*4+c]=Math.round(src[i*4+c]*b+src[j+c]*lum*(1-b));o[i*4+3]=Math.round(255*Math.max(a,b))}}
  // 떨어진 조각을 버리고 사람만 남긴다
  const comps=[];const seen=new Uint8Array(W*H);for(let i=0;i<W*H;i++){if(o[i*4+3]<60||seen[i])continue;const q=[i],r=[];seen[i]=1;let sx=0;while(q.length){const j=q.pop();r.push(j);sx+=j%W;for(const n of [j-1,j+1,j-W,j+W])if(n>=0&&n<W*H&&!seen[n]&&o[n*4+3]>=60){seen[n]=1;q.push(n)}}if(r.length>15000)comps.push([sx/r.length,r])}
  comps.sort((a,b)=>a[0]-b[0]);const best=comps[k?comps.length-1:0][1];const keep=new Uint8Array(W*H);let a=W,b=0,c=H,d=0;for(const j of best){const x=j%W,y=j/W|0;a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,y);d=Math.max(d,y);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)keep[j+u*W+v]=1}
  for(let i=0;i<W*H;i++)if(!keep[i])o[i*4+3]=0;
  // 가장자리에 남은 배경색을 반 칸 깎고 매끈하게 한다
  const al=Buffer.alloc(W*H);for(let i=0;i<W*H;i++)al[i]=o[i*4+3];const bl=await sharp(al,{raw:{width:W,height:H,channels:1}}).blur(.8).extractChannel(0).raw().toBuffer();for(let i=0;i<W*H;i++)o[i*4+3]=Math.min(al[i],Math.max(0,Math.min(255,(bl[i]-110)*2.1)));
  await sharp(o,{raw:{width:W,height:H,channels:4}}).extract({left:a,top:c,width:b-a+1,height:d-c+1}).webp({quality:92,alphaQuality:100}).toFile(`${O}/${id}.webp`);console.log(id,a,c,b-a+1,d-c+1)}
})()
