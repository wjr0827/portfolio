(() => {
  "use strict";
  const curtain = document.getElementById("portfolio-boot");
  if (!curtain?.open) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const start = Number(curtain.dataset.start);
  const meter = curtain.querySelector("[role=progressbar]");
  const count = curtain.querySelector(".boot-count span");
  const done = () => curtain.dispatchEvent(new Event("portfolio:finish"));
  let ready = 8;
  let last = -1;
  let raf = 0;
  let exitTimer = 0;

  function track(promise,weight) {
    Promise.resolve(promise).catch(() => {}).then(() => { ready += weight; });
  }
  const dom = document.readyState !== "loading" ? Promise.resolve() : new Promise(resolve => document.addEventListener("DOMContentLoaded",resolve,{once:true}));
  track(dom,38);
  const fonts = document.fonts ? Promise.all([
    document.fonts.load('400 32px "Archivo Black"',"WJR"),
    document.fonts.load('600 32px "Barlow Condensed"',"0123456789")
  ]) : Promise.resolve();
  track(fonts,24);

  const portrait = document.querySelector('img[data-boot-portrait],img[src*="portrait-cutout.webp"]') || new Image();
  if (!portrait.getAttribute("src") && !portrait.getAttribute("srcset")) {
    portrait.src = new URL("portrait-cutout.webp",document.currentScript.src).href;
  }
  const decoded = portrait.decode ? portrait.decode() : portrait.complete ? Promise.resolve() :
    new Promise(resolve => { portrait.addEventListener("load",resolve,{once:true}); portrait.addEventListener("error",resolve,{once:true}); });
  track(decoded,30);

  function update(value) {
    if (last === value) return;
    last = value;
    count.textContent = String(value).padStart(3,"0");
    meter.setAttribute("aria-valuenow",String(value));
    curtain.style.setProperty("--boot-progress",String(value/100));
  }
  function frame(now) {
    if (!curtain.open) return;
    if (reduce.matches) { done(); return; }
    const elapsed = Math.max(0,now-start);
    const reveal = Math.min(1,elapsed/800);
    const value = elapsed >= 1110 ? 100 : Math.floor(Math.min(ready,100*(1-Math.pow(1-reveal,1.15))));
    update(value);
    if (value < 100) { raf=requestAnimationFrame(frame); return; }
    curtain.classList.add("is-leaving");
    exitTimer = setTimeout(done,170);
  }
  window.addEventListener("portfolio:entered", () => { cancelAnimationFrame(raf); clearTimeout(exitTimer); },{once:true});
  raf = requestAnimationFrame(frame);
})();
