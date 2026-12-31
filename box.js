/* Archive container v3. Real mesh geometry, PBR lighting and raycast controls.
   All textures and geometry are created locally; no runtime network requests. */
(() => {
'use strict';
const T=window.THREE, TAU=Math.PI*2, KEY='archive-mechanical-box-v4';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mod=(n,m)=>(n%m+m)%m;
const pipeLinks=[[1,2],[1,3],[2,3],[2,1],[3,2],[2,1],[3,2],[2,0],[0,2],[2,0],[0,2],[2,0],[0,1],[3,0],[0,1],[3,0]];
const pipeCells=Array.from({length:16},(_,i)=>i);
const targets=[0,4,2];
const initialPipes=[1,2,3,1,1,2,1,1,3,1,2,1,2,3,1,3];
class ArchiveBox {
 constructor(host,onOpen){
  this.host=host;this.onOpen=onOpen;this.abort=new AbortController();this.disposed=false;
  this.state={digits:[0,0,0],pipes:[...initialPipes],rings:[3,4,3],switches:[false,false,false,true,true,true,false,true,false],solved:[false,false,false,false]};
  try{
   const saved=JSON.parse(localStorage.getItem(KEY));
   const numeric=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isInteger(x)&&x>=0&&x<max);
   if(saved&&numeric(saved.digits,3,10)&&numeric(saved.pipes,16,4)&&numeric(saved.rings,3,8)&&Array.isArray(saved.switches)&&saved.switches.length===9&&saved.switches.every(x=>typeof x==='boolean')){
    this.state={digits:[...saved.digits],pipes:[...saved.pipes],rings:[...saved.rings],switches:[...saved.switches],solved:[false,false,false,false]};
   }
  }catch{}

  this.yaw=.62;this.elevation=.42;this.distance=10.8;this.targetYaw=this.yaw;this.targetElevation=this.elevation;this.targetDistance=this.distance;this.lookY=.05;this.targetLookY=.05;this.fitScale=1;
  this.tweens=[];this.clickables=[];this.lamps=[];this.panelLamps=[];this.geometries=new Map();this.materials=[];this.textures=[];this.ray=new T.Raycaster();this.pointer=new T.Vector2();this.clock=0;
  host.innerHTML='<section class="mechanical-stage"><div class="mechanical-vignette"></div><canvas class="mechanical-canvas" tabindex="0" aria-label="Объёмная коробка. Перетаскивание вращает, колесо приближает. Клавиши 1–4 показывают грани, 5 — люк, 6 — днище. Нажимайте на детали механизмов."></canvas><div class="mechanical-status sr-only" aria-live="polite"></div></section>';
  this.canvas=host.querySelector('canvas');this.status=host.querySelector('.mechanical-status');
  try{this.init();this.build();this.bind();this.check(false);this.resize();this.animate(0);}catch(error){console.error(error);this.status.classList.remove('sr-only');this.status.textContent='Не удалось включить 3D. Включите аппаратное ускорение браузера и обновите страницу.';}
 }
 init(){
  this.renderer=new T.WebGLRenderer({canvas:this.canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.outputColorSpace=T.SRGBColorSpace;
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
  this.scene=new T.Scene();this.scene.background=new T.Color(0x000000);this.camera=new T.PerspectiveCamera(36,1,.1,80);
  this.root=new T.Group();this.root.name='PT02_CONTAINER';this.scene.add(this.root);
  const room=new T.Scene();const roomMat=new T.MeshBasicMaterial({color:0x65705f,side:T.BackSide});room.add(new T.Mesh(new T.BoxGeometry(20,20,20),roomMat));
  for(const [x,y,z,w,h,color,intensity] of [[-5,4,3,4,8,0xd8e6cb,2],[5,3,0,3,6,0x8ae19a,2],[0,8,0,8,4,0xc7d7bd,2]]){const m=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity)});const p=new T.Mesh(new T.PlaneGeometry(w,h),m);p.position.set(x,y,z);p.lookAt(0,0,0);room.add(p);}
  const pmrem=new T.PMREMGenerator(this.renderer);this.environment=pmrem.fromScene(room,.06);this.scene.environment=this.environment.texture;pmrem.dispose();room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  this.scene.add(new T.HemisphereLight(0xc1d1b4,0x080b08,.8));
  const key=new T.DirectionalLight(0xd5e0c5,3);key.position.set(-4,7,6);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-4,right:4,top:4,bottom:-4,near:1,far:20});key.shadow.normalBias=.025;key.shadow.bias=-.0002;this.scene.add(key);
  const rim=new T.DirectionalLight(0x43c979,2.1);rim.position.set(4,4,-4);this.scene.add(rim);
  const fill=new T.DirectionalLight(0x91ad72,.6);fill.position.set(-4,0,-2);this.scene.add(fill);
  this.floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.17}));this.floor.rotation.x=-Math.PI/2;this.floor.position.y=-1.94;this.floor.receiveShadow=true;this.scene.add(this.floor);
  this.m={paint:this.mat(0x1b251b,.72,.46),panel:this.mat(0x111b12,.65,.52),edge:this.mat(0x3c4b38,.8,.37),dark:this.mat(0x080d08,.55,.5),rubber:this.mat(0x050805,.05,.83),brass:this.mat(0x738363,.8,.36),bright:this.mat(0xa6c48a,.65,.32),steel:this.mat(0x8c9c7c,.85,.28),red:this.mat(0x293b25,.65,.4),ivory:this.mat(0x9dc287,.3,.45),wire:this.mat(0x5c8851,.6,.4),green:this.mat(0x68ecac,.25,.2,0x24bf79,.8)};
 }
 mat(color,metalness=.5,roughness=.4,emissive=0,emissiveIntensity=0){const m=new T.MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity});this.materials.push(m);return m;}
 geometry(key,make){if(!this.geometries.has(key))this.geometries.set(key,make());return this.geometries.get(key);}
 mesh(parent,geo,mat,x=0,y=0,z=0){const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;}
 box(parent,w,h,d,x,y,z,mat,r=.04){r=Math.min(r,.012,w/3,h/3,d/3);const key=['b',w,h,d,r].join('/');const geo=this.geometry(key,()=>{const g=new T.BoxGeometry(w,h,d,6,6,6),p=g.attributes.position;const v=new T.Vector3(),q=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);q.set(clamp(v.x,-w/2+r,w/2-r),clamp(v.y,-h/2+r,h/2-r),clamp(v.z,-d/2+r,d/2-r));v.sub(q).normalize().multiplyScalar(r).add(q);p.setXYZ(i,v.x,v.y,v.z);}g.computeVertexNormals();return g;});return this.mesh(parent,geo,mat,x,y,z);}
 cyl(parent,r,d,x,y,z,mat,n=48){const geo=this.geometry(`c/${r}/${d}/${n}`,()=>{const g=new T.CylinderGeometry(r,r,d,n);g.rotateX(Math.PI/2);return g;});return this.mesh(parent,geo,mat,x,y,z);}
 torus(parent,r,t,x,y,z,mat,arc=TAU){return this.mesh(parent,this.geometry(`t/${r}/${t}/${arc}`,()=>new T.TorusGeometry(r,t,10,64,arc)),mat,x,y,z);}
 sphere(parent,r,x,y,z,mat){return this.mesh(parent,this.geometry('s/'+r,()=>new T.SphereGeometry(r,20,12)),mat,x,y,z);}
 rod(parent,a,b,r,mat){const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av);const g=this.geometry(`r/${r}/${delta.length()}`,()=>new T.CylinderGeometry(r,r,delta.length(),12));const o=this.mesh(parent,g,mat,...av.clone().add(bv).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;}
 cable(parent,points,mat,r=.025){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));const geo=new T.TubeGeometry(curve,40,r,8,false);return this.mesh(parent,geo,mat);}
 bolt(parent,x,y,z,size=.05){this.cyl(parent,size,.028,x,y,z,this.m.steel,6);this.box(parent,size*.92,.012,.008,x,y,z+.018,this.m.dark,.002);}
 label(parent,text,x,y,z,w=.8,h=.14,color='#9acb92',size=48){const c=document.createElement('canvas');c.width=1024;c.height=Math.max(64,Math.round(1024*h/w));const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.font=`600 ${c.height*.76}px "Consolas", monospace`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,c.width/2,c.height/2,c.width*.96);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());this.textures.push(tx);const mat=new T.MeshStandardMaterial({map:tx,transparent:true,roughness:.8,metalness:.1,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});this.materials.push(mat);const o=this.mesh(parent,new T.PlaneGeometry(w,h),mat,x,y,z);o.castShadow=false;return o;}
 action(group,id,fn){group.userData.action=fn;group.userData.control=id;this.clickables.push(group);return group;}
 rotateBy(object,key,delta){const t=this.tweens.find(t=>t.object===object&&t.key===key);this.tween(object,key,(t?t.to:object[key])+delta);}
 tween(object,key,to,duration=.3){const previous=this.tweens.find(t=>t.object===object&&t.key===key);if(previous)this.tweens.splice(this.tweens.indexOf(previous),1);this.tweens.push({object,key,from:object[key],to,start:this.clock,duration});}
 build(){
  const m=this.m;
  // Four thick enamel walls and a dark inner cavity; no fake CSS faces.
  this.faces=[];
  for(let i=0;i<4;i++){
   const f=this.group(this.root);f.rotation.y=i*Math.PI/2;f.userData.face=i;this.faces.push(f);
   this.box(f,2.98,2.98,.16,0,0,1.43,m.paint,.05);
   this.box(f,2.54,2.49,.08,0,-.015,1.55,m.rubber,.035);
   this.box(f,2.46,2.41,.10,0,-.015,1.60,m.panel,.035);
   for(const x of [-1.35,1.35])this.box(f,.15,2.94,.13,x,0,1.52,m.edge,.04);
   for(const y of [-1.35,1.35])this.box(f,2.76,.14,.13,0,y,1.52,m.edge,.035);
   for(const x of [-1.11,1.11])for(const y of [-1.08,1.08])this.bolt(f,x,y,1.67);
   const light=this.mat(0x39271a,.3,.2,0xff9a34,.08);this.panelLamps.push(light);
   this.cyl(f,.055,.03,.95,.96,1.68,m.brass);this.sphere(f,.037,.95,.96,1.70,light);this.cable(f,[[.95,.96,1.70],[1.14,1.20,1.66],[1.14,1.55,1.14]],m.wire,.017);
   // Grips and cast corner protectors have real depth.
   for(const y of [-1.29,1.29]){this.box(f,.58,.055,.075,0,y,1.64,m.brass,.015);for(const x of [-.24,.24])this.bolt(f,x,y,1.687,.025);}
  }
  for(const x of [-1.43,1.43])for(const z of [-1.43,1.43]){
   this.box(this.root,.23,3.12,.23,x,0,z,m.edge,.06);
   for(const y of [-1.48,1.48])this.box(this.root,.32,.25,.32,x,y,z,m.dark,.07);
   this.box(this.root,.32,.14,.32,x,-1.65,z,m.rubber,.04);
  }
  const bottom=this.group(this.root,0,-1.53,0);bottom.rotation.x=Math.PI/2;bottom.userData.face=5;
  this.box(bottom,2.92,2.92,.14,0,0,0,m.dark,.06);this.box(bottom,1.8,1.12,.035,0,0,.09,m.brass,.025);
  this.label(bottom,'СЕВЕР / ПТ–02',0,.32,.114,1.47,.16,'#192826');this.label(bottom,'S/N 031–1846–02',0,-.30,.114,1.44,.12,'#192826');
  for(let i=0;i<44;i++)this.box(bottom,i%3===0?.025:.011,.21,.005,-.7+i*.032,0,.115,m.dark,.001);
  for(const x of [-.8,.8])for(const y of [-.45,.45])this.bolt(bottom,x,y,.118,.026);
  this.codePuzzle();this.pipePuzzle();this.ringPuzzle();this.balancePuzzle();this.buildTop();this.buildLighthouse();this.buildNote();this.setupPost();
 }
 codePuzzle(){
  const f=this.faces[0],m=this.m;this.codeWheels=[];
  this.box(f,1.94,1.12,.06,0,.44,1.71,m.dark);
  this.label(f,'● =     ○ ↔',0,.95,1.755,1.22,.10);
  const clues=[['6 8 2','●'],['6 1 4','○'],['2 0 6','○ ○'],['7 3 8','×'],['7 8 0','○']];
  clues.forEach(([digits,marks],i)=>{const y=.77-i*.192;this.label(f,digits,-.30,y,1.755,.92,.14);this.label(f,marks,.56,y,1.755,.54,.13);});
  this.box(f,2.12,.77,.10,0,-.62,1.72,m.dark);
  for(let i=0;i<3;i++){
   const x=(i-1)*.65;this.box(f,.55,.69,.08,x,-.62,1.83,m.brass);
   const wheel=this.group(f,x,-.62,1.86);this.codeWheels.push(wheel);wheel.rotation.x=-this.state.digits[i]*TAU/10;
   const drum=this.cyl(wheel,.26,.43,0,0,0,m.dark);drum.rotation.y=Math.PI/2;
   for(const xx of [-.23,.23]){const r=this.torus(wheel,.26,.023,xx,0,0,m.brass);r.rotation.y=Math.PI/2;}
   for(let j=0;j<10;j++){const strip=this.group(wheel);strip.rotation.x=j*TAU/10;this.label(strip,String(j),0,0,.271,.32,.145,'#b8e4ab');this.box(strip,.37,.009,.01,0,.077,.259,m.steel,.002);}
   this.action(wheel,'digit-'+i,()=>{if(this.state.solved[0])return;this.state.digits[i]=mod(this.state.digits[i]+1,10);this.rotateBy(wheel.rotation,'x',-TAU/10);this.check();});
   this.box(f,.56,.12,.22,x,-.32,1.93,m.panel);this.box(f,.56,.12,.22,x,-.92,1.93,m.panel);
   const arrow=this.mesh(f,new T.ConeGeometry(.043,.08,3),m.bright,x+.285,-.62,1.99);arrow.rotation.z=Math.PI/2;
  }
 }
 pipePuzzle(){
  const f=this.faces[1],m=this.m;this.pipeTiles=[];this.pipeMats=[];
  this.box(f,2.12,2.10,.08,0,-.015,1.72,m.dark);
  for(let k=0;k<16;k++){
   const x=(k%4-1.5)*.49,y=.72-Math.floor(k/4)*.49;
   this.box(f,.46,.46,.08,x,y,1.80,m.paint);
   const tile=this.group(f,x,y,1.87);tile.rotation.z=-this.state.pipes[k]*Math.PI/2;
   this.cyl(tile,.20,.05,0,0,0,m.dark);this.torus(tile,.20,.011,0,0,.035,m.brass);
   const material=this.mat(0x6c885c,.65,.35);this.pipeMats[k]=material;
   const dirs=[[0,.244],[.244,0],[0,-.244],[-.244,0]];
   for(const dir of pipeLinks[k])this.rod(tile,[0,0,.065],[...dirs[dir],.065],.025,material);
   this.cyl(tile,.045,.03,0,0,.067,m.steel,6);this.pipeTiles.push(tile);
   this.action(tile,'pipe-'+k,()=>{if(this.state.solved[1])return;this.state.pipes[k]=mod(this.state.pipes[k]+1,4);this.rotateBy(tile.rotation,'z',-Math.PI/2);this.check();});
  }
  this.rod(f,[-1.17,.23,1.935],[-.98,.23,1.935],.028,m.green);
  this.rod(f,[.98,.72,1.935],[1.17,.72,1.935],.028,m.brass);
  this.label(f,'＋',-1.14,.46,1.68,.14,.12);this.label(f,'◉',1.14,.94,1.68,.14,.12);
 }
 ringPuzzle(){
  const f=this.group(this.faces[2],0,-.10,0),m=this.m;this.rings=[];
  this.cyl(f,.94,.13,0,-.02,1.73,m.dark);this.torus(f,.94,.035,0,-.02,1.82,m.brass);
  this.box(f,.035,.23,.025,0,.86,1.86,m.ivory,.004);
  for(let i=0;i<3;i++){
   const r=.77-i*.225;const ring=this.group(f,0,-.02,1.87+i*.012);ring.rotation.z=this.state.rings[i]*Math.PI/4;this.rings.push(ring);
   const material=[m.brass,m.steel,m.brass][i];this.torus(ring,r,.075,0,0,0,material);
   for(let j=0;j<32;j++){const a=j*TAU/32;this.sphere(ring,.013,Math.sin(a)*r,Math.cos(a)*r,.066,m.dark);}
   this.box(ring,.065,.14,.035,0,r,.067,m.ivory,.008);
   const handle=this.cyl(ring,.055,.10,0,-r,.09,m.dark);this.cyl(ring,.04,.11,0,-r,.11,m.red);
   this.action(ring,'ring-'+i,()=>{if(this.state.solved[2])return;for(const j of [i,(i+1)%3]){this.state.rings[j]=mod(this.state.rings[j]+1,8);this.rotateBy(this.rings[j].rotation,'z',Math.PI/4);}this.check();});
  }
  this.cyl(f,.15,.14,0,-.02,1.96,m.steel,6);this.label(f,'↑',0,-.02,2.039,.18,.18,'#122110');
 }
 balancePuzzle(){
  const f=this.faces[3],m=this.m;this.switches=[];this.buttonLights=[];
  this.box(f,1.95,1.95,.09,0,-.04,1.72,m.dark);
  for(let i=0;i<9;i++){
   const x=(i%3-1)*.56,y=.53-Math.floor(i/3)*.56;
   this.box(f,.50,.50,.06,x,y,1.79,m.brass);
   const button=this.group(f,x,y,1.84);this.switches.push(button);
   this.box(button,.44,.44,.12,0,0,0,m.panel);
   const light=this.mat(0x103313,.3,.4,0x22dd66,.05);this.buttonLights.push(light);this.box(button,.28,.28,.02,0,0,.07,light);
   this.action(button,'switch-'+i,()=>{if(this.state.solved[3])return;for(let j=0;j<9;j++){if(Math.abs(Math.floor(i/3)-Math.floor(j/3))+Math.abs(i%3-j%3)<=1)this.state.switches[j]=!this.state.switches[j];}button.position.z=1.79;this.tween(button.position,'z',1.84,.23);this.check();});
  }
  // A miniature lit grid is the target; the cross shows the switch footprint.
  for(let i=0;i<9;i++)this.box(f,.038,.038,.01,(i%3-1)*.06,.96-Math.floor(i/3)*.06,1.80,m.green,.002);
  for(const [x,y] of [[0,0],[-1,0],[1,0],[0,1],[0,-1]])this.box(f,.025,.025,.01,x*.045,-1.02+y*.045,1.80,m.ivory,.002);
 }
 buildTop(){
  const m=this.m;this.top=this.group(this.root,0,1.52,0);this.top.rotation.x=-Math.PI/2;this.top.userData.face=4;
  const shape=new T.Shape();shape.moveTo(-1.45,-1.45);shape.lineTo(1.45,-1.45);shape.lineTo(1.45,1.45);shape.lineTo(-1.45,1.45);shape.closePath();const hole=new T.Path();hole.absarc(0,0,.91,0,TAU,true);shape.holes.push(hole);
  const geo=new T.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:true,bevelSize:.035,bevelThickness:.025,bevelSegments:3,steps:1,curveSegments:64});this.mesh(this.top,geo,m.paint);
  this.torus(this.top,.94,.07,0,0,.12,m.brass);this.torus(this.top,.89,.035,0,0,.12,m.rubber);
  this.hinge=this.group(this.top,-.94,0,.14);this.hatch=this.group(this.hinge,.94,0,0);this.hatch.name='HATCH';
  this.cyl(this.hatch,.88,.14,0,0,0,m.edge);this.cyl(this.hatch,.79,.07,0,0,.09,m.paint);this.torus(this.hatch,.78,.026,0,0,.13,m.brass);
  for(let j=0;j<12;j++){const a=j*TAU/12;this.bolt(this.hatch,Math.sin(a)*.83,Math.cos(a)*.83,.084,.032);}
  for(const x of [-.95,.95]){this.box(this.top,.27,.25,.15,x,0,.18,m.dark,.035);this.box(this.top,.23,.13,.20,x,0,.25,m.brass,.03);}
  this.cyl(this.hatch,.16,.31,0,0,.28,m.steel);this.cyl(this.hatch,.24,.09,0,0,.21,m.brass,8);
  this.valve=this.group(this.hatch,0,0,.46);this.valve.name='VALVE';
  this.torus(this.valve,.54,.064,0,0,0,m.red);this.torus(this.valve,.54,.018,0,0,.052,m.bright);
  for(let i=0;i<5;i++){const a=i*TAU/5;this.rod(this.valve,[Math.sin(a)*.10,Math.cos(a)*.10,0],[Math.sin(a)*.51,Math.cos(a)*.51,0],.035,m.red);this.sphere(this.valve,.074,Math.sin(a)*.54,Math.cos(a)*.54,0,m.red);}
  this.cyl(this.valve,.12,.13,0,0,.015,m.brass,6);this.bolt(this.valve,0,0,.09,.055);
  this.action(this.valve,'valve',()=>this.turnValve());
  for(let i=0;i<4;i++){
   const [x,y]=[[1.14,-1.14],[1.14,1.14],[-1.14,1.14],[-1.14,-1.14]][i];
   this.cable(this.top,[[x,y,.17],[x*.86,y*.86,.18],[x*.85,y*.5,.17],[x*.61,y*.4,.18]],m.rubber,.041);
   this.cable(this.top,[[x+.06,y,.19],[x*.86+.06,y*.86,.20],[x*.85+.06,y*.5,.20],[x*.61,y*.4,.20]],m.wire,.018);
   this.cyl(this.top,.15,.12,x,y,.18,m.dark);this.cyl(this.top,.13,.06,x,y,.26,m.brass);
   const material=this.mat(0x4d291a,.15,.22,0xff7c1c,.08);this.lamps.push(material);
   this.sphere(this.top,.095,x,y,.30,material);
   for(const s of [-1,1])this.rod(this.top,[x+s*.095,y-.10,.27],[x+s*.095,y+.10,.35],.013,m.steel);
  }
  const hingePin=this.cyl(this.top,.09,.65,-.94,0,.17,m.steel);hingePin.rotation.x=Math.PI/2;
 }
 buildLighthouse(){
  const data=new Float32Array(Uint8Array.from(atob(window.ARCHIVE_MODEL),c=>c.charCodeAt(0)).buffer);
  const interleaved=new T.InterleavedBuffer(data,9),geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.InterleavedBufferAttribute(interleaved,3,0));geo.setAttribute('normal',new T.InterleavedBufferAttribute(interleaved,3,3));geo.setAttribute('color',new T.InterleavedBufferAttribute(interleaved,3,6));geo.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.08,side:T.DoubleSide});this.materials.push(material);
  this.lighthouse=this.group(this.root);this.lighthouse.name='LIGHTHOUSE_ELEVATOR';this.lighthouse.visible=false;
  const model=this.mesh(this.lighthouse,geo,material);model.name='USER_LIGHTHOUSE';this.lighthouseModel=model;model.scale.setScalar(.78);
  const platform=this.cyl(this.lighthouse,.81,.08,0,-1.40,0,this.m.dark);platform.rotation.x=Math.PI/2;
  const rim=this.torus(this.lighthouse,.78,.018,0,-1.355,0,this.m.green);rim.rotation.x=Math.PI/2;
  this.innerLight=new T.PointLight(0x58ff92,0,5,2);this.innerLight.position.set(0,1.6,0);this.root.add(this.innerLight);
 }
 setupPost(){
  this.renderTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true});
  if(this.renderer.capabilities.isWebGL2)this.renderTarget.samples=4;
  this.postScene=new T.Scene();this.postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  this.postMaterial=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{source:{value:this.renderTarget.texture},time:{value:0},resolution:{value:new T.Vector2(1,1)},reducedMotion:{value:matchMedia('(prefers-reduced-motion: reduce)').matches?1:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
   precision highp float;
   varying vec2 vUv;uniform sampler2D source;uniform vec2 resolution;uniform float time;uniform float reducedMotion;
   float random(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
   vec3 film(vec3 c){return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);}
   void main(){
    vec2 centered=vUv-.5;vec2 uv=.5+centered*(1.+.022*dot(centered,centered));
    if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
    vec3 col=texture2D(source,uv).rgb;
    vec2 d=vec2(2.5)/resolution;
    vec3 glow=max(texture2D(source,uv+vec2(d.x,0.)).rgb-1.1,0.)+max(texture2D(source,uv-vec2(d.x,0.)).rgb-1.1,0.)+max(texture2D(source,uv+vec2(0.,d.y)).rgb-1.1,0.)+max(texture2D(source,uv-vec2(0.,d.y)).rgb-1.1,0.);
    col=film(col+glow*.035);
    col=pow(col,vec3(1./2.2));
    float scan=.965+.035*sin(vUv.y*resolution.y*2.0944);
    float grain=random(floor(vUv*resolution)+floor(time*12.)*(1.-reducedMotion));
    col*=scan*(.985+.03*grain)*(1.-.28*dot(centered,centered));
    gl_FragColor=vec4(col,1.);
   }`});
  this.postQuad=new T.Mesh(new T.PlaneGeometry(2,2),this.postMaterial);this.postScene.add(this.postQuad);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');const pixels=ctx.createImageData(128,128);let seed=42;
  for(let i=0;i<pixels.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const v=90+(seed%70);pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255;}
  ctx.putImageData(pixels,0,0);const texture=new T.CanvasTexture(canvas);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(5,5);this.textures.push(texture);
  for(const mat of [this.m.paint,this.m.panel]){mat.bumpMap=texture;mat.bumpScale=.009;mat.needsUpdate=true;}
 }

 pipeReach(){
  const dirs=this.state.pipes.map((r,i)=>pipeLinks[i].map(d=>mod(d+r,4)));
  const reached=new Set(),queue=[];if(dirs[4].includes(3)){reached.add(4);queue.push(4);}
  while(queue.length){const i=queue.shift(),row=Math.floor(i/4),col=i%4;for(const d of dirs[i]){const nr=row+[-1,0,1,0][d],nc=col+[0,1,0,-1][d];if(nr<0||nr>3||nc<0||nc>3)continue;const k=nr*4+nc;if(!reached.has(k)&&dirs[k].includes(mod(d+2,4))){reached.add(k);queue.push(k);}}}
  return {reached,solved:reached.has(3)&&dirs[3].includes(1)};
 }
 check(save=true){
  const pipe=this.pipeReach();
  const result=[this.state.digits.every((n,i)=>n===targets[i]),pipe.solved,this.state.rings.every(n=>n===0),this.state.switches.every(Boolean)];
  for(let i=0;i<4;i++){const was=this.state.solved[i];this.state.solved[i]=result[i];const yes=this.state.solved[i];for(const m of [this.lamps[i],this.panelLamps[i]]){m.color.setHex(yes?0x147744:0x452a1e);m.emissive.setHex(yes?0x00bd50:0xff7c1c);m.emissiveIntensity=yes?.7:.06;}if(!was&&yes&&save)this.say(['Код принят','Цепь замкнута','Фазы совмещены','Баланс найден'][i]);}
  this.pipeMats.forEach((m,i)=>{const on=pipe.reached.has(i);m.color.setHex(on?0x68d88c:0x6c885c);m.emissive.setHex(on?0x20bb62:0);m.emissiveIntensity=on?.8:0;});
  this.buttonLights.forEach((m,i)=>{const on=this.state.switches[i];m.color.setHex(on?0x1b7c36:0x0b170c);m.emissiveIntensity=on?.8:.015;});
  if(this.state.solved.every(Boolean)&&save)this.say('Четыре из четырёх. Поверните вентиль.');
  if(save)try{localStorage.setItem(KEY,JSON.stringify(this.state));}catch{}
 }
 say(text){this.status.textContent=text;clearTimeout(this.messageTimer);this.messageTimer=setTimeout(()=>{if(!this.disposed)this.status.textContent='';},3500);}
 turnValve(){
  if(this.opening)return;
  if(!this.state.solved.every(Boolean)){this.tween(this.valve.rotation,'z',this.valve.rotation.z+.10,.1);clearTimeout(this.lockTimer);this.lockTimer=setTimeout(()=>{if(!this.disposed)this.tween(this.valve.rotation,'z',0,.22);},130);return;}
  this.opening=true;this.targetElevation=.32;this.targetYaw=.45;this.targetDistance=11.2;this.targetLookY=.55;
  this.tween(this.valve.rotation,'z',this.valve.rotation.z+TAU*1.6,1.6);
  this.lidTimer=setTimeout(()=>{if(!this.disposed){this.tween(this.hinge.rotation,'y',-1.85,1.8);this.innerLight.intensity=2;}},1200);
  this.revealTimer=setTimeout(()=>{if(!this.disposed){this.noteGroup.visible=true;this.tween(this.noteGroup.position,'y',2.30,1.6);}},2800);
  this.noteTimer=setTimeout(()=>{if(!this.disposed){this.noteReady=true;this.say('Из коробки появилась записка. Нажмите на неё или нажмите Enter.');this.canvas.setAttribute('aria-label','Записка из коробки. Нажмите на неё или нажмите Enter, чтобы прочитать.');}},4400);
 }
 buildNote(){
  this.noteGroup=this.group(this.root);this.noteGroup.visible=false;this.noteGroup.rotation.y=.45;this.noteGroup.rotation.z=-.055;
  const paper=this.mat(0xd0d5b6,.03,.92);const ink=this.mat(0x243b26,.1,.8);
  this.box(this.noteGroup,1.12,.78,.024,0,0,0,paper,.003);
  this.label(this.noteGroup,'ПТ–02',-.16,.23,.016,.65,.13,'#26452c');
  for(const [w,y] of [[.72,.05],[.62,-.04],[.45,-.13]])this.box(this.noteGroup,w,.009,.005,-.09,y,.017,ink,.001);
  this.cyl(this.noteGroup,.095,.025,.36,-.22,.025,this.m.dark);this.torus(this.noteGroup,.068,.008,.36,-.22,.041,this.m.green);
  const fold=new T.Shape();fold.moveTo(.39,.39);fold.lineTo(.56,.22);fold.lineTo(.39,.22);fold.closePath();this.mesh(this.noteGroup,new T.ShapeGeometry(fold),this.m.ivory,0,0,.022);
  this.action(this.noteGroup,'note',()=>this.showNote());
 }
 showNote(){
  if(!this.noteReady||this.noteDialog||this.noteRead)return;
  const dialog=document.createElement('dialog');this.noteDialog=dialog;dialog.className='object-note';
  dialog.setAttribute('aria-labelledby','object-note-title');
  dialog.innerHTML='<div class="note-paper"><div class="note-letterhead"><span>ОТДЕЛ УЧЁТА</span><span>ПТ–02</span></div><h2 id="object-note-title">Выдача объекта</h2><p class="note-reveal">Резервный адрес выбран не случайно. Эта выдача — для тебя.</p><p>Объект лежит на кухне,<br><strong>в верхнем правом ящике.</strong></p><p class="note-greeting">С Новым годом!</p><div class="note-stamp" aria-hidden="true">ВЫДАЧА РАЗРЕШЕНА</div><button id="close-object-note" type="button">Закрыть записку</button></div>';
  this.host.querySelector('.mechanical-stage').append(dialog);
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>{dialog.remove();this.noteDialog=null;if(this.disposed)return;this.noteRead=true;this.noteReady=false;this.noteGroup.visible=false;this.canvas.focus({preventScroll:true});this.revealLighthouse();};
  dialog.showModal();dialog.querySelector('button').focus();
 }
 revealLighthouse(){
  if(this.revealStarted)return;this.revealStarted=true;
  this.targetLookY=1.1;this.targetDistance=13;this.targetElevation=.37;
  this.lighthouse.visible=true;this.tween(this.lighthouse.position,'y',3.2,3.0);
  this.departTimer=setTimeout(()=>{if(!this.disposed)this.departBox();},3250);
 }
 departBox(){
  this.revealed=true;this.departing=true;this.scene.updateMatrixWorld(true);this.scene.attach(this.lighthouse);
  this.targetLookY=0;this.targetDistance=7.8;this.targetElevation=.09;this.targetYaw=.5;
  this.tween(this.root.position,'y',-10,2.7);this.tween(this.lighthouse.position,'y',0,2.7);
  this.lighthouse.children.forEach(child=>{if(child!==this.lighthouseModel){child.material=child.material.clone();child.material.transparent=true;this.tween(child.material,'opacity',0,1.8);}});
  this.collectionTimer=setTimeout(()=>{
    if(this.disposed)return;this.root.visible=false;this.innerLight.intensity=0;this.collectionMode=true;this.autoRotate=false;this.wireframe=false;
    this.lighthouse.children.forEach(child=>{if(child!==this.lighthouseModel)child.visible=false;});
    this.canvas.setAttribute('aria-label','Маяк. Перетащите для вращения, колесо меняет масштаб.');
    this.onOpen?.(this);
  },2850);
 }
 resetCollection(){
  this.autoRotate=false;this.setWireframe(false);this.targetYaw=.5;this.targetElevation=.09;this.targetDistance=7.8;this.targetLookY=0;
  this.collectionOverlay?.querySelectorAll('[aria-pressed]').forEach(button=>button.setAttribute('aria-pressed','false'));
 }
 setWireframe(value){this.wireframe=value;this.lighthouseModel.material.wireframe=value;}
 pick(clientX,clientY){const rect=this.canvas.getBoundingClientRect();this.pointer.set((clientX-rect.left)/rect.width*2-1,-(clientY-rect.top)/rect.height*2+1);this.pointer.multiplyScalar(1.+.0055*this.pointer.lengthSq());this.ray.setFromCamera(this.pointer,this.camera);return this.ray.intersectObject(this.root,true)[0];}
 control(hit){let obj=hit?.object;while(obj){if(obj.userData.action)return obj;obj=obj.parent;}return null;}
 face(hit){let obj=hit?.object;while(obj){if(Number.isInteger(obj.userData.face))return obj.userData.face;obj=obj.parent;}return null;}
 focusFace(i){if(i===null)return;this.targetYaw=i<4?i*Math.PI/2:0;while(this.targetYaw-this.yaw>Math.PI)this.targetYaw-=TAU;while(this.targetYaw-this.yaw<-Math.PI)this.targetYaw+=TAU;this.targetElevation=i===4?1.42:i===5?-1.42:.05;this.targetDistance=8.7;}
 bind(){
  const signal=this.abort.signal;this.pointers=new Map();
  this.canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;this.canvas.focus({preventScroll:true});this.canvas.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});this.down={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false,control:this.control(this.pick(e.clientX,e.clientY))};this.pinching=this.pointers.size>1;},{signal});
  this.canvas.addEventListener('pointermove',e=>{
   if(!this.pointers.has(e.pointerId)){const c=this.control(this.pick(e.clientX,e.clientY));this.canvas.style.cursor=c?'pointer':'grab';return;}
   const old=[...this.pointers.values()];this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(this.pointers.size===2){const next=[...this.pointers.values()];const a=Math.hypot(old[0].x-old[1].x,old[0].y-old[1].y),b=Math.hypot(next[0].x-next[1].x,next[0].y-next[1].y);this.targetDistance=clamp(this.targetDistance*a/Math.max(b,1),this.collectionMode?4.2:7,15);this.down.moved=true;return;}
   if(!this.down)return;const d=this.down;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)d.moved=true;if(d.moved){this.targetYaw-=(e.clientX-d.lastX)*.009;this.targetElevation=clamp(this.targetElevation+(e.clientY-d.lastY)*.008,-1.47,1.47);this.canvas.style.cursor='grabbing';}d.lastX=e.clientX;d.lastY=e.clientY;
  },{signal});
  this.canvas.addEventListener('pointerup',e=>{const d=this.down;this.pointers.delete(e.pointerId);if(this.pointers.size===1){const remaining=[...this.pointers.values()][0];this.down={x:remaining.x,y:remaining.y,lastX:remaining.x,lastY:remaining.y,moved:true,control:null};}if(d&&!d.moved&&!this.pinching&&(!this.opening||d.control?.userData.control==='note')){d.control?.userData.action();}if(!this.pointers.size){this.down=null;this.pinching=false;}this.canvas.style.cursor='grab';},{signal});
  for(const type of ['pointercancel','lostpointercapture'])this.canvas.addEventListener(type,e=>{this.pointers.delete(e.pointerId);if(!this.pointers.size)this.down=null;},{signal});
  this.canvas.addEventListener('dblclick',e=>{const hit=this.pick(e.clientX,e.clientY);if(!this.opening&&!this.control(hit))this.focusFace(this.face(hit));},{signal});
  this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.targetDistance=clamp(this.targetDistance+e.deltaY*.004,this.collectionMode?4.2:7,15);},{signal,passive:false});
  this.canvas.addEventListener('keydown',e=>{if(e.key==='Enter'&&this.noteReady){e.preventDefault();this.showNote();return;}if(this.noteDialog)return;if(/^[1-6]$/.test(e.key)&&!this.opening){this.focusFace(+e.key-1);e.preventDefault();}if(e.key==='ArrowLeft')this.targetYaw-=.15;if(e.key==='ArrowRight')this.targetYaw+=.15;if(e.key==='ArrowUp')this.targetElevation=clamp(this.targetElevation+.12,-1.47,1.47);if(e.key==='ArrowDown')this.targetElevation=clamp(this.targetElevation-.12,-1.47,1.47);if(this.collectionMode&&['+','=','-'].includes(e.key)){e.preventDefault();this.targetDistance=clamp(this.targetDistance*(e.key==='-'?1.12:.89),4.2,15);}if(e.key==='Home'){if(this.collectionMode)this.resetCollection();else if(!this.opening){this.targetYaw=.62;this.targetElevation=.42;this.targetDistance=10.8;}}if(e.key.startsWith('Arrow'))e.preventDefault();},{signal});
  this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.say('Графический контекст потерян. Обновите страницу.');},{signal});
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.host);
 }
 resize(){const w=this.host.clientWidth,h=this.host.clientHeight||innerHeight;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.fov=w<h?2*Math.atan(Math.tan(Math.PI/10)/(w/h))*180/Math.PI:36;this.camera.updateProjectionMatrix();if(this.renderTarget){const size=this.renderer.getDrawingBufferSize(new T.Vector2());this.renderTarget.setSize(size.x,size.y);this.postMaterial.uniforms.resolution.value.copy(size);}}
 animate(ms){if(this.disposed)return;this.clock=ms/1000;const dt=Math.min(.05,(ms-(this.lastTime||ms))/1000);this.lastTime=ms;if(this.collectionMode&&this.autoRotate&&!this.down)this.targetYaw+=dt*.22;const alpha=1-Math.exp(-dt*12);this.yaw+=(this.targetYaw-this.yaw)*alpha;this.elevation+=(this.targetElevation-this.elevation)*alpha;this.distance+=(this.targetDistance-this.distance)*alpha;
  const fit=(this.departing||this.collectionMode)&&this.camera.aspect<.75?.68:1;this.fitScale+=(fit-this.fitScale)*alpha;const viewDistance=this.distance*this.fitScale;this.camera.position.set(Math.sin(this.yaw)*Math.cos(this.elevation)*viewDistance,Math.sin(this.elevation)*viewDistance,Math.cos(this.yaw)*Math.cos(this.elevation)*viewDistance);this.lookY+=(this.targetLookY-this.lookY)*alpha;this.camera.position.y+=this.lookY;this.camera.lookAt(0,this.lookY,0);
  this.tweens=this.tweens.filter(t=>{const p=clamp((this.clock-t.start)/t.duration,0,1),v=1-(1-p)**3;t.object[t.key]=t.from+(t.to-t.from)*v;return p<1;});
  if(this.collectionMode){const zoom=Math.round(7.8/this.distance*100);if(zoom!==this.lastZoom){this.lastZoom=zoom;this.onCollectionZoom?.(zoom);}}this.postMaterial.uniforms.time.value=this.clock;this.renderer.setRenderTarget(this.renderTarget);this.renderer.render(this.scene,this.camera);this.renderer.setRenderTarget(null);this.renderer.render(this.postScene,this.postCamera);this.frame=requestAnimationFrame(t=>this.animate(t));
 }
 dispose(){this.disposed=true;this.abort.abort();cancelAnimationFrame(this.frame);for(const t of ['messageTimer','lockTimer','lidTimer','revealTimer','finishTimer','noteTimer','departTimer','collectionTimer','collectionMessageTimer'])clearTimeout(this[t]);if(this.noteDialog){this.noteDialog.onclose=null;this.noteDialog.close();this.noteDialog.remove();}this.collectionOverlay?.remove();this.resizeObserver?.disconnect();const geometries=new Set(),materials=new Set();this.scene?.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.textures.forEach(t=>t.dispose());this.environment?.dispose();this.renderTarget?.dispose();this.postMaterial?.dispose();this.postQuad?.geometry.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();}
}
window.ArchiveBox=ArchiveBox;
})();

