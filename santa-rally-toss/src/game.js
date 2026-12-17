// Ported from the site version (santa-rally/index.html). Game logic is unchanged
// except for: storage via toss.store, events via toss.log/onFinish, and the returned api.
export function startGame(toss){
let api=null;
const msg=document.getElementById('msg');
if(!window.THREE){msg.textContent="Couldn't load the 3D library. Please refresh.";}
else{
try{ api=main(); msg.remove(); }catch(e){ msg.textContent="WebGL can't run in this browser."; console.error(e); }
}

function main(){
const T=THREE, stage=document.getElementById('stage');
const R=new T.WebGLRenderer({antialias:true});
R.setPixelRatio(Math.min(2,devicePixelRatio||1));
R.shadowMap.enabled=true; R.shadowMap.type=T.PCFSoftShadowMap;
R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.15;
stage.appendChild(R.domElement);

const scene=new T.Scene();
scene.background=new T.Color(0x0d1530);
scene.fog=new T.FogExp2(0x1a2547,0.014);
const cam=new T.PerspectiveCamera(55,1,0.1,600);
cam.position.set(0,3,10);

/* ---------- helpers ---------- */
const std=(c,o={})=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.6,metalness:.1},o));
const glow=(c,i=2)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i,roughness:.3});
function mesh(g,m,x=0,y=0,z=0,p){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;if(p)p.add(o);return o;}
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=8;return t;}
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

/* ---------- lights ---------- */
scene.add(new T.HemisphereLight(0x9db8ff,0xdfe8ff,0.55));
const moon=new T.DirectionalLight(0xc8d8ff,0.9);
moon.castShadow=true; moon.shadow.mapSize.set(2048,2048);
Object.assign(moon.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:60});
moon.shadow.camera.updateProjectionMatrix();moon.shadow.bias=-0.0006; scene.add(moon,moon.target);

/* sky: moon + stars */
const moonBall=new T.Mesh(new T.SphereGeometry(9,32,16),new T.MeshBasicMaterial({color:0xfff6dc,fog:false}));
moonBall.position.set(-120,90,-300); scene.add(moonBall);
{const n=900,p=new Float32Array(n*3);for(let i=0;i<n;i++){const a=rnd()*Math.PI*2,b=rnd()*1.2+0.15,r=420;p[i*3]=Math.cos(a)*Math.cos(b)*r;p[i*3+1]=Math.sin(b)*r;p[i*3+2]=Math.sin(a)*Math.cos(b)*r;}
const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));
scene.add(new T.Points(g,new T.PointsMaterial({color:0xffffff,size:1.6,sizeAttenuation:false,fog:false})));}

/* ---------- ground & road (scrolling textures) ---------- */
const snowTex=canvasTex(512,512,(g,w,h)=>{g.fillStyle='#eef3fb';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=`rgba(${150+rnd()*60|0},${170+rnd()*50|0},220,${rnd()*.18})`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*3,1+rnd()*3);}});
snowTex.wrapS=snowTex.wrapT=T.RepeatWrapping; snowTex.repeat.set(40,40);
const ground=new T.Mesh(new T.PlaneGeometry(600,600),std(0xffffff,{map:snowTex,roughness:.9}));
ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);

const roadTex=canvasTex(256,1024,(g,w,h)=>{
  g.fillStyle='#c9d3e3';g.fillRect(0,0,w,h);
  for(let i=0;i<3000;i++){g.fillStyle=`rgba(90,100,125,${rnd()*.22})`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*2,2+rnd()*6);}
  for(const x of [62,98,158,194]){const gr=g.createLinearGradient(x-14,0,x+14,0);gr.addColorStop(0,'rgba(80,92,120,0)');gr.addColorStop(.5,'rgba(80,92,120,.55)');gr.addColorStop(1,'rgba(80,92,120,0)');g.fillStyle=gr;g.fillRect(x-14,0,28,h);}
  const e=g.createLinearGradient(0,0,w,0);e.addColorStop(0,'rgba(255,255,255,.9)');e.addColorStop(.08,'rgba(255,255,255,0)');e.addColorStop(.92,'rgba(255,255,255,0)');e.addColorStop(1,'rgba(255,255,255,.9)');g.fillStyle=e;g.fillRect(0,0,w,h);
});
roadTex.wrapS=roadTex.wrapT=T.RepeatWrapping; roadTex.repeat.set(1,30);
const road=new T.Mesh(new T.PlaneGeometry(13,600),std(0xffffff,{map:roadTex,roughness:.75}));
road.rotation.x=-Math.PI/2; road.position.y=0.01; road.receiveShadow=true; scene.add(road);

/* ---------- scenery that scrolls past ---------- */
const LEN=240, scrollers=[];
const trunkG=new T.CylinderGeometry(.18,.25,1.4,6), coneG=new T.ConeGeometry(1,1.6,8), capG=new T.ConeGeometry(.62,.8,8);
const pineM=std(0x1d4a3a,{roughness:.85}), trunkM=std(0x4a3020), capM=std(0xf6f9ff,{roughness:.9});
function pine(){const t=new T.Group();mesh(trunkG,trunkM,0,.7,0,t);
  [[1.9,1.6,1.15],[1.5,2.6,1.0],[1.05,3.5,.85]].forEach(([s,y])=>{const c=mesh(coneG,pineM,0,y,0,t);c.scale.set(s,1.2,s);const k=mesh(capG,capM,0,y+.45,0,t);k.scale.set(s*.9,1,s*.9);});
  return t;}
for(let i=0;i<150;i++){const t=pine();const side=rnd()<.5?-1:1;t.position.set(side*(8.5+rnd()*38),0,-LEN+25+rnd()*LEN);const s=.8+rnd()*1.3;t.scale.setScalar(s);t.rotation.y=rnd()*6;scene.add(t);scrollers.push(t);}

/* festive posts with bulbs */
const postG=new T.CylinderGeometry(.06,.06,1.6,6), bulbG=new T.SphereGeometry(.16,12,8);
const bulbs=[glow(0xff3344,3),glow(0x33ff88,2.5),glow(0xffcc44,3)], postM=std(0xffffff);
for(let i=0;i<40;i++){for(const s of[-1,1]){const g=new T.Group();mesh(postG,postM,0,.8,0,g);const stripe=mesh(new T.CylinderGeometry(.065,.065,.3,6),std(0xd31e2c),0,1.2,0,g);mesh(bulbG,bulbs[(i+(s>0))%3],0,1.72,0,g);g.position.set(s*7.2,0,-LEN+25+i*(LEN/40));scene.add(g);scrollers.push(g);}}

/* rally billboards with rising chart */
const boardTex=canvasTex(512,256,(g,w,h)=>{
  g.fillStyle='#0f1a3a';g.fillRect(0,0,w,h);g.fillStyle='#c8102e';g.fillRect(0,0,w,46);
  g.fillStyle='#fff';g.font='900 30px sans-serif';g.fillText('SANTA RALLY',18,33);g.textAlign='right';g.fillText('▲ +12.25%',w-18,33);g.textAlign='left';
  let y=200;for(let i=0;i<14;i++){const up=i%4!==2,b=12+rnd()*22;const ny=up?y-b:y+b*.5;g.strokeStyle=g.fillStyle=up?'#3ee08f':'#ff4d5e';g.fillRect(28+i*33,Math.min(y,ny),20,Math.abs(ny-y)+3);g.beginPath();g.moveTo(38+i*33,Math.min(y,ny)-8);g.lineTo(38+i*33,Math.max(y,ny)+8);g.lineWidth=2;g.stroke();y=Math.max(70,ny);}
});
for(let i=0;i<6;i++){const s=i%2?1:-1,g=new T.Group();
  const b=mesh(new T.BoxGeometry(5,2.5,.12),[std(0x222a40),std(0x222a40),std(0x222a40),std(0x222a40),new T.MeshStandardMaterial({map:boardTex,emissive:0xffffff,emissiveMap:boardTex,emissiveIntensity:.55}),std(0x222a40)],0,3.4,0,g);
  mesh(new T.CylinderGeometry(.1,.1,2.2,6),std(0x777f95),-1.8,1.1,0,g);mesh(new T.CylinderGeometry(.1,.1,2.2,6),std(0x777f95),1.8,1.1,0,g);
  g.position.set(s*10.5,0,-LEN+25+i*(LEN/6));g.rotation.y=-s*(Math.PI/2-.75);scene.add(g);scrollers.push(g);}

/* ---------- the car: Rudolph rally car ---------- */
const car=new T.Group(); scene.add(car);
const body=new T.Group(); car.add(body);
const BROWN=0x7b4a2a, CREAM=0xf0dfc4, DARK=0x3a2414;

const sideTex=canvasTex(1024,136,(g,w,h)=>{
  const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#94603a');gr.addColorStop(1,'#6a3e22');g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.fillStyle='#f0dfc4';g.beginPath();g.moveTo(0,h);g.lineTo(0,98);for(let x=0;x<=w;x+=16)g.lineTo(x,96+Math.sin(x/60)*9);g.lineTo(w,h);g.fill();
  g.fillStyle='rgba(255,246,230,.85)';for(let i=0;i<26;i++){const x=rnd()*w;if(x>130&&x<250||x>780&&x<900)continue;g.beginPath();g.arc(x,16+rnd()*55,3+rnd()*6,0,7);g.fill();}
  g.fillStyle='#fff';g.beginPath();g.arc(318,62,40,0,7);g.fill();g.fillStyle='#c8102e';g.font='900 46px sans-serif';g.textAlign='center';g.fillText('25',318,78);
  g.textAlign='left';g.fillStyle='#fff';g.font='italic 900 44px sans-serif';g.fillText('SANTA RALLY',384,64);
  g.fillStyle='#3ee08f';g.font='900 22px sans-serif';g.fillText('▲ HO HO HODL',388,92);
});
const brownM=std(BROWN,{roughness:.45,metalness:.25}), creamM=std(CREAM,{roughness:.5}), darkM=std(DARK,{roughness:.7}), sideM=new T.MeshStandardMaterial({map:sideTex,roughness:.45,metalness:.2});
// WRC-style hatchback: wood-grain panels, wide arches, splitter, big wing, roll cage, Rudolph face
const woodTex=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#8a5631';g.fillRect(0,0,w,h);for(let i=0;i<70;i++){const y=rnd()*h;g.strokeStyle=`rgba(${50+rnd()*40|0},${25+rnd()*20|0},10,${.15+rnd()*.3})`;g.lineWidth=1+rnd()*3;g.beginPath();g.moveTo(0,y);for(let x=0;x<=w;x+=16)g.lineTo(x,y+Math.sin(x/40+i)*4);g.stroke();}
  for(let i=0;i<5;i++){const x=rnd()*w,y=rnd()*h;g.strokeStyle='rgba(60,30,12,.45)';g.lineWidth=2;g.beginPath();g.ellipse(x,y,10+rnd()*8,4+rnd()*3,0,0,7);g.stroke();}});
const woodM=new T.MeshStandardMaterial({map:woodTex,roughness:.5,metalness:.15});
// lower body: [+x,-x,+y,-y,+z(rear),-z(front)]
mesh(new T.BoxGeometry(1.86,.5,3.9),[sideM,sideM,woodM,darkM,brownM,creamM],0,.58,0,body);
// hood: cream stripe + vents
mesh(new T.BoxGeometry(.46,.02,1.3),creamM,0,.84,-1.25,body);
for(const x of[-.5,.5])mesh(new T.BoxGeometry(.32,.04,.26),darkM,x,.845,-1.15,body);
// front: bumper, grille, splitter, tow hook
mesh(new T.BoxGeometry(1.96,.32,.3),creamM,0,.42,-2.08,body);
mesh(new T.BoxGeometry(1.25,.18,.04),darkM,0,.42,-2.24,body);
mesh(new T.BoxGeometry(2.05,.04,.42),darkM,0,.26,-2.1,body);
mesh(new T.TorusGeometry(.06,.02,6,12),std(0xc8102e),.75,.3,-2.25,body);
// rear: diffuser, bumper, exhaust + boost flame
mesh(new T.BoxGeometry(1.9,.26,.22),darkM,0,.42,2.02,body);
mesh(new T.BoxGeometry(1.5,.08,.3),darkM,0,.27,2.05,body);
const exM=std(0x9aa0aa,{metalness:.9,roughness:.25});const ex=mesh(new T.CylinderGeometry(.08,.08,.24,12),exM,.55,.32,2.08,body);ex.rotation.x=Math.PI/2;
const flame=new T.Mesh(new T.ConeGeometry(.08,.45,10),new T.MeshBasicMaterial({color:0xff8a2a,transparent:true,opacity:.85}));flame.rotation.x=Math.PI/2;flame.position.set(.55,.32,2.42);flame.visible=false;body.add(flame);
// wide box arches + side skirts
for(const x of[-1,1])for(const z of[-1.35,1.35]){mesh(new T.BoxGeometry(.26,.3,1.12),brownM,x*1.01,.66,z,body);mesh(new T.BoxGeometry(.28,.05,1.14),darkM,x*1.02,.82,z,body);}
for(const x of[-1,1])mesh(new T.BoxGeometry(.12,.14,1.5),darkM,x*.99,.38,0,body);
// door number plate stays in the side livery; cabin is a raked hatchback (glass + frame)
const prof=new T.Shape([new T.Vector2(-.9,0),new T.Vector2(1.75,0),new T.Vector2(1.7,.12),new T.Vector2(.85,.52),new T.Vector2(-.3,.52)]);
const cabG=new T.ExtrudeGeometry(prof,{depth:1.62,bevelEnabled:false});cabG.rotateY(-Math.PI/2);cabG.translate(.81,0,0);
const cab=new T.Mesh(cabG,new T.MeshStandardMaterial({color:0x9cc0ff,transparent:true,opacity:.22,roughness:.05,metalness:.4,depthWrite:false}));cab.position.y=.825;body.add(cab);
const cabFrame=new T.LineSegments(new T.EdgesGeometry(cabG),new T.LineBasicMaterial({color:DARK}));cabFrame.position.y=.825;body.add(cabFrame);
mesh(new T.BoxGeometry(1.62,.06,1.2),woodM,0,1.375,.28,body);           // roof
mesh(new T.BoxGeometry(.06,.5,.06),darkM,-.8,1.07,.55,body);mesh(new T.BoxGeometry(.06,.5,.06),darkM,.8,1.07,.55,body); // B-pillars
mesh(new T.BoxGeometry(.4,.12,.5),darkM,0,1.46,-.05,body);               // roof scoop
mesh(new T.CylinderGeometry(.012,.012,.5,4),darkM,.55,1.65,.7,body);      // antenna
// roll cage (visible through the glass)
const cageM=std(0xc8102e,{roughness:.4,metalness:.3}),bar=(l,x,y,z,rx,rz)=>{const m=mesh(new T.CylinderGeometry(.03,.03,l,6),cageM,x,y,z,body);m.rotation.set(rx,0,rz);};
for(const x of[-.72,.72]){bar(.5,x,1.075,.55,0,0);bar(.74,x,1.08,-.575,.83,0);bar(.85,x,1.33,.125,Math.PI/2,0);}
bar(1.44,0,1.33,.55,0,Math.PI/2);bar(1.52,0,1.075,.55,0,1.24);
// windshield banner
const wsTex=canvasTex(512,48,(g,w,h)=>{g.fillStyle='#c8102e';g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='italic 900 32px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('SANTA RALLY · HO HO HODL',w/2,h/2+1);});
const ws=mesh(new T.BoxGeometry(1.5,.13,.01),new T.MeshStandardMaterial({map:wsTex,emissive:0xffffff,emissiveMap:wsTex,emissiveIntensity:.25}),0,1.275,-.4,body);ws.rotation.x=.86;
// big WRC rear wing on the hatch
mesh(new T.BoxGeometry(1.84,.05,.46),woodM,0,1.36,1.32,body);
mesh(new T.BoxGeometry(1.84,.03,.16),darkM,0,1.4,1.5,body);
for(const x of[-.55,.55])mesh(new T.BoxGeometry(.05,.3,.22),darkM,x,1.2,1.32,body);
for(const x of[-.94,.94])mesh(new T.BoxGeometry(.04,.34,.58),creamM,x,1.36,1.34,body);
// antlers (light body-kit)
const antM=std(0xc89b63,{roughness:.6});
function antler(s){const a=new T.Group(),seg=(l,r,x,y,z,rx,rz)=>{const m=mesh(new T.CylinderGeometry(r*.7,r,l,6),antM,x,y,z,a);m.rotation.set(rx,0,rz);};
  seg(.5,.04,s*.08,.24,.05,.35,-s*.3);seg(.25,.03,s*.2,.38,-.12,-.5,-s*.6);seg(.22,.028,s*.12,.5,.2,.9,-s*.1);seg(.2,.025,s*.28,.55,.08,.2,-s*1.0);
  a.position.set(s*.45,1.37,.15);body.add(a);}
antler(-1);antler(1);
// ear mirrors
for(const s of[-1,1]){const e=mesh(new T.SphereGeometry(.16,12,8),brownM,s*.98,1.02,-.55,body);e.scale.set(.35,.6,1);e.rotation.z=s*.5;}
// headlights = eyes, red nose
const eyeM=glow(0xfff1cf,2.2);
for(const x of[-.6,.6]){mesh(new T.CylinderGeometry(.17,.17,.08,20),eyeM,x,.66,-1.97,body).rotation.x=Math.PI/2;mesh(new T.TorusGeometry(.18,.03,6,20),darkM,x,.66,-1.98,body);}
const noseM=glow(0xff1a2e,3);const nose=mesh(new T.SphereGeometry(.17,24,16),noseM,0,.44,-2.28,body);
const noseLight=new T.PointLight(0xff2030,2.2,9,2);noseLight.position.set(0,.5,-2.6);body.add(noseLight);
// rally light pod on the hood
for(const x of[-.45,-.15,.15,.45]){mesh(new T.CylinderGeometry(.1,.1,.07,16),eyeM,x,.95,-1.68,body).rotation.x=Math.PI/2-.2;}
mesh(new T.BoxGeometry(1.15,.05,.08),darkM,0,.88,-1.65,body);
// tail lights + tail tuft
for(const x of[-.72,.72])mesh(new T.BoxGeometry(.38,.12,.04),glow(0xff1020,2),x,.72,1.96,body);
mesh(new T.SphereGeometry(.13,12,10),creamM,0,.8,1.99,body);
// mud flaps
for(const x of[-.92,.92])for(const z of[-.82,1.88])mesh(new T.BoxGeometry(.3,.28,.03),std(0xc8102e),x,.2,z,body);
// headlight beams
for(const x of[-.62,.62]){const sp=new T.SpotLight(0xfff0d0,3.2,55,.42,.55,1.2);sp.position.set(x,.65,-2.1);const tg=new T.Object3D();tg.position.set(x*.6,0,-22);body.add(sp,tg);sp.target=tg;}

// wheels
const wheels=[], tireG=new T.CylinderGeometry(.4,.4,.32,24), rimG=new T.CylinderGeometry(.26,.26,.34,12);
const tireM=std(0x16161a,{roughness:.95}), rimM=std(0xf3e2c0,{metalness:.7,roughness:.3});
for(const x of[-.95,.95])for(const z of[-1.35,1.35]){const piv=new T.Group();piv.position.set(x,.4,z);car.add(piv);
  const w=new T.Group();piv.add(w);const t=mesh(tireG,tireM,0,0,0,w);t.rotation.z=Math.PI/2;const r=mesh(rimG,rimM,0,0,0,w);r.rotation.z=Math.PI/2;
  for(let k=0;k<5;k++){const sp=mesh(new T.BoxGeometry(.35,.05,.05),darkM,0,0,0,w);sp.rotation.x=k*Math.PI/5;}
  wheels.push({piv,w,front:z<0});}

// Santa (driver on the left) waving out the window
const santa=new T.Group();santa.position.set(-.38,.825,.35);body.add(santa);
const redM=std(0xd0122a,{roughness:.55}), whiteM=std(0xffffff,{roughness:.9}), skinM=std(0xf2c3a0);
mesh(new T.CylinderGeometry(.19,.23,.36,14),redM,0,.2,0,santa);
mesh(new T.TorusGeometry(.2,.035,6,16),darkM,0,.12,0,santa).rotation.x=Math.PI/2;
mesh(new T.SphereGeometry(.12,16,12),skinM,0,.48,-.02,santa);
const beard=mesh(new T.SphereGeometry(.12,16,12),whiteM,0,.41,-.07,santa);beard.scale.set(1,1.1,.8);
const hat=new T.Group();hat.position.set(0,.56,0);hat.rotation.x=.75;santa.add(hat);
mesh(new T.TorusGeometry(.115,.035,8,18),whiteM,0,0,0,hat).rotation.x=Math.PI/2;
mesh(new T.ConeGeometry(.115,.2,14),redM,0,.1,0,hat);mesh(new T.SphereGeometry(.045,10,8),whiteM,0,.21,0,hat);
const arm=new T.Group();arm.position.set(-.18,.3,0);santa.add(arm);
const up=mesh(new T.CylinderGeometry(.055,.06,.6,8),redM,-.3,0,0,arm);up.rotation.z=Math.PI/2;
mesh(new T.SphereGeometry(.075,10,8),whiteM,-.62,0,0,arm);
mesh(new T.TorusGeometry(.13,.02,6,20),darkM,.0,.33,-.25,santa).rotation.x=.4;   // steering wheel
// gifts in the back
[[.38,.95,.24,0x1f9d55],[.3,1.2,.2,0xc8102e],[.52,1.15,.18,0xf3c541]].forEach(([x,z,s,c])=>{mesh(new T.BoxGeometry(s,s,s),std(c),x,.825+s/2,z,body);mesh(new T.BoxGeometry(s+.01,s+.01,.04),std(0xffffff),x,.825+s/2,z,body);});

car.traverse(o=>{if(o.isMesh)o.receiveShadow=false;});

/* ---------- obstacles ---------- */
const obs=[], blackM=std(0x111111), carrotM=std(0xff8a1f), strawM=std(0xd9b25a,{roughness:.95}), strawD=std(0xa9832f);
function snowman(){const g=new T.Group();mesh(new T.SphereGeometry(.6,16,12),capM,0,.55,0,g);mesh(new T.SphereGeometry(.43,16,12),capM,0,1.3,0,g);mesh(new T.SphereGeometry(.3,16,12),capM,0,1.86,0,g);
  const n=mesh(new T.ConeGeometry(.07,.34,8),carrotM,0,1.86,.42,g);n.rotation.x=Math.PI/2;
  for(const x of[-.1,.1])mesh(new T.SphereGeometry(.04,6,6),blackM,x,1.95,.26,g);
  mesh(new T.CylinderGeometry(.21,.23,.32,12),blackM,0,2.24,0,g);mesh(new T.CylinderGeometry(.33,.33,.04,14),blackM,0,2.09,0,g);
  mesh(new T.TorusGeometry(.32,.07,6,16),std(0xc8102e),0,1.6,0,g).rotation.x=Math.PI/2;
  return {g,hw:.65,hd:.65};}
function gifts(){const g=new T.Group();[[0,.0,.9,0xc8102e],[.75,.2,.65,0x1f9d55],[.3,-.5,.55,0xf3c541],[.15,.1,.5,0x2f6fe0,.9]].forEach(([x,z,s,c,y=0])=>{mesh(new T.BoxGeometry(s,s,s),std(c),x-.35,y+s/2,z,g);mesh(new T.BoxGeometry(s+.02,s+.02,.1),whiteM,x-.35,y+s/2,z,g);mesh(new T.BoxGeometry(.1,s+.02,s+.02),whiteM,x-.35,y+s/2,z,g);});return {g,hw:.85,hd:.7};}
function hay(){const g=new T.Group();const b=mesh(new T.CylinderGeometry(.62,.62,1.7,18),strawM,0,.62,0,g);b.rotation.z=Math.PI/2;
  for(const x of[-.45,.45]){const r=mesh(new T.TorusGeometry(.63,.03,6,20),strawD,x,.62,0,g);r.rotation.y=Math.PI/2;}
  const s=mesh(new T.BoxGeometry(1.2,.5,.05),[std(0xffffff),std(0xffffff),std(0xffffff),std(0xffffff),new T.MeshStandardMaterial({map:canvasTex(256,96,(c,w,h)=>{c.fillStyle='#c8102e';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.font='900 52px sans-serif';c.textAlign='center';c.fillText('▼ SELL',w/2,68);}),emissive:0x551016}),std(0xffffff)],0,1.55,.1,g);
  mesh(new T.CylinderGeometry(.04,.04,.4,6),std(0x777f95),0,1.2,.1,g);
  return {g,hw:.9,hd:.65};}
/* ---------- stages (12/1 → 12/24, finish = 12/25) ---------- */
const LAST=24, stageLen=d=>900+d*45, wallFor=d=>6.4-1.4*(d-1)/(LAST-1);
let day=1,sDist=0,sLen=stageLen(1),wallW=wallFor(1),finished=false,wallCD=0,bAmt=0,fw=0,savedDay=0,fedT=0;
const SAVE_KEY='santaRallyDayEN';
try{const v=+toss.store.get(SAVE_KEY);if(v>1&&v<=LAST)savedDay=v;}catch(_){}
const daySave=d=>{try{toss.store.set(SAVE_KEY,String(d));}catch(_){}};
const makers=[snowman,gifts,hay,snowman,gifts,hay,snowman,gifts,hay,snowman,gifts,hay,snowman,hay];
function place(o,minZ){const k=(day-1)/(LAST-1),gap=(30-17*k)+rnd()*(32-18*k);
  o.amp=(day>=5&&rnd()<.2+day*.02)?.8+day*.07:0;o.ms=.7+day*.03+rnd()*.3;o.ph=rnd()*6;
  const lim=Math.max(.5,wallW-1.7-o.amp);o.bx=(rnd()*2-1)*lim;
  o.g.position.set(o.bx,0,minZ-gap);o.g.rotation.set(0,(rnd()-.5)*.5,0);o.hit=false;o.vel=null;o.ghost=fedT>0;o.g.visible=!o.ghost;}
{let z=-40;makers.forEach(f=>{const o=f();scene.add(o.g);place(o,z);z=o.g.position.z;obs.push(o);});}
const farZ=()=>Math.min(-60,...obs.map(o=>o.g.position.z));

/* ---------- power-ups: rare pickups. Gains are percent of the Santa Index; Golden Bull doubles every plus effect ---------- */
const ITEM_GAP=[15,30];   // seconds between power-ups (rare)
const goldM=new T.MeshStandardMaterial({color:0xffc83d,metalness:.9,roughness:.25,emissive:0x7a4a00,emissiveIntensity:.6});
function itemLabel(text,col){const tx=canvasTex(256,64,(g,w,h)=>{g.font='900 34px Outfit,sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=7;g.strokeStyle='rgba(8,12,30,.85)';g.strokeText(text,w/2,h/2);g.fillStyle=col;g.fillText(text,w/2,h/2);});
  const s=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthWrite:false}));s.scale.set(3.2,.8,1);return s;}
function itemRing(col){const r=new T.Mesh(new T.RingGeometry(.9,1.15,32),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false}));r.rotation.x=-Math.PI/2;r.position.y=.03;return r;}
const ITEM_DEFS={
  gift:{w:30,col:'#ff5a6a',name:'GIFT BOX',make(g){mesh(new T.BoxGeometry(.9,.9,.9),glow(0xd0122a,.35),0,0,0,g);mesh(new T.BoxGeometry(.94,.94,.18),goldM,0,0,0,g);mesh(new T.BoxGeometry(.18,.94,.94),goldM,0,0,0,g);mesh(new T.SphereGeometry(.13,10,8),goldM,-.12,.52,0,g);mesh(new T.SphereGeometry(.13,10,8),goldM,.12,.52,0,g);}},
  coins:{w:18,col:'#ffd54a',name:'DIVIDENDS',make(g){for(let i=0;i<6;i++){const c=mesh(new T.CylinderGeometry(.42,.42,.09,24),goldM,0,0,-i*4,g);c.rotation.z=Math.PI/2;}}},
  capex:{w:12,col:'#ffa53a',name:'CAPEX',make(g){const tx=canvasTex(128,128,(c,w,h)=>{c.fillStyle='#a8743f';c.fillRect(0,0,w,h);c.strokeStyle='#6e4520';c.lineWidth=10;c.strokeRect(5,5,w-10,h-10);c.beginPath();c.moveTo(5,5);c.lineTo(w-5,h-5);c.stroke();c.fillStyle='#ffb000';c.fillRect(0,h/2-16,w,32);c.fillStyle='#111';c.font='900 24px sans-serif';c.textAlign='center';c.fillText('CAPEX',w/2,h/2+9);});mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({map:tx,roughness:.8}),0,0,0,g);}},
  chip:{w:10,col:'#5ff0ff',name:'AI CHIP',make(g){const c=new T.Group();c.rotation.x=.9;g.add(c);mesh(new T.BoxGeometry(1,.16,1),std(0x1b2233,{metalness:.5,roughness:.4}),0,0,0,c);mesh(new T.BoxGeometry(.5,.06,.5),glow(0x34e6ff,2.2),0,.1,0,c);
    for(let i=0;i<5;i++)for(const s of[-1,1]){mesh(new T.BoxGeometry(.06,.05,.2),goldM,-.36+i*.18,0,s*.58,c);mesh(new T.BoxGeometry(.2,.05,.06),goldM,s*.58,0,-.36+i*.18,c);}}},
  bubble:{w:10,col:'#ff9df0',name:'AI BUBBLE',make(g){mesh(new T.SphereGeometry(.75,32,20),new T.MeshStandardMaterial({color:0xc9a6ff,emissive:0x5b2a88,emissiveIntensity:.5,transparent:true,opacity:.4,roughness:.05,metalness:.3,depthWrite:false}),0,0,0,g);mesh(new T.SphereGeometry(.16,12,8),glow(0xffffff,1.5),.3,.3,.4,g);}},
  fed:{w:8,col:'#ffffff',name:'RATE CUT',make(g){const wm=std(0xffffff,{roughness:.7}),bd=mesh(new T.SphereGeometry(.3,14,10),wm,0,0,0,g);bd.scale.set(1,.8,1.6);mesh(new T.SphereGeometry(.18,12,8),wm,0,.18,-.42,g);
    const bk=mesh(new T.ConeGeometry(.06,.16,8),std(0xffa53a),0,.16,-.62,g);bk.rotation.x=-Math.PI/2;
    const br=mesh(new T.CylinderGeometry(.025,.025,.5,5),std(0x3a7a2a),0,.08,-.72,g);br.rotation.z=Math.PI/2;
    const wg=new T.PlaneGeometry(.9,.42),wmD=new T.MeshStandardMaterial({color:0xffffff,side:T.DoubleSide});
    g.userData.wings=[-1,1].map(s=>{const p=new T.Group();p.position.set(s*.2,.12,0);g.add(p);const w=mesh(wg,wmD,s*.45,0,0,p);w.rotation.x=-Math.PI/2;return p;});
    g.rotation.y=Math.PI;}},
  buyback:{w:9,col:'#6aa8ff',name:'BUYBACK',make(g){const s=new T.Shape();s.moveTo(0,.55);s.quadraticCurveTo(.5,.52,.5,.35);s.lineTo(.5,0);s.quadraticCurveTo(.45,-.4,0,-.6);s.quadraticCurveTo(-.45,-.4,-.5,0);s.lineTo(-.5,.35);s.quadraticCurveTo(-.5,.52,0,.55);
    const sg=new T.ExtrudeGeometry(s,{depth:.14,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:2});sg.center();
    mesh(sg,new T.MeshStandardMaterial({color:0x2a5bd7,metalness:.5,roughness:.3,emissive:0x0d2a77,emissiveIntensity:.6}),0,0,0,g);mesh(new T.TorusGeometry(.18,.05,8,20),goldM,0,0,.13,g);g.scale.setScalar(1.25);}},
  bull:{w:3,col:'#ffd54a',name:'GOLDEN BULL',make(g){mesh(new T.BoxGeometry(.7,.6,1.3),goldM,0,0,0,g);mesh(new T.BoxGeometry(.5,.5,.5),goldM,0,.2,-.8,g);
    for(const s of[-1,1]){const h=mesh(new T.ConeGeometry(.07,.45,8),goldM,s*.32,.5,-.85,g);h.rotation.z=-s*1.1;}
    for(const x of[-.25,.25])for(const z of[-.45,.45])mesh(new T.BoxGeometry(.16,.55,.16),goldM,x,-.5,z,g);g.scale.setScalar(1.3);}},
  tariff:{w:9,col:'#ff4d5e',name:'TARIFF WAR',hw:2.1,make(g){const tx=canvasTex(256,128,(c,w,h)=>{c.fillStyle='#b3202c';c.fillRect(0,0,w,h);c.fillStyle='rgba(0,0,0,.25)';for(let x=8;x<w;x+=18)c.fillRect(x,0,6,h);c.fillStyle='#fff';c.font='900 52px sans-serif';c.textAlign='center';c.fillText('TARIFF',w/2,62);c.fillStyle='#ffd54a';c.font='900 34px sans-serif';c.fillText('▼ +25%',w/2,108);});
    const cm=new T.MeshStandardMaterial({map:tx,roughness:.6}),side=std(0x8a1822),blue=std(0x24508f,{roughness:.6});
    mesh(new T.BoxGeometry(2.6,1,1.1),[side,side,side,side,cm,cm],0,-.55,0,g);mesh(new T.BoxGeometry(2,.8,1),blue,.2,.35,0,g);
    for(const x of[-1.4,1.4])mesh(new T.CylinderGeometry(.05,.05,1.6,6),std(0x777f95),x,-.3,0,g);}},
  taco:{w:6,col:'#ffd54a',name:'TACO',make(g){const o=new T.Group();o.rotation.z=-Math.PI/2;g.add(o);
    const sh=mesh(new T.CylinderGeometry(.38,.38,1.1,24,1,true,0,Math.PI),std(0xf2c14e,{roughness:.8,side:T.DoubleSide}),0,0,0,o);sh.rotation.x=Math.PI/2;
    for(let i=0;i<5;i++)mesh(new T.SphereGeometry(.13,8,6),std(0x4caf50),(rnd()-.5)*.2,.02+rnd()*.06,-.4+i*.2,g);
    for(let i=0;i<4;i++)mesh(new T.SphereGeometry(.07,8,6),std(0xe53935),(rnd()-.5)*.25,.12,-.3+i*.2,g);
    g.scale.setScalar(1.2);}}
};
const items={};
for(const k in ITEM_DEFS){const d=ITEM_DEFS[k],root=new T.Group(),body=new T.Group();body.position.y=1.1;root.add(body);d.make(body);
  if(k!=='coins')root.add(itemRing(d.col));const lb=itemLabel(d.name,d.col);lb.position.y=k==='coins'?2.1:2.6;root.add(lb);
  root.visible=false;scene.add(root);items[k]={k,d,root,body,got:0};}
// effect visuals on the car
const shieldRing=new T.Mesh(new T.TorusGeometry(2.5,.06,8,48),glow(0x4f8cff,2));shieldRing.rotation.x=Math.PI/2;shieldRing.position.y=.35;shieldRing.visible=false;car.add(shieldRing);
const carBubble=new T.Mesh(new T.SphereGeometry(1.6,32,20),new T.MeshStandardMaterial({color:0xc9a6ff,emissive:0x5b2a88,emissiveIntensity:.4,transparent:true,opacity:.22,roughness:.05,depthWrite:false}));carBubble.position.y=.9;carBubble.visible=false;car.add(carBubble);
const bullLight=new T.PointLight(0xffc83d,0,10,2);bullLight.position.set(0,3,0);car.add(bullLight);

let tariffT=0,tariffLoss=0,forceNext=null;
let item=null,itemCD=10+rnd()*8,capexWait=0,capexT=0,bubble=null,bubbleT=0,shield=false,bullT=0;
const fxMult=()=>bullT>0?2:1, capexOn=()=>capexWait<=0&&capexT>0;
function gain(p){const g=p*fxMult();idx*=1+g/100;return g;}
const itemW=k=>(k==='bubble'&&bubble!==null)?0:ITEM_DEFS[k].w;
function pickItem(){let tot=0;for(const k in ITEM_DEFS)tot+=itemW(k);let r=rnd()*tot;for(const k in ITEM_DEFS){r-=itemW(k);if(itemW(k)&&r<=0)return k;}return 'gift';}
// AI Bubble: index inflates live (max +1.5%); grab the next power-up within 5s to keep it, otherwise it pops and 70% goes back
function lockBubble(){const b=bubble;bubble=null;SFX.play([79,84,88,91],.05,.3);return b;}
function popBubble(why){if(bubble===null)return;const back=bubble*.7;idx*=1-back/100;bubble=null;SFX.pop();toast('AI Bubble popped!',`${why} · Santa Index ▼ ${back.toFixed(2)}%`);}
function spawnItem(z=-150){const k=forceNext||pickItem(),it=items[k],lim=Math.max(.5,wallW-1.7);forceNext=null;let x=0;
  for(let a=0;a<12;a++){x=(rnd()*2-1)*lim;if(!obs.some(o=>{const oz=o.g.position.z,near=k==='coins'?(oz<z+5&&oz>z-25):Math.abs(oz-z)<6;return near&&Math.abs(o.bx-x)<o.hw+1.8+(o.amp||0);}))break;}
  it.root.position.set(x,0,z);it.root.visible=true;it.got=0;if(k==='coins')it.body.children.forEach(c=>c.visible=true);item=it;}
function clearItem(){if(item)item.root.visible=false;item=null;itemCD=ITEM_GAP[0]+rnd()*(ITEM_GAP[1]-ITEM_GAP[0]);}
function resetFx(){if(item)item.root.visible=false;item=null;itemCD=10+rnd()*8;capexWait=capexT=0;bubble=null;shield=false;bullT=0;fedT=0;tariffT=0;tariffLoss=0;forceNext=null;}
function useShield(){if(shield){shield=false;return true;}popBubble('Crash');capexWait=capexT=0;return false;}
function collect(k){const d=ITEM_DEFS[k];let m='';const lk=(bubble!==null&&k!=='bubble'&&k!=='tariff')?lockBubble():null;
  if(k==='gift'){m=`Santa Index ▲ ${gain(.25).toFixed(2)}%`;SFX.play([79,84,88]);}
  else if(k==='chip'){m=`Santa Index ▲ ${gain(1).toFixed(2)}%`;SFX.play([72,79,84,91],.05,.3,'square',.14);}
  else if(k==='capex'){capexWait=6;capexT=10;m='Pays off in 6s: index growth ×1.5 for 10s';SFX.play([60,67,72],.12,.4);}
  else if(k==='bubble'){bubble=0;bubbleT=5;m='Grab the next power-up within 5s to lock it in!';SFX.play([84,88,91,96],.04,.2,'sine');spawnItem(-105);}
  else if(k==='fed'){fedT=5;obs.forEach(o=>{if(!o.hit&&!o.vel&&o.g.position.z<-12){o.ghost=true;o.g.visible=false;}});m=`Wider road, fewer obstacles · ▲ ${gain(.5).toFixed(2)}%`;SFX.play([76,79,83,88],.07,.35);}
  else if(k==='buyback'){shield=true;m='Your next crash costs nothing';SFX.play([67,72,76,79],.06,.3,'square',.12);}
  else if(k==='tariff'){popBubble('Tariff shock');tariffLoss=.75;idx*=1-tariffLoss/100;tariffT=8;m='Santa Index ▼ 0.75% · index growth halved for 8s';SFX.wall();SFX.play([55,51,48],.12,.4,'sawtooth',.12);
    if(rnd()<.6){forceNext='taco';itemCD=3+rnd()*3;}}
  else if(k==='taco'){if(tariffT>0){const back=tariffLoss;idx*=1+back/100;tariffT=0;tariffLoss=0;m=`Tariff paused! Loss refunded ▲ ${back.toFixed(2)}% · +${gain(.25).toFixed(2)}%`;}else m=`Santa Index ▲ ${gain(.25).toFixed(2)}%`;SFX.play([72,76,79,76,84],.07,.25);}
  else if(k==='bull'){bullT=10;m='Every plus effect ×2 for 10s';SFX.play([60,64,67,72,76,79,84],.07,.5,'sawtooth',.12);}
  toast(d.name,lk!==null?`${m} · 🫧 +${lk.toFixed(2)}% locked`:m,k!=='tariff');}
const fxEl=document.getElementById('fx');
function updateItems(dt,v,boost,brk){
  if(dt>0){
    if(!item){if(!finished){itemCD-=dt;if(itemCD<=0)spawnItem();}}
    else{const r=item.root,b=item.body;r.position.z+=v*dt;b.position.y=1.1+Math.sin(t*3)*.15;
      if(item.k==='coins'){const it=item;b.children.forEach(c=>{c.rotation.y+=dt*4;if(!c.visible)return;
          if(Math.abs(r.position.z+c.position.z)<2.3&&Math.abs(r.position.x-carX)<1.5){c.visible=false;it.got++;if(bubble!==null){const lb=lockBubble();toast('AI Bubble locked in',`Santa Index ▲ ${lb.toFixed(2)}% kept`,true);}gain(.05);SFX.play([82+it.got*2],0,.12,'square',.1);
            if(it.got===6){const g=gain(.5);toast('DIVIDENDS',`Full line bonus ▲ ${g.toFixed(2)}%`,true);SFX.play([84,88,91,96],.05,.25);}}});
        if(r.position.z-20>25)clearItem();}
      else{if(item.k==='fed')b.userData.wings.forEach((p,i)=>p.rotation.z=(i?1:-1)*Math.sin(t*12)*.6);else if(item.k!=='tariff')b.rotation.y+=dt*1.6;
        if(Math.abs(r.position.z)<2.6&&Math.abs(r.position.x-carX)<(item.d.hw||1.8)){const k=item.k;clearItem();collect(k);}
        else if(r.position.z>25)clearItem();}}
    if(capexWait>0){capexWait-=dt;if(capexWait<=0&&capexT>0){toast('CAPEX pays off',`Index growth ×${1+.5*fxMult()} for 10s`,true);SFX.play([72,76,79,84],.06,.3);}}
    else if(capexT>0)capexT-=dt;
    if(bubble!==null){bubbleT-=dt;const add=Math.min(1.5*fxMult()-bubble,.3*fxMult()*dt);if(add>0){bubble+=add;idx*=1+add/100;}
      if(bubbleT<=0)popBubble('Too slow');}
    if(fedT>0){fedT-=dt;if(fedT<=0)obs.forEach(o=>{if(o.ghost&&o.g.position.z<-30){o.ghost=false;o.g.visible=true;}});}
    if(bullT>0)bullT-=dt;
    if(tariffT>0){tariffT-=dt;if(tariffT<=0)tariffLoss=0;}}
  shieldRing.visible=shield;shieldRing.rotation.z+=dt*2;
  carBubble.visible=bubble!==null;if(bubble!==null)carBubble.scale.setScalar(.6+Math.min(bubble,1.5)*.5+Math.sin(t*6)*.02);
  bullLight.intensity=bullT>0?2.5+Math.sin(t*8):0;
  const fx=[];
  if(capexWait>0&&capexT>0)fx.push(`🏗️ CAPEX in ${Math.ceil(capexWait)}s`);else if(capexOn())fx.push(`🏗️ CAPEX ×${1+.5*fxMult()} · ${Math.ceil(capexT)}s`);
  if(bubble!==null)fx.push(`🫧 Bubble +${bubble.toFixed(2)}% · ${Math.max(0,Math.ceil(bubbleT))}s`);
  if(fedT>0)fx.push(`🕊️ Rate cut · ${Math.ceil(fedT)}s`);
  if(shield)fx.push('🛡️ Buyback ready');
  if(tariffT>0)fx.push(`📦 Tariff · growth ×0.5 · ${Math.ceil(tariffT)}s`);
  if(bullT>0)fx.push(`🐂 ×2 · ${Math.ceil(bullT)}s`);
  const s=fx.map(x=>`<span>${x}</span>`).join('');if(s!==fxEl.dataset.s){fxEl.innerHTML=s;fxEl.dataset.s=s;}}

// side walls (rally barrier)
const stripe=canvasTex(128,32,(g,w,h)=>{for(let i=0;i<4;i++){g.fillStyle=i%2?'#ffffff':'#d31e2c';g.fillRect(i*32,0,32,h);}});
stripe.wrapS=T.RepeatWrapping;stripe.repeat.set(150,1);
const stripeR=stripe.clone();stripeR.needsUpdate=true;
const wallTopM=std(0xf6f9ff,{roughness:.9});
function wall(tex){const sm=new T.MeshStandardMaterial({map:tex,roughness:.6});const m=new T.Mesh(new T.BoxGeometry(.6,.8,600),[sm,sm,wallTopM,wallTopM,wallTopM,wallTopM]);m.position.y=.4;m.receiveShadow=true;m.castShadow=true;scene.add(m);return m;}
const wallL=wall(stripe),wallR=wall(stripeR);

// finish gate
const banC=document.createElement('canvas');banC.width=1024;banC.height=160;
const banTex=new T.CanvasTexture(banC);banTex.encoding=T.sRGBEncoding;
function drawBanner(){const g=banC.getContext('2d'),w=1024,h=160;
  for(let i=0;i<32;i++)for(let j=0;j<2;j++){g.fillStyle=(i+j)%2?'#111':'#fff';g.fillRect(i*32,j*18,32,18);g.fillRect(i*32,h-36+j*18,32,18);g.fillStyle=(i+j)%2?'#fff':'#111';g.fillRect(i*32,h-36+j*18,32,18);}
  g.fillStyle='#c8102e';g.fillRect(0,36,w,h-72);g.fillStyle='#fff';g.font='900 64px sans-serif';g.textAlign='center';g.textBaseline='middle';
  g.fillText(day<LAST?`12/${day} FINISH ▸ 12/${day+1}`:'12/24 FINISH ▸ MERRY CHRISTMAS',w/2,h/2+2);banTex.needsUpdate=true;}
drawBanner();
const gate=new T.Group();scene.add(gate);
const banner=new T.Mesh(new T.PlaneGeometry(1,1.4),new T.MeshStandardMaterial({map:banTex,emissive:0xffffff,emissiveMap:banTex,emissiveIntensity:.45,side:T.DoubleSide}));banner.position.y=4.3;gate.add(banner);
const gpL=mesh(new T.CylinderGeometry(.14,.14,5,10),std(0xffffff),0,2.5,0,gate),gpR=mesh(new T.CylinderGeometry(.14,.14,5,10),std(0xffffff),0,2.5,0,gate);

/* ---------- particles: snowfall + spray ---------- */
const dot=canvasTex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.4,'rgba(255,255,255,.7)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});
const SN=2600, sp=new Float32Array(SN*3);
for(let i=0;i<SN;i++){sp[i*3]=(rnd()-.5)*80;sp[i*3+1]=rnd()*24;sp[i*3+2]=-90+rnd()*110;}
const snowG=new T.BufferGeometry();snowG.setAttribute('position',new T.BufferAttribute(sp,3));
scene.add(new T.Points(snowG,new T.PointsMaterial({size:.16,map:dot,transparent:true,depthWrite:false,color:0xffffff})));

const PN=1200,pp=new Float32Array(PN*3),pc=new Float32Array(PN*3),pv=new Float32Array(PN*3),pl=new Float32Array(PN);let pi=0;
for(let i=0;i<PN;i++)pp[i*3+1]=-10;
const sprG=new T.BufferGeometry();sprG.setAttribute('position',new T.BufferAttribute(pp,3));sprG.setAttribute('color',new T.BufferAttribute(pc,3));
scene.add(new T.Points(sprG,new T.PointsMaterial({size:.5,map:dot,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending})));
const tmp=new T.Vector3();
function puff(x,y,z,vx,vy,vz,life){const i=pi=(pi+1)%PN;pp[i*3]=x;pp[i*3+1]=y;pp[i*3+2]=z;pv[i*3]=vx;pv[i*3+1]=vy;pv[i*3+2]=vz;pl[i]=life;}
function emit(n,speed,lat){for(let k=0;k<n;k++){wheels[k%2?2:3].piv.getWorldPosition(tmp);
  puff(tmp.x+(rnd()-.5)*.4,.15,tmp.z+.3,(rnd()-.5)*3-lat*.25,1.2+rnd()*3*Math.min(1,speed/30),speed*.55+rnd()*6,.5+rnd()*.6);}}
function burst(x,z,speed){for(let k=0;k<160;k++)puff(x+(rnd()-.5)*1.2,.3+rnd()*1.6,z+(rnd()-.5)*1.2,(rnd()-.5)*10,2+rnd()*7,speed*.4+(rnd()-.5)*8,.8+rnd()*.8);}

/* ---------- sound: Web Audio synth, no audio files ---------- */
const SFX=(()=>{
  let ac=null,master,musicG,sfxG,engF,engG,engA,engB,noiseBuf,muted=false,next=0,step=0;
  try{muted=toss.store.get('santaRallyMute')==='1';}catch(_){}
  const VOL=.7,S=60/132/2,N=n=>440*Math.pow(2,(n-69)/12);
  // original 8-bar festive loop: melody in eighth notes, bass in quarter notes (MIDI numbers, 0 = rest)
  const MEL=[76,0,79,76,74,0,72,74, 76,76,0,79,81,79,76,0, 74,0,77,74,72,0,71,72, 74,76,74,72,71,0,67,0,
             76,0,79,76,74,0,72,74, 76,79,81,0,83,81,79,0, 81,79,77,76,74,0,72,74, 72,0,0,0,67,71,72,0];
  const BASS=[48,55,52,55, 45,52,48,52, 41,48,45,48, 43,50,47,50, 48,55,52,55, 45,52,48,52, 41,48,43,47, 48,43,48,0];
  function init(){
    if(ac)return;const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
    try{ac=new C();}catch(_){ac=null;return;}
    master=ac.createGain();master.gain.value=muted?0:VOL;master.connect(ac.destination);
    musicG=ac.createGain();musicG.gain.value=.16;musicG.connect(master);
    sfxG=ac.createGain();sfxG.gain.value=.9;sfxG.connect(master);
    noiseBuf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    engF=ac.createBiquadFilter();engF.type='lowpass';engF.frequency.value=500;engF.Q.value=4;
    engG=ac.createGain();engG.gain.value=0;engF.connect(engG);engG.connect(master);
    engA=ac.createOscillator();engA.type='sawtooth';engB=ac.createOscillator();engB.type='square';engB.detune.value=-1190;
    engA.connect(engF);engB.connect(engF);engA.start();engB.start();
    next=ac.currentTime+.1;setInterval(sched,25);}
  function tone(f,t,dur,type,vol,dest){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(dest||musicG);o.start(t);o.stop(t+dur+.05);}
  function noise(t,dur,vol,freq,type,dest){const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=noiseBuf;f.type=type;f.frequency.value=freq;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);s.connect(f);f.connect(g);g.connect(dest||sfxG);s.start(t,Math.random()*.5);s.stop(t+dur+.05);}
  function thump(t,f0,f1,dur,vol){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(sfxG);o.start(t);o.stop(t+dur+.05);}
  function sched(){if(!ac||ac.state!=='running')return;if(next<ac.currentTime-.2)next=ac.currentTime+.05;
    while(next<ac.currentTime+.12){const i=step%64,m=MEL[i];
      if(m){tone(N(m),next,S*1.7,'triangle',.5);tone(N(m+12),next,S*.9,'sine',.14);}
      if(i%2===0){if(BASS[i/2])tone(N(BASS[i/2]),next,S*1.8,'square',.2);}
      else noise(next,.05,.1,7000,'highpass',musicG);   // sleigh-bell shaker
      next+=S;step++;}}
  document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend();else if(!paused)ac.resume();});
  const ok=()=>ac&&ac.state==='running';
  return{
    get muted(){return muted;},
    play(ns,gap=.06,dur=.25,type='triangle',vol=.25){if(!ok())return;const t=ac.currentTime;ns.forEach((n,i)=>tone(N(n),t+i*gap,dur,type,vol,sfxG));},
    pop(){if(!ok())return;const t=ac.currentTime;noise(t,.15,.6,2500,'bandpass');thump(t,420,80,.12,.4);},
    start(){init();if(ac&&ac.state==='suspended'&&!paused)ac.resume();},
    pause(p){if(!ac)return;p?ac.suspend():ac.resume();},
    toggleMute(){muted=!muted;try{toss.store.set('santaRallyMute',muted?'1':'0');}catch(_){}if(ac)master.gain.setTargetAtTime(muted?0:VOL,ac.currentTime,.03);return muted;},
    engine(v,b){if(!ok())return;const t=ac.currentTime,f=40+v*1.6+b*30;engA.frequency.setTargetAtTime(f,t,.08);engB.frequency.setTargetAtTime(f,t,.08);engF.frequency.setTargetAtTime(260+v*12+b*600,t,.1);engG.gain.setTargetAtTime(.03+Math.min(v,96)/96*.05,t,.12);},
    crash(){if(!ok())return;const t=ac.currentTime;thump(t,150,32,.5,.9);noise(t,.55,.8,900,'lowpass');noise(t,.2,.35,3500,'highpass');tone(N(55),t+.06,.25,'sawtooth',.1,sfxG);tone(N(50),t+.2,.4,'sawtooth',.1,sfxG);},
    wall(){if(!ok())return;const t=ac.currentTime;thump(t,120,45,.28,.6);noise(t,.25,.45,1400,'lowpass');},
    combo(l){if(!ok())return;const t=ac.currentTime;[0,4,7,12].forEach((s,i)=>tone(N(70+l*2+s),t+i*.045,.22,'square',.1,sfxG));},
    clear(){if(!ok())return;const t=ac.currentTime;[72,76,79,84,79,84].forEach((n,i)=>tone(N(n),t+i*.09,.35,'triangle',.3,sfxG));},
    finish(){if(!ok())return;const t=ac.currentTime;[72,74,76,77,79,81,83,84,88,91].forEach((n,i)=>tone(N(n),t+i*.08,.6,'triangle',.28,sfxG));}
  };
})();

/* ---------- boost streak: hold boost without crashing for extra top speed ---------- */
const COMBO_STEP=2,COMBO_MAX=5,COMBO_SPD=6;   // seconds per level, max level, speed units per level (+21.6 km/h)
let combo=0,comboT=0,boostOff=0;
const comboEl=document.getElementById('combo'),comboTxt=document.getElementById('comboTxt'),comboFill=document.getElementById('comboFill');
function breakCombo(){combo=0;comboT=0;}

/* ---------- market baseline: market.json next to this page overrides the fallback ---------- */
const MKT={close:7404.20,chg:0.81,date:'2026-12-01'};
/* ---------- state & input ---------- */
let mode='chase',paused=false,auto=true,t=0,speed=30,idx=MKT.close,base=MKT.close,hist=[],steer=0,latV=0,carX=0,dist=0,hits=0,shake=0;
const key={L:0,R:0,G:0,B:0,X:0};
fetch('market.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(!d||!(+d.close>0))return;const f=+d.close/base;base*=f;idx*=f;hist=hist.map(v=>v*f);Object.assign(MKT,d);}).catch(()=>{});
const btns=[...document.querySelectorAll('[data-cam]')];
const camBtn=document.getElementById('camBtn'),camMenu=document.getElementById('camMenu'),camName=document.getElementById('camName');
const camLabel={chase:'Chase',auto:'Auto director',side:'Side',front:'Front',low:'Low angle',orbit:'Free orbit'};
function setMode(m){mode=m;btns.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cam===m)));camName.textContent=camLabel[m];}
function menuOpen(o){camMenu.hidden=!o;camBtn.setAttribute('aria-expanded',String(o));}
camBtn.addEventListener('click',e=>{e.stopPropagation();menuOpen(camMenu.hidden);});
document.addEventListener('pointerdown',e=>{if(!camMenu.hidden&&!e.target.closest('.camdd'))menuOpen(false);});
btns.forEach(b=>b.addEventListener('click',()=>{setMode(b.dataset.cam);menuOpen(false);}));
const pauseB=document.getElementById('pause'),autoB=document.getElementById('auto');
const pauseOv=document.getElementById('pauseOv');
function setPause(p){
  if(p&&(!startEl.classList.contains('hide')||!endEl.classList.contains('hide')))return;
  paused=p;SFX.pause(p);pauseB.setAttribute('aria-pressed',String(p));pauseB.textContent=p?'▶':'❚❚';pauseB.setAttribute('aria-label',p?'Keep driving':'Pause');
  pauseOv.classList.toggle('hide',!p);
  if(p){for(const k in key)key[k]=0;document.querySelectorAll('.pad.on').forEach(el=>el.classList.remove('on'));touches.clear();touchSteer=0;
    const pc=(idx/base-1)*100;
    document.getElementById('pauseInfo').textContent=`12/${day} stage · ${Math.max(0,Math.round(sLen-sDist))}m to the finish · Santa Index ${pc>=0?'▲':'▼'}${Math.abs(pc).toFixed(2)}%`;}
  else{try{window.focus();cv.focus({preventScroll:true});}catch(_){}}}
function togglePause(){setPause(!paused);}
pauseB.addEventListener('click',togglePause);
autoB.addEventListener('click',()=>{auto=!auto;autoB.setAttribute('aria-pressed',String(auto));});
const muteB=document.getElementById('mute');
function syncMute(){muteB.textContent=SFX.muted?'🔇':'🔊';muteB.setAttribute('aria-label',SFX.muted?'Sound on':'Sound off');}
function toggleMute(){SFX.toggleMute();SFX.start();syncMute();}
muteB.addEventListener('click',toggleMute);syncMute();
const pads={L:'padL',R:'padR',G:'padG',B:'padB',X:'padX'};
for(const k in pads){const el=document.getElementById(pads[k]);
  const on=e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId);}catch(_){}key[k]=1;el.classList.add('on');if(auto&&(k==='L'||k==='R')){auto=false;autoB.setAttribute('aria-pressed','false');}};
  const off=()=>{key[k]=0;el.classList.remove('on');};
  el.addEventListener('pointerdown',on);['pointerup','pointercancel','lostpointercapture'].forEach(ev=>el.addEventListener(ev,off));
  el.addEventListener('contextmenu',e=>e.preventDefault());}
const keymap={ArrowLeft:'L',KeyA:'L',ArrowRight:'R',KeyD:'R',ArrowUp:'G',KeyW:'G',ArrowDown:'B',KeyS:'B',KeyB:'X',ShiftLeft:'X',ShiftRight:'X'};
window.addEventListener('keydown',e=>{if(!startEl.classList.contains('hide')&&(keymap[e.code]||e.code==='Enter')){e.preventDefault();(savedDay>1?goC:go1).click();return;}if(!endEl.classList.contains('hide')&&e.code==='Enter'){againB.click();return;}const k=keymap[e.code];if(k){e.preventDefault();key[k]=1;if(auto&&(k==='L'||k==='R')){auto=false;autoB.setAttribute('aria-pressed','false');}}
  if(e.code==='KeyM'){toggleMute();return;}if(e.code==='Escape'&&!camMenu.hidden){menuOpen(false);return;}if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();togglePause();return;}if(paused&&e.code==='Enter'){setPause(false);return;}const n='123456'.indexOf(e.key);if(n>=0)setMode(btns[n].dataset.cam);});
addEventListener('keyup',e=>{const k=keymap[e.code];if(k)key[k]=0;});
addEventListener('blur',()=>{for(const k in key)key[k]=0;});

// orbit drag
let yaw=.9,pitch=.28,odist=9,drag=null;
const cv=R.domElement;
cv.tabIndex=0;cv.style.outline='none';
const touches=new Map();let touchSteer=0;
const tsVal=x=>{const w=cv.clientWidth,s=(x-w/2)/(w*.28);return Math.abs(s)<.12?0:T.MathUtils.clamp(s,-1,1);};
const tsSum=()=>{let s=0;touches.forEach(v=>s+=v);touchSteer=T.MathUtils.clamp(s,-1,1);};
cv.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||mode==='orbit')return;e.stopImmediatePropagation();e.preventDefault();cv.setPointerCapture(e.pointerId);touches.set(e.pointerId,tsVal(e.clientX));tsSum();if(auto){auto=false;autoB.setAttribute('aria-pressed','false');}});
cv.addEventListener('pointermove',e=>{if(!touches.has(e.pointerId))return;e.stopImmediatePropagation();touches.set(e.pointerId,tsVal(e.clientX));tsSum();});
const tEnd=e=>{if(touches.delete(e.pointerId)){e.stopImmediatePropagation();tsSum();}};
['pointerup','pointercancel','lostpointercapture'].forEach(ev=>cv.addEventListener(ev,tEnd));
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId);if(mode!=='orbit'){const d=cam.position.clone().sub(car.position);odist=T.MathUtils.clamp(d.length(),4,25);yaw=Math.atan2(d.x,d.z);pitch=Math.asin(T.MathUtils.clamp(d.y/odist,-.1,1));setMode('orbit');}});
cv.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag.x)*.008;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.y)*.006,.02,1.3);drag={x:e.clientX,y:e.clientY};});
cv.addEventListener('pointerup',()=>drag=null);
cv.addEventListener('wheel',e=>{e.preventDefault();odist=T.MathUtils.clamp(odist*(1+e.deltaY*.001),4,25);if(mode!=='orbit')setMode('orbit');},{passive:false});

const startEl=document.getElementById('start'),endEl=document.getElementById('end'),go1=document.getElementById('go1'),goC=document.getElementById('goC'),againB=document.getElementById('again');
if(savedDay>1){goC.hidden=false;goC.textContent=`Continue 12/${savedDay}`;}
function begin(d){SFX.start();if(paused)setPause(false);breakCombo();resetFx();day=d;sDist=0;sLen=stageLen(d);wallW=wallFor(d);finished=false;idx=base;hist=[];hits=0;dist=0;carX=0;latV=0;speed=30;
  let z=-40;obs.forEach(o=>{place(o,z);z=o.g.position.z;});drawBanner();daySave(d);
  startEl.classList.add('hide');endEl.classList.add('hide');auto=false;autoB.setAttribute('aria-pressed','false');
  toast(`12/${d} Stage`,`D-${25-d} to Christmas`,true);toss.log('stage_start',{day:d});try{window.focus();cv.focus({preventScroll:true});}catch(_){}}
go1.addEventListener('click',()=>begin(1));
document.getElementById('resume').addEventListener('click',()=>setPause(false));
document.getElementById('restart').addEventListener('click',()=>{setPause(false);begin(1);});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused)setPause(true);});goC.addEventListener('click',()=>begin(savedDay||1));againB.addEventListener('click',()=>begin(1));
function showEnd(){auto=true;autoB.setAttribute('aria-pressed','true');const p=(idx/base-1)*100;
  document.getElementById('endStats').textContent=`Santa Index ${idx.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})} (${p>=0?'▲':'▼'}${Math.abs(p).toFixed(2)}%) · ${hits} crash${hits===1?'':'es'} · ${(dist/1000).toFixed(1)}km`;
  SFX.finish();endEl.classList.remove('hide');toss.onFinish(p,hits,dist);}
function clearStage(){if(day<LAST){day++;sDist-=sLen;sLen=stageLen(day);daySave(day);savedDay=day;SFX.clear();drawBanner();toast(`12/${day-1} Cleared!`,`Next: 12/${day} · Difficulty ▲`,true);toss.log('stage_clear',{day:day-1});}
  else{finished=true;sDist=sLen;daySave(1);savedDay=0;showEnd();}}
document.addEventListener('pointerdown',()=>{try{window.focus();}catch(_){}},true);
function resize(){const w=stage.clientWidth,h=stage.clientHeight;R.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<600?70:55;cam.updateProjectionMatrix();}
const ro=new ResizeObserver(resize);ro.observe(stage);resize();

/* ---------- HUD ---------- */
const kmhEl=document.getElementById('kmh'),idxEl=document.getElementById('idx'),chgEl=document.getElementById('chg'),tripEl=document.getElementById('trip'),toastEl=document.getElementById('toast');
const spark=document.getElementById('spark'),sg=spark.getContext('2d'),dayEl=document.getElementById('day'),dleftEl=document.getElementById('dleft'),togoEl=document.getElementById('togo'),pfill=document.getElementById('pfill');
let toastT=0;
function toast(a,b,good){toastEl.textContent=a;const s=document.createElement('small');s.textContent=b;s.style.color=good?'#3ee08f':'';toastEl.appendChild(s);toastEl.classList.add('show');toastT=1.4;}
function drawSpark(){const W=spark.width,H=spark.height;sg.clearRect(0,0,W,H);if(hist.length<2)return;
  const lo=Math.min(...hist),hi=Math.max(...hist),r=Math.max(hi-lo,.5),upC=hist[hist.length-1]>=hist[0];
  const col=upC?'62,224,143':'255,77,94';
  sg.beginPath();hist.forEach((v,i)=>{const x=i/(hist.length-1)*W,y=H-6-(v-lo)/r*(H-12);i?sg.lineTo(x,y):sg.moveTo(x,y);});
  sg.strokeStyle=`rgb(${col})`;sg.lineWidth=3;sg.lineJoin='round';sg.stroke();
  sg.lineTo(W,H);sg.lineTo(0,H);sg.closePath();const gr=sg.createLinearGradient(0,0,0,H);gr.addColorStop(0,`rgba(${col},.35)`);gr.addColorStop(1,`rgba(${col},0)`);sg.fillStyle=gr;sg.fill();}
let hudT=0;

/* ---------- autopilot ---------- */
function autopilot(){let tx=Math.sin(t*.35)*2.5,danger=null;
  for(const o of obs){const z=o.g.position.z;if(o.hit||z>2||z<-55)continue;if(Math.abs(o.g.position.x-carX)<o.hw+1.6&&(!danger||z>danger.g.position.z))danger=o;}
  const al=wallW-1.6;tx=Math.sin(t*.35)*Math.min(2.5,al);if(danger){const ox=danger.g.position.x,d=danger.hw+2.2;tx=ox>0?ox-d:ox+d;if(Math.abs(tx)>al)tx=ox>0?ox+d:ox-d;}tx=T.MathUtils.clamp(tx,-al,al);
  return {s:T.MathUtils.clamp((tx-carX)*.5,-1,1),g:!danger||danger.g.position.z<-30};}

/* ---------- loop ---------- */
const clock=new T.Clock(), want=new T.Vector3(), look=new T.Vector3(), lookS=new T.Vector3(0,1,-2);
const camSeq=['chase','side','front','low'];
function frame(){
  requestAnimationFrame(frame);
  let dt=Math.min(clock.getDelta(),.05); if(paused)dt=0; t+=dt;

  // input
  let sIn=T.MathUtils.clamp(key.R-key.L+touchSteer,-1,1), gas=key.G, brk=key.B, boost=key.X;
  if(auto){const a=autopilot();sIn=a.s;gas=a.g?1:0;}
  bAmt+=((boost?1:0)-bAmt)*(1-Math.exp(-dt*3));
  steer+=(sIn-steer)*(1-Math.exp(-dt*(7+bAmt*6)));
  const lim=wallW-1.0, off=Math.abs(carX)>lim-.08;
  if(dt>0){
    if(boost&&!brk&&!auto){boostOff=0;
      if(combo<COMBO_MAX){comboT+=dt;if(comboT>=COMBO_STEP){combo++;comboT=0;SFX.combo(combo);
        if(combo===COMBO_MAX)toast('MAX STREAK!',`Top speed +${Math.round(COMBO_MAX*COMBO_SPD*3.6)} km/h`,true);}}}
    else{boostOff+=dt;if(boostOff>.6)breakCombo();}}
  let target=brk?4:boost?66+combo*COMBO_SPD:gas?52:34;
  if(off)target=Math.min(target,20);
  speed+=(target-speed)*(1-Math.exp(-dt*(brk?1.8:boost?1.3:gas?.9:.5)));
  const v=speed;
  SFX.engine(v,bAmt);

  // lateral handling (boost = slidier, twitchier, fishtails)
  const grip=Math.min(1,v/12);
  fw+=(rnd()-.5)*dt*(22+day*.8);fw*=Math.exp(-dt*1.1);fw=T.MathUtils.clamp(fw,-1,1);
  const slide=bAmt*(fw*(4+day*.12)+Math.sin(t*2.6)*1.6)*grip;
  latV+=(steer*(5+v*.16)*(1+bAmt*.35)*grip+slide-latV)*(1-Math.exp(-dt*(3.5-bAmt*2.1)));
  carX+=latV*dt; wallCD-=dt;
  if(Math.abs(carX)>lim){const hv=Math.abs(latV),sd=Math.sign(carX);carX=sd*lim;
    if(hv>1.8&&wallCD<=0&&dt>0){wallCD=.8;hits++;const loss=.4+hv*.07,sh=useShield();if(!sh)idx*=1-loss/100;speed*=Math.max(.45,1-hv*.035);shake=.3+hv*.02;burst(sd*(lim+1.1),-.5,v*.5);SFX.wall();if(!sh)breakCombo();toast('Wall hit!',sh?'🛡️ Buyback covered the loss':`Santa Index ▼ ${loss.toFixed(1)}%`,sh);}
    latV=-latV*.3;}
  if(off&&dt>0)idx*=1-.002*dt;
  car.position.x=carX;
  car.rotation.y=-latV*.045-steer*.12*grip+bAmt*Math.sin(t*9)*.035;
  body.rotation.z=latV*.01; body.position.y=Math.sin(t*14)*.012*grip+Math.abs(Math.sin(t*3.1))*.02*(v/40)+(off?Math.abs(Math.sin(t*25))*.04:0);
  body.rotation.x=(boost&&!brk?-.03:0)+(brk?.04*grip:0)+Math.sin(t*9)*.004;
  wheels.forEach(w=>{w.w.rotation.x-=v/.4*dt;if(w.front)w.piv.rotation.y=-steer*.45;});
  arm.rotation.z=-(.45+Math.sin(t*7)*.3); arm.rotation.y=-.15;
  hat.rotation.z=Math.sin(t*5)*.08;
  const pulse=1+Math.sin(t*6)*.35+(boost?1.2:0);noseM.emissiveIntensity=2.4*pulse;noseLight.intensity=1.6*pulse;
  flame.visible=bAmt>.15&&!paused;flame.scale.set(1,.5+bAmt*.9+Math.random()*.35,1);

  // world flow
  dist+=v*dt;
  for(const o of scrollers){o.position.z+=v*dt;if(o.position.z>25)o.position.z-=LEN;}
  roadTex.offset.y+=v*dt/(600/30); snowTex.offset.y+=v*dt/(600/40);
  stripe.offset.x+=v*dt/4; stripeR.offset.x-=v*dt/4;
  wallW+=(wallFor(day)+(fedT>0?1.4:0)-wallW)*(1-Math.exp(-dt*(fedT>0?1.5:.5)));
  wallL.position.x=-(wallW+.3); wallR.position.x=wallW+.3;
  if(!finished){sDist+=v*dt;if(sDist>=sLen)clearStage();}
  {const gz=-(sLen-sDist);gate.visible=!finished&&gz>-330;gate.position.z=gz;banner.scale.x=2*wallW+1.2;gpL.position.x=-(wallW+.6);gpR.position.x=wallW+.6;}

  // obstacles
  for(const o of obs){const p=o.g.position;
    if(o.vel){p.addScaledVector(o.vel,dt);o.vel.y-=14*dt;o.g.rotation.x+=o.spin*dt;o.g.rotation.z+=o.spin*.7*dt;p.z+=v*dt;if(p.y<-3||p.z>40)place(o,farZ());continue;}
    p.z+=v*dt;if(o.amp)p.x=o.bx+Math.sin(t*o.ms+o.ph)*o.amp;
    if(p.z>25){place(o,farZ());continue;}
    if(!o.hit&&!o.ghost&&dt>0&&Math.abs(p.z)<2.1+o.hd&&Math.abs(p.x-carX)<1.0+o.hw){
      o.hit=true;hits++;const loss=1.2+v/66*1.6,sh=useShield();if(!sh)idx*=1-loss/100;
      o.vel=new T.Vector3((p.x-carX>=0?1:-1)*(4+rnd()*4),6+v*.12,-v*.35);o.spin=(rnd()-.5)*14;
      burst(p.x,p.z,v);SFX.crash();if(!sh)breakCombo();speed*=.35;latV*=.3;shake=.6;
      toast('Bang! Crash',sh?'🛡️ Buyback covered the loss':`Santa Index ▼ ${loss.toFixed(1)}%`,sh);}}

  updateItems(dt,v,boost,brk);
  for(let i=0;i<SN;i++){sp[i*3+1]-=2.2*dt;sp[i*3+2]+=(v*.5+2)*dt;sp[i*3]+=Math.sin(t+i)*.4*dt;
    if(sp[i*3+1]<0||sp[i*3+2]>20){sp[i*3+1]=sp[i*3+1]<0?24:rnd()*24;sp[i*3+2]=-90+rnd()*20;sp[i*3]=(rnd()-.5)*80;}}
  snowG.attributes.position.needsUpdate=true;
  if(dt>0&&v>3)emit(Math.round((boost?14:off?16:6+Math.abs(latV)*.6)*(dt*60)*Math.min(1,v/30)),v,latV);
  for(let i=0;i<PN;i++){if(pl[i]<=0){pc[i*3]=pc[i*3+1]=pc[i*3+2]=0;continue;}
    pl[i]-=dt;pv[i*3+1]-=7*dt;pp[i*3]+=pv[i*3]*dt;pp[i*3+1]=Math.max(.05,pp[i*3+1]+pv[i*3+1]*dt);pp[i*3+2]+=pv[i*3+2]*dt;
    const f=Math.max(0,pl[i])*.6;pc[i*3]=f*.85;pc[i*3+1]=f*.9;pc[i*3+2]=f;}
  sprG.attributes.position.needsUpdate=sprG.attributes.color.needsUpdate=true;

  moon.position.set(car.position.x-10,18,car.position.z+8);moon.target.position.copy(car.position);

  // camera
  let m=mode; if(m==='auto')m=camSeq[Math.floor(t/5.5)%4];
  const c=car.position;
  if(m==='chase'){want.set(c.x*.6,2.4,8).add(new T.Vector3(0,0,c.z));look.set(c.x*.85,.9,c.z-4);}
  else if(m==='side'){want.set(c.x+7.5,1.3,c.z+.5);look.set(c.x,.8,c.z);}
  else if(m==='front'){want.set(c.x*.4+2,1.0,c.z-8.5);look.set(c.x,.8,c.z);}
  else if(m==='low'){want.set(c.x-3.2,.45,c.z+4.5);look.set(c.x,.7,c.z-1);}
  else{want.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(odist).add(c);want.y=Math.max(.3,want.y);look.set(c.x,.8,c.z);}
  const k=1-Math.exp(-(mode==='orbit'?12:m==='chase'?5:2.6)*Math.max(dt,1/60));
  cam.position.lerp(want,k); lookS.lerp(look,k);
  shake=Math.max(0,shake-dt*1.5);
  if(dt>0&&m!=='orbit'){const s=.012*(v/40)+shake*.25;cam.position.x+=(rnd()-.5)*s;cam.position.y+=(rnd()-.5)*s;}
  cam.lookAt(lookS);

  // index: follows speed (above ~122 km/h rises, below falls)
  if(dt>0){const vi=v>66?66+(v-66)*.5:v;   // streak speed above normal boost counts half toward the index
    let gr=(vi-34)/34*.0035;if(gr>0&&capexOn())gr*=1+.5*fxMult();if(gr>0&&tariffT>0)gr*=.5;idx*=1+(gr+(rnd()-.5)*.0006)*dt;}
  if(toastT>0){toastT-=dt||.016;if(toastT<=0)toastEl.classList.remove('show');}
  hudT+=dt;
  if(hudT>.12||!hist.length){hudT=0;hist.push(idx);if(hist.length>90)hist.shift();
    kmhEl.textContent=Math.round(v*3.6);
    dayEl.textContent=finished?'12/25':`12/${day}`;
    dleftEl.textContent=finished?'Merry Christmas!':`D-${25-day} · ${day}/${LAST}`;
    togoEl.textContent=finished?'':`Finish ${Math.max(0,Math.round(sLen-sDist))}m`;
    pfill.style.width=(finished?100:Math.min(100,sDist/sLen*100)).toFixed(1)+'%';
    tripEl.textContent=(dist/1000).toFixed(1)+'km · Crashes '+hits+(off?' · Snowbank!':'');
    idxEl.textContent=idx.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const p=(idx/base-1)*100;chgEl.textContent=(p>=0?'▲ ':'▼ ')+Math.abs(p).toFixed(2)+'%';chgEl.style.color=p>=0?'#3ee08f':'#ff4d5e';
    drawSpark();}

  comboEl.classList.toggle('show',!auto&&(combo>0||(key.X&&comboT>.25)));
  comboTxt.textContent=combo>=COMBO_MAX?'MAX STREAK ×5':combo?`BOOST STREAK ×${combo}`:'BOOST STREAK';
  comboFill.style.width=(combo>=COMBO_MAX?100:comboT/COMBO_STEP*100).toFixed(0)+'%';

  R.render(scene,cam);
}
frame();
return {
  pause(){setPause(true);},
  isPlaying:()=>startEl.classList.contains('hide')&&endEl.classList.contains('hide'),
};
}
return api;
}
