(() => {
  const main = document.querySelector(".sd-main");
  if (!main) return;
  const print = main.querySelector("[data-sd-print]");
  print.hidden = false;
  print.addEventListener("click", () => window.print());
  const format = main.querySelector("[data-sd-format]");
  const line = format.parentElement;
  const number = line.querySelector("[data-sd-value]");
  const unit = line.querySelector("[data-sd-unit]");
  let compact = false;
  function showValue(brief) {
    number.textContent = brief ? format.dataset.compact : format.dataset.full;
    unit.textContent = brief ? "万次" : "次";
  }
  format.hidden = false;
  format.addEventListener("click", () => {
    compact = !compact;
    showValue(compact);
    format.textContent = compact ? "完整数值" : "万次显示";
    format.setAttribute("aria-label",compact ? "显示完整数值" : "切换为万次显示");
    line.classList.remove("is-switching");
    requestAnimationFrame(() => line.classList.add("is-switching"));
  });
  window.addEventListener("beforeprint",() => showValue(false));
  window.addEventListener("afterprint",() => showValue(compact));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const historyVisit = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  if (!motion.matches && !historyVisit && !location.hash && !document.hidden) {
    animateTotal();
  }
  function animateTotal() {
    const target = number.parentElement;
    const total = Number(format.dataset.full.replace(/,/g,""));
    if (!Number.isFinite(total) || !target.animate) return;
    const scene = document.createElement("div");
    scene.className = "sd-intro-scene";
    scene.setAttribute("aria-hidden","true");
    const caption = document.createElement("div");
    caption.className = "sd-intro-caption";
    caption.textContent = main.querySelector(".sd-header h1").textContent+" · "+main.querySelector("#total-label").textContent;
    const card = document.createElement("div");
    card.className = "sd-intro-number";
    const digits = document.createElement("strong"), suffix = document.createElement("span");
    digits.textContent = "0"; suffix.textContent = unit.textContent;
    card.append(digits,suffix);
    scene.append(caption,card);
    document.body.append(scene);
    target.classList.add("sd-await-total");
    const listeners = new AbortController();
    const opts = {signal:listeners.signal,passive:true};
    let alive = true, raf = 0, flight, watchdog;
    function finish() {
      if (!alive) return;
      alive=false;cancelAnimationFrame(raf);clearTimeout(watchdog);
      listeners.abort(); flight?.cancel(); scene.remove();
      target.classList.remove("sd-await-total");
    }
    for (const event of ["pointerdown","keydown","wheel","touchstart","beforeprint","pagehide","resize"]) {
      window.addEventListener(event,finish,opts);
    }
    motion.addEventListener("change",finish,opts);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)finish();},opts);
    watchdog=setTimeout(finish,3500);

    function play() {
      if (!alive) return;
      const r=target.getBoundingClientRect();
      if (r.bottom<0 || r.top>innerHeight) {finish();return;}
      const valueStyle=getComputedStyle(number), unitStyle=getComputedStyle(unit);
      // Match the destination exactly, then scale up that same typographic box at centre stage.
      for(const prop of ["fontFamily","fontSize","fontWeight","fontStyle","lineHeight","letterSpacing","fontVariantNumeric"]){
        digits.style[prop]=valueStyle[prop];
        suffix.style[prop]=unitStyle[prop];
      }
      card.style.gap=getComputedStyle(target).gap;
      digits.textContent=format.dataset.full;
      const base=card.getBoundingClientRect();
      const scale=Math.min(innerWidth*.86/base.width,innerHeight*.35/base.height,2.25);
      card.style.width=base.width+"px";card.style.height=base.height+"px";
      const middleX=(innerWidth-base.width*scale)/2,middleY=(innerHeight-base.height*scale)/2;
      const from="translate("+middleX+"px,"+middleY+"px) scale("+scale+")";
      card.style.transform=from;
      caption.style.top=Math.max(20,middleY-38)+"px";
      digits.textContent="0";
      const started=performance.now(),duration=900;
      const formatter=new Intl.NumberFormat("en-US");
      function count(now){
        if(!alive)return;
        const progress=Math.min(1,Math.max(0,(now-started-64)/duration));
        const value=Math.round(total*(1-Math.pow(1-progress,2.15)));
        digits.textContent=formatter.format(progress===1?total:value);
        if(progress<1){raf=requestAnimationFrame(count);return;}
        const end=target.getBoundingClientRect();
        const to="translate("+end.left+"px,"+end.top+"px) scale(1)";
        scene.classList.add("is-landing");
        flight=card.animate([{transform:from},{transform:to}],{duration:400,easing:"cubic-bezier(.56,.02,.24,1)",fill:"forwards"});
        flight.onfinish=()=>{
          if(!alive)return;
          finish();
          document.body.animate([
            {transform:"translate(0,0)"},{transform:"translate(0,3px)",offset:.12},
            {transform:"translate(-2px,-2px)",offset:.3},{transform:"translate(1px,1px)",offset:.52},
            {transform:"translate(-.6px,0)",offset:.75},{transform:"translate(0,0)"}
          ],{duration:205,easing:"ease-out"});
        };
      }
      raf=requestAnimationFrame(count);
    }
    Promise.resolve(document.fonts?.ready).then(()=>{if(alive)raf=requestAnimationFrame(play);});
  }
  if (!window.IntersectionObserver || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const chart = main.querySelector(".sd-chart");
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      chart.classList.add("run");
      observer.disconnect();
    }
  },{threshold:0.2});
  observer.observe(chart);
})();
