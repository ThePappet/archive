/* Small WebGL viewer. Local geometry, local shaders; no CDN or third-party runtime. */
(() => {
  'use strict';
  const vertexSource=`attribute vec3 aPosition;attribute vec3 aNormal;attribute vec3 aColor;
    uniform mat4 uMVP;uniform mat4 uModel;varying vec3 vNormal;varying vec3 vColor;varying vec3 vPosition;
    void main(){vNormal=mat3(uModel)*aNormal;vColor=aColor;vPosition=(uModel*vec4(aPosition,1.)).xyz;gl_Position=uMVP*vec4(aPosition,1.);}`;
  const fragmentSource=`precision mediump float;varying vec3 vNormal;varying vec3 vColor;varying vec3 vPosition;uniform float uWire;
    void main(){vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;
      float key=max(dot(n,normalize(vec3(-3.,5.,4.))),0.);
      float fill=max(dot(n,normalize(vec3(4.,1.,-2.))),0.);
      float rim=pow(1.-abs(dot(n,normalize(vec3(0.,0.,6.)-vPosition))),3.);
      vec3 col=vColor*(.32+.8*key+.26*fill)+vec3(.05,.065,.045)*rim;
      col=pow(max(col,vec3(0.)),vec3(1./2.2));
      gl_FragColor=vec4(mix(col,vec3(.62,.83,.48),uWire),1.);}`;
  const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  function multiply(a,b){const r=new Float32Array(16);for(let c=0;c<4;c++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)r[c*4+row]+=a[k*4+row]*b[c*4+k];return r;}
  function rotation(x,y){const a=identity(),b=identity();a[5]=Math.cos(x);a[6]=Math.sin(x);a[9]=-Math.sin(x);a[10]=Math.cos(x);b[0]=Math.cos(y);b[2]=-Math.sin(y);b[8]=Math.sin(y);b[10]=Math.cos(y);return multiply(a,b);}
  function perspective(aspect){const f=1/Math.tan(38*Math.PI/360),near=.1,far=50;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);}
  class ArchiveViewer {
    constructor(canvas,callbacks={}){
      this.canvas=canvas;this.callbacks=callbacks;this.controller=new AbortController();this.fetchController=new AbortController();this.disposed=false;this.frame=0;this.ready=false;this.lastTime=0;this.drag=null;this.velocity=0;this._autoRotate=false;this._wireframe=false;this.yaw=-.5;this.pitch=.09;this.distance=6.4;
      this.gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
      if(!this.gl){callbacks.onError?.('Для просмотра включите аппаратное ускорение и WebGL в Chrome.');return;}
      try{this.setup();this.bindEvents();this.load();}catch(error){console.error(error);callbacks.onError?.('Не удалось запустить 3D-просмотр. Обновите страницу.');}
    }
    shader(type,source){const gl=this.gl,shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));this.shaders.push(shader);return shader;}
    setup(){const gl=this.gl;this.shaders=[];this.program=gl.createProgram();gl.attachShader(this.program,this.shader(gl.VERTEX_SHADER,vertexSource));gl.attachShader(this.program,this.shader(gl.FRAGMENT_SHADER,fragmentSource));gl.linkProgram(this.program);if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(this.program));gl.useProgram(this.program);this.uniforms={};for(const name of ['uMVP','uModel','uWire'])this.uniforms[name]=gl.getUniformLocation(this.program,name);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);this.resizeObserver=new ResizeObserver(()=>this.requestDraw());this.resizeObserver.observe(this.canvas);}
    async load(){try{if(!window.ARCHIVE_MODEL)throw Error('Geometry missing');const bytes=Uint8Array.from(atob(window.ARCHIVE_MODEL),c=>c.charCodeAt(0));const data=new Float32Array(bytes.buffer);if(this.disposed)return;if(!data.length||data.length%27)throw Error('Invalid mesh');const gl=this.gl;this.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);this.count=data.length/9;for(const [name,offset] of [['aPosition',0],['aNormal',12],['aColor',24]]){const loc=gl.getAttribLocation(this.program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,offset);}
      const edges=new Float32Array(this.count*2*9);let p=0;for(let i=0;i<data.length;i+=27){for(const v of [0,1,1,2,2,0]){edges.set(data.subarray(i+v*9,i+v*9+9),p);p+=9;}}this.edgeBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.edgeBuffer);gl.bufferData(gl.ARRAY_BUFFER,edges,gl.STATIC_DRAW);this.edgeCount=edges.length/9;this.ready=true;this.callbacks.onReady?.();this.requestDraw();
    }catch(error){if(this.disposed||error.name==='AbortError')return;console.error(error);this.callbacks.onError?.('Не удалось загрузить модель. Проверьте наличие assets/lighthouse.js и обновите страницу.');}}
    bindEvents(){const canvas=this.canvas,signal=this.controller.signal;
      canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;this.drag={x:e.clientX,y:e.clientY};this.velocity=0;canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});},{signal});
      canvas.addEventListener('pointermove',e=>{if(!this.drag)return;const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;this.yaw+=dx*.009;this.pitch=Math.max(-1.4,Math.min(1.4,this.pitch+dy*.008));this.velocity=dx*.00035;this.drag={x:e.clientX,y:e.clientY};this.requestDraw();},{signal});
      const release=()=>{this.drag=null;this.requestDraw();};canvas.addEventListener('pointerup',release,{signal});canvas.addEventListener('pointercancel',()=>{this.velocity=0;release();},{signal});canvas.addEventListener('lostpointercapture',release,{signal});
      canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(Math.max(-250,Math.min(250,e.deltaY))*.001));},{passive:false,signal});
      canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','0','Home'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')this.yaw-=.12;if(e.key==='ArrowRight')this.yaw+=.12;if(e.key==='ArrowUp')this.pitch=Math.max(-1.4,this.pitch-.1);if(e.key==='ArrowDown')this.pitch=Math.min(1.4,this.pitch+.1);if(e.key==='+'||e.key==='=')this.zoom(.9);if(e.key==='-')this.zoom(1.1);if(e.key==='0'||e.key==='Home')this.reset();this.requestDraw();},{signal});
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.ready=false;this.callbacks.onError?.('Графический контекст потерян. Обновите страницу для восстановления просмотра.');},{signal});
      document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(this.frame);this.frame=0;}else this.requestDraw();},{signal});
    }
    zoom(factor){this.distance=Math.max(3.4,Math.min(11,this.distance*factor));this.callbacks.onZoom?.(Math.round(6.4/this.distance*100));this.requestDraw();}
    reset(){this.yaw=-.5;this.pitch=.09;this.distance=6.4;this.velocity=0;this.autoRotate=false;this.wireframe=false;this.callbacks.onZoom?.(100);this.callbacks.onReset?.();this.requestDraw();}
    set autoRotate(value){this._autoRotate=value;this.requestDraw();}get autoRotate(){return this._autoRotate;}
    set wireframe(value){this._wireframe=value;this.requestDraw();}get wireframe(){return this._wireframe;}
    requestDraw(){if(!this.frame&&!this.disposed&&!document.hidden)this.frame=requestAnimationFrame(t=>this.draw(t));}
    draw(time){this.frame=0;if(!this.ready||this.disposed)return;const dt=Math.min(32,time-(this.lastTime||time));this.lastTime=time;
      if(!this.drag){if(this.autoRotate)this.yaw+=dt*.00022;else if(Math.abs(this.velocity)>.0001){this.yaw+=this.velocity*dt;this.velocity*=Math.pow(.92,dt/16);}}
      const gl=this.gl,canvas=this.canvas,ratio=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth*ratio)),h=Math.max(1,Math.round(canvas.clientHeight*ratio));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);
      const model=rotation(this.pitch,this.yaw),view=identity();view[14]=-this.distance;view[13]=-.05;const mvp=multiply(perspective(w/h),multiply(view,model));gl.uniformMatrix4fv(this.uniforms.uMVP,false,mvp);gl.uniformMatrix4fv(this.uniforms.uModel,false,model);gl.uniform1f(this.uniforms.uWire,this.wireframe?1:0);gl.bindBuffer(gl.ARRAY_BUFFER,this.wireframe?this.edgeBuffer:this.buffer);for(const [name,offset]of [['aPosition',0],['aNormal',12],['aColor',24]])gl.vertexAttribPointer(gl.getAttribLocation(this.program,name),3,gl.FLOAT,false,36,offset);gl.drawArrays(this.wireframe?gl.LINES:gl.TRIANGLES,0,this.wireframe?this.edgeCount:this.count);
      if(this.autoRotate||(!this.drag&&Math.abs(this.velocity)>.0001))this.requestDraw();
    }
    dispose(){this.disposed=true;this.controller.abort();this.fetchController.abort();this.resizeObserver?.disconnect();cancelAnimationFrame(this.frame);const gl=this.gl;if(gl){if(this.buffer)gl.deleteBuffer(this.buffer);if(this.edgeBuffer)gl.deleteBuffer(this.edgeBuffer);if(this.program)gl.deleteProgram(this.program);this.shaders?.forEach(s=>gl.deleteShader(s));gl.getExtension('WEBGL_lose_context')?.loseContext();}}
  }
  window.ArchiveViewer=ArchiveViewer;
})();
