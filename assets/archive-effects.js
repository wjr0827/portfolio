(() => {
  "use strict";
  const fine = matchMedia("(pointer:fine) and (prefers-reduced-motion:no-preference)");
  const scriptURL = document.currentScript.src;
  const cards = [...document.querySelectorAll(".arch-route")];
  const routeList = document.querySelector(".arch-route-list");
  if (window.gsap && window.ScrollTrigger && routeList && fine.matches) {
    gsap.fromTo(cards, {y:20,opacity:0.86}, {
      y:0,opacity:1,stagger:0.07,duration:.55,ease:"power3.out",clearProps:"transform,opacity",
      scrollTrigger:{trigger:routeList,start:"top 90%",once:true}
    });
  }

  // Share one lazily allocated context between all visible exhibition images.
  const vs = `
    precision mediump float;
    attribute vec2 aUV;
    varying vec2 vUV;
    uniform vec2 pointer;
    uniform float strength;
    void main() {
      vUV = aUV;
      vec2 delta = aUV - pointer;
      float r = max(.0001,length(delta));
      float lens = exp(-r*r*22.) * strength;
      vec2 edge = smoothstep(vec2(0.),vec2(.12),min(aUV,1.-aUV));
      vec2 warped = aUV + delta * lens * .22 * edge.x * edge.y;
      gl_Position = vec4(2.*warped.x-1.,1.-2.*warped.y,0.,1.);
    }
  `;
  const fs = `
    precision mediump float;
    uniform sampler2D photo;
    uniform vec2 pictureScale;
    uniform vec2 pointer;
    uniform float strength;
    varying vec2 vUV;
    void main() {
      vec2 uv = (vUV-.5) * pictureScale + .5;
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))) {
        gl_FragColor=vec4(0.);
        return;
      }
      vec2 delta = vUV-pointer;
      float lens = exp(-dot(delta,delta)*22.) * strength;
      vec2 offset = (delta*.032+vec2(.003,0.))*lens;
      vec4 c = texture2D(photo,uv);
      c.r=texture2D(photo,uv+offset).r;
      c.b=texture2D(photo,uv-offset).b;
      gl_FragColor=c;
    }
  `;
  const canvas = document.createElement("canvas");
  canvas.className = "arch-gpu";
  canvas.setAttribute("aria-hidden","true");
  let renderer, offlineImages, holder = null, activeImage, ticket = 0, request = 0;
  let strength = 0, target = 0, x = .5, y = .5, smoothX = .5, smoothY = .5;

  function createRenderer() {
    const gl = canvas.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:"low-power"});
    if (!gl) return;
    const program = gl.createProgram();
    [vs,fs].forEach((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const vertices = [];
    for (let j=0;j<16;j++) for (let i=0;i<24;i++) {
      const a=i/24,b=j/16,c=(i+1)/24,d=(j+1)/16;
      vertices.push(a,b,c,b,a,d,c,b,c,d,a,d);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    const coord = gl.getAttribLocation(program,"aUV");
    gl.enableVertexAttribArray(coord);
    gl.vertexAttribPointer(coord,2,gl.FLOAT,false,0,0);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program,"photo"),0);
    const pointer = gl.getUniformLocation(program,"pointer");
    const amplitude = gl.getUniformLocation(program,"strength");
    const scale = gl.getUniformLocation(program,"pictureScale");
    return {
      upload(image) { gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image); },
      draw() {
        const rect = activeImage.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const w=activeImage.clientWidth, h=activeImage.clientHeight, dpr=Math.min(devicePixelRatio,1.25);
        const targetW=Math.max(1,Math.round(w*dpr)), targetH=Math.max(1,Math.round(h*dpr));
        if (canvas.width!==targetW || canvas.height!==targetH) {
          canvas.width=targetW; canvas.height=targetH;
          canvas.style.width=w+"px"; canvas.style.height=h+"px";
          gl.viewport(0,0,targetW,targetH);
        }
        const ratio = (w/h)/(activeImage.naturalWidth/activeImage.naturalHeight);
        gl.uniform2f(scale,Math.max(1,ratio),Math.max(1,1/ratio));
        gl.uniform2f(pointer,smoothX,smoothY);
        gl.uniform1f(amplitude,strength);
        gl.drawArrays(gl.TRIANGLES,0,vertices.length/2);
      }
    };
  }
  function getOfflineMap() {
    if (!offlineImages) offlineImages = new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.src=new URL("archive-previews.js",scriptURL).href;
      script.onload=() => resolve(window.portfolioArchivePreviews);
      script.onerror=reject;
      document.head.append(script);
    });
    return offlineImages;
  }
  async function textureFor(img) {
    if (location.protocol!=="file:") { await img.decode(); return img; }
    const sources=await getOfflineMap();
    const upload=new Image();
    upload.src=sources[img.getAttribute("src")];
    await upload.decode();
    return upload;
  }
  function frame() {
    request=0;
    if (!holder || !renderer || !activeImage) return;
    strength+=(target-strength)*.2;
    smoothX+=(x-smoothX)*.2;
    smoothY+=(y-smoothY)*.2;
    if (target===0 && strength<.012) {
      canvas.remove(); holder=null; activeImage=null;
      return;
    }
    renderer.draw();
    if (Math.abs(target-strength)+Math.abs(x-smoothX)+Math.abs(y-smoothY)>.003) request=requestAnimationFrame(frame);
  }
  function schedule() { if (!request) request=requestAnimationFrame(frame); }
  function point(event, node) {
    const r=node.getBoundingClientRect();
    x=(event.clientX-r.left)/r.width; y=(event.clientY-r.top)/r.height;
  }
  document.querySelectorAll(".arch-frame-picture,.arch-media-open").forEach(node=>{
    node.addEventListener("pointerenter",async event=>{
      if (!fine.matches || event.pointerType==="touch") return;
      const id=++ticket;
      const img=node.querySelector("img");
      try {
        const tex=await textureFor(img);
        if (id!==ticket || !node.matches(":hover")) return;
        if (renderer===undefined) renderer=createRenderer() || null;
        if (!renderer) return;
        renderer.upload(tex);
        holder=node; activeImage=img;
        holder.append(canvas);
        point(event,node);
        smoothX=x; smoothY=y; strength=0; target=1;
        schedule();
      } catch { /* The original picture remains visible if GPU upload is unavailable. */ }
    });
    node.addEventListener("pointermove",event=>{ if (holder===node) {point(event,node);schedule();} });
    node.addEventListener("pointerleave",()=>{ ++ticket; if(holder===node){target=0;schedule();} });
  });
  fine.addEventListener("change",event=>{if(!event.matches){++ticket;target=0;schedule();}});
})();
