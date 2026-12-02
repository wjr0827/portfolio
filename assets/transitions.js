(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const storageKey = "wjr-project-navigation-v1";
  const namePrefix = "wjr-flight:";
  const page = location.origin + location.pathname;
  let outbound = null;
  let nativeTransition = false;
  let marked = null;
  let previousPage = null;
  let exitLink = null;

  function save(record) {
    const json = JSON.stringify(record);
    try { sessionStorage.setItem(storageKey, json); } catch {}
    if (location.protocol === "file:" && (!window.name || window.name.startsWith(namePrefix))) {
      window.name = namePrefix + json;
    }
  }

  function read() {
    try {
      const json = window.name.startsWith(namePrefix) ? window.name.slice(namePrefix.length) : sessionStorage.getItem(storageKey);
      const record = JSON.parse(json || "null");
      return record && record.to === page && Date.now() - record.time < 12000 ? record : null;
    } catch { return null; }
  }

  function clear() {
    try { sessionStorage.removeItem(storageKey); } catch {}
    if (window.name.startsWith(namePrefix)) window.name = "";
  }

  function route(url) {
    return url.origin === location.origin && url.protocol === location.protocol &&
      !url.hash && /\.html$/i.test(url.pathname) && !/\/(?:presentations\/|projects\/(?:06-nanhai|07-coffee)\.html)/i.test(url.pathname);
  }

  function mark(el) {
    if (marked) marked.style.removeProperty("view-transition-name");
    marked = el;
    if (el) el.style.viewTransitionName = "project-frame";
  }

  function mediaFor(key) {
    if (!key || !/^[a-z0-9-]+$/i.test(key)) return null;
    return document.querySelector('[data-project-destination="'+key+'"],.arch-project[data-project-key="'+key+'"] .arch-media-open img');
  }

  function visible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 12 && rect.top < innerHeight - 12;
  }

  function makeRecord(url, link, event) {
    const article = link?.closest(".arch-project");
    const detail = document.querySelector("[data-project-destination]");
    const backToCategory = detail && /\/cat-[\w-]+\.html$/.test(url.pathname);
    const key = article?.dataset.projectKey || (backToCategory ? detail.dataset.projectDestination : "");
    const media = mediaFor(key);
    const heading = article?.querySelector("h2") || document.querySelector(".case-intro h1");
    const el = visible(media) ? media : visible(heading) ? heading : link;
    const r = el?.getBoundingClientRect();
    const x = event?.detail ? event.clientX : r ? r.x + r.width / 2 : innerWidth / 2;
    const y = event?.detail ? event.clientY : r ? r.y + r.height / 2 : innerHeight / 2;
    return { from:page, to:url.origin + url.pathname, time:Date.now(), key,
      point:[x/innerWidth,y/innerHeight], rect:r ? [r.x,r.y,r.width,r.height] : null, mode:el === media ? "media" : "title",
      image:media && el === media ? (media.currentSrc && media.tagName === "IMG" ? media.currentSrc : media.poster) : "",
      title:heading?.textContent.trim() || "" };
  }

  function sharedElement(record) {
    const media = mediaFor(record?.key);
    if (!media) return null;
    if (visible(media) && record.mode !== "title") return media;
    const title = media.closest("article")?.querySelector("h2") || document.querySelector(".case-intro h1");
    if (visible(title)) return title;
    return visible(exitLink) ? exitLink : null;
  }

  document.addEventListener("click", event => {
    if (reduced.matches || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
    const url = new URL(link.href, location.href);
    if (!route(url) || url.pathname === location.pathname) return;
    exitLink = link;
    outbound = makeRecord(url, link, event);
    save(outbound);
    mark(sharedElement(outbound));
  });

  window.addEventListener("pageswap", event => {
    if (reduced.matches) return;
    const next = event.activation?.entry?.url;
    if (!outbound && next && route(new URL(next))) {
      outbound = makeRecord(new URL(next), null, null);
      save(outbound);
    }
    if (event.viewTransition && outbound) {
      mark(sharedElement(outbound));
      event.viewTransition.finished.finally(() => mark(null)).catch(() => {});
    }
  });

  window.addEventListener("pagereveal", event => {
    const record = read();
    if (!event.viewTransition || !record || reduced.matches) return;
    nativeTransition = true;
    mark(sharedElement(record));
    event.viewTransition.finished.finally(() => mark(null)).catch(() => {});
  });

  window.addEventListener("pagehide", () => {
    if (outbound || !previousPage || reduced.matches) return;
    // Back in engines without pageswap. A mismatched route discards this snapshot.
    const url = new URL(previousPage, location.href);
    if (route(url)) save(makeRecord(url, null, null));
  });

  function fly(record) {
    const target = sharedElement(record);
    if (!target || !record.rect || !visible(target) || !target.animate) return;
    const [x,y,w,h] = record.rect;
    const end = target.getBoundingClientRect();
    if (!w || !h || !end.width || !end.height) return;
    const image = record.image && target.matches("img,video");
    const proxy = document.createElement(image ? "img" : "span");
    proxy.setAttribute("aria-hidden","true");
    proxy.className = "project-flight";
    if (image) {
      proxy.src = record.image;
      proxy.alt = "";
    } else {
      proxy.textContent = record.title;
      proxy.style.font = getComputedStyle(document.querySelector(".case-intro h1") || target).font;
      proxy.style.background = "#100c16";
      proxy.style.color = "#f8f0ff";
      proxy.style.overflow = "hidden";
    }
    Object.assign(proxy.style,{left:end.x+"px",top:end.y+"px",width:end.width+"px",height:end.height+"px"});
    document.body.append(proxy);
    const start = "translate("+(x-end.x)+"px,"+(y-end.y)+"px) scale("+(w/end.width)+","+(h/end.height)+")";
    const animation = proxy.animate([{transform:start,opacity:.95},{transform:"none",opacity:0}], {
      duration:275,easing:"cubic-bezier(.17,.68,.22,1)",fill:"both"
    });
    animation.finished.finally(() => proxy.remove()).catch(() => {});
  }

  // A brief transparent wave crosses the live page without sampling project imagery.
  function ripple(point) {
    if (document.hidden || reduced.matches) return;
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl",{alpha:true,antialias:false,depth:false,stencil:false,powerPreference:"low-power"});
    if (!gl) return;
    canvas.className = "transition-ripple";
    canvas.setAttribute("aria-hidden","true");
    canvas.width = Math.max(1,Math.round(innerWidth * .5));
    canvas.height = Math.max(1,Math.round(innerHeight * .5));
    const program = gl.createProgram();
    const shaders = [];
    const buffer = gl.createBuffer();
    let released = false;
    function release() {
      if (released) return;
      released = true;
      window.removeEventListener("pagehide", release);
      document.removeEventListener("visibilitychange", visibility);
      canvas.remove();
      if (!gl.isContextLost()) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        shaders.forEach(shader => gl.deleteShader(shader));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    }
    function visibility() { if (document.hidden) release(); }
    const vertex = "attribute vec2 p; varying vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
    const fragment = `precision mediump float;
      varying vec2 uv; uniform vec2 center; uniform float ratio; uniform float t;
      void main(){
        float dist=length((uv-center)*vec2(ratio,1.));
        float wave=dist-t*length(vec2(ratio,1.));
        float arc=1.-smoothstep(.0,.028,abs(wave));
        float wake=1.-smoothstep(.0,.16,abs(wave+.06));
        float opacity=(.24*arc+.08*wake)*sin(3.14159*t);
        vec3 tint=mix(vec3(.718,.549,1.),vec3(1.,.412,.722),arc);
        gl_FragColor=vec4(tint*opacity,opacity);
      }`;
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader,source); gl.compileShader(shader); gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) { release(); return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program,"p");
    gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    gl.uniform2f(gl.getUniformLocation(program,"center"),point[0],1-point[1]);
    gl.uniform1f(gl.getUniformLocation(program,"ratio"),canvas.width/canvas.height);
    const time = gl.getUniformLocation(program,"t");
    gl.viewport(0,0,canvas.width,canvas.height);
    document.body.append(canvas);
    window.addEventListener("pagehide",release,{once:true});
    document.addEventListener("visibilitychange",visibility);
    const start = performance.now();
    function frame(now) {
      if (released) return;
      const t = Math.min(1,(now-start)/240);
      if (t >= 1 || document.hidden || reduced.matches || gl.isContextLost()) { release(); return; }
      gl.uniform1f(time,t); gl.drawArrays(gl.TRIANGLES,0,3);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function arrive() {
    const record = read();
    outbound = null;
    exitLink = null;
    if (!record || reduced.matches) { mark(null); return; }
    previousPage = record.from;
    requestAnimationFrame(() => {
      clear();
      if (!nativeTransition) fly(record);
      ripple(record.point);
      nativeTransition = false;
    });
  }
  window.addEventListener("pageshow", arrive);

  function pointer() {
    const dot = document.createElement("span");
    const ring = document.createElement("span");
    dot.className = ring.className = "portfolio-pointer";
    dot.innerHTML = '<i class="portfolio-dot"></i>';
    ring.innerHTML = '<i class="portfolio-ring">查看</i>';
    dot.setAttribute("aria-hidden","true"); ring.setAttribute("aria-hidden","true");
    document.body.append(dot,ring);
    const root = document.documentElement;
    root.classList.add("portfolio-pointer-ready");
    let x=0,y=0,rx=0,ry=0,raf=0,active=false,magnet=null;
    function resetMagnet() {
      if (magnet) magnet.style.removeProperty("translate");
      magnet = null;
    }
    function hide() {
      active = false;
      root.removeAttribute("data-pointer-active");
      dot.classList.remove("is-shown"); ring.classList.remove("is-shown");
      resetMagnet(); cancelAnimationFrame(raf); raf=0;
    }
    function frame() {
      rx += (x-rx)*.16; ry += (y-ry)*.16;
      ring.style.transform = "translate3d("+rx+"px,"+ry+"px,0)";
      raf = Math.abs(x-rx)+Math.abs(y-ry)>.2 ? requestAnimationFrame(frame) : 0;
    }
    document.addEventListener("pointermove", event => {
      const target = event.target;
      if (event.pointerType !== "mouse" || !fine.matches || reduced.matches || !document.hasFocus() || target.closest("input,textarea,select,video,[contenteditable=true],dialog[open],iframe")) {
        hide(); return;
      }
      x = event.clientX; y = event.clientY;
      dot.style.transform = "translate3d("+x+"px,"+y+"px,0)";
      if (!active) {
        rx=x; ry=y; active=true;
        dot.classList.add("is-shown"); ring.classList.add("is-shown");
        root.setAttribute("data-pointer-active","");
      }
      const view = !!target.closest(".arch-open,[data-image],.case-img-btn,[data-cursor=view],.case-next,[data-project-key] a[href*='projects/']");
      ring.classList.toggle("is-view",view); dot.classList.toggle("is-view",view);
      const next = document.documentElement.hasAttribute("data-control-motion") ? null : target.closest("[data-magnetic]");
      if (next !== magnet) resetMagnet();
      if (next) {
        magnet=next;
        const r = next.getBoundingClientRect();
        const dx = Math.max(-5,Math.min(5,(x-r.left-r.width/2)*.13));
        const dy = Math.max(-4,Math.min(4,(y-r.top-r.height/2)*.18));
        next.style.translate = dx.toFixed(1)+"px "+dy.toFixed(1)+"px";
      }
      if (!raf) raf=requestAnimationFrame(frame);
    },{passive:true});
    document.addEventListener("pointerout", event => { if (!event.relatedTarget) hide(); });
    document.addEventListener("keydown", hide);
    window.addEventListener("blur", hide);
    window.addEventListener("pagehide", hide);
    reduced.addEventListener("change", hide);
    fine.addEventListener("change", hide);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",pointer,{once:true}); else pointer();
  document.addEventListener("pointerup", event => {
    if (event.pointerType === "touch" && !reduced.matches && event.target.closest?.(".arch-open,[data-magnetic]")) navigator.vibrate?.(8);
  },{passive:true});
})();
