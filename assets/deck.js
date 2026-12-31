/* Quant Trading Course — deck engine.
   Keys: ← → space  ·  O overview  ·  F fullscreen  ·  N notes  ·  T theme  ·  P print/PDF  ·  Home/End */
(() => {
  const stage = document.getElementById("stage");
  const slides = [...stage.querySelectorAll(".slide")];
  const W = 1600, H = 900;
  let cur = 0, step = 0;
  const title = document.body.dataset.deck || document.title;
  const num = document.body.dataset.num || "";

  // chrome
  const bar = el("div", { id: "bar" });
  const foot = el("div", { id: "foot" });
  const notes = el("div", { id: "notes" });
  const chrome = el("div", { id: "chrome" });
  chrome.innerHTML =
    `<a href="../index.html" title="All decks">◂ Course</a><span>${num ? num + " · " : ""}${title}</span><span class="sp"></span>` +
    `<button data-a="prev" title="Previous (←)">←</button><span id="ctr"></span><button data-a="next" title="Next (→)">→</button>` +
    `<button data-a="ov" title="Overview (O)">Grid</button><button data-a="notes" title="Speaker notes (N)">Notes</button>` +
    `<button data-a="theme" title="Theme (T)">Theme</button><button data-a="full" title="Fullscreen (F)">Full</button><button data-a="print" title="Save as PDF (P)">PDF</button>`;
  document.body.append(bar, chrome, notes);
  stage.append(foot);
  const ctr = chrome.querySelector("#ctr");

  function el(tag, attrs) { const e = document.createElement(tag); Object.assign(e, attrs || {}); return e; }

  const frags = (s) => [...s.querySelectorAll("[data-f]")].sort((a, b) => (+a.dataset.f || 0) - (+b.dataset.f || 0));
  const stepsOf = (s) => { const set = new Set(frags(s).map((f) => +f.dataset.f || 0)); return [...set].sort((a, b) => a - b); };

  function fit() {
    if (document.body.classList.contains("ov")) return;
    const k = Math.min(innerWidth / W, innerHeight / H);
    stage.style.transform = `scale(${k}) translate(-50%,-50%)`;
  }

  function show(i, st) {
    cur = Math.max(0, Math.min(slides.length - 1, i));
    const s = slides[cur], order = stepsOf(s);
    step = st == null ? 0 : Math.max(0, Math.min(order.length, st));
    slides.forEach((x, k) => x.classList.toggle("on", k === cur));
    frags(s).forEach((f) => f.classList.toggle("in", order.indexOf(+f.dataset.f || 0) < step));
    bar.style.width = ((cur + 1) / slides.length) * 100 + "%";
    ctr.textContent = `${cur + 1} / ${slides.length}`;
    foot.textContent = `${num ? num + " · " : ""}${title} · ${String(cur + 1).padStart(2, "0")}`;
    foot.style.display = s.classList.contains("cover") ? "none" : "";
    const n = s.querySelector("aside.notes");
    notes.innerHTML = n ? n.innerHTML : "<i>No notes for this slide.</i>";
    history.replaceState(null, "", "#" + (cur + 1));
    if (window.Viz) window.Viz.activate(s);
  }
  function next() { const order = stepsOf(slides[cur]); if (step < order.length) show(cur, step + 1); else if (cur < slides.length - 1) show(cur + 1, 0); }
  function prev() { if (step > 0) show(cur, step - 1); else if (cur > 0) show(cur - 1, stepsOf(slides[cur - 1]).length); }
  function overview(on) {
    document.body.classList.toggle("ov", on);
    stage.style.transform = "";
    if (on) slides[cur].scrollIntoView({ block: "center" }); else { fit(); show(cur, 99); }
  }
  function theme() {
    const r = document.documentElement, t = r.dataset.theme === "light" ? "dark" : "light";
    r.dataset.theme = t; try { localStorage.setItem("qtc-theme", t); } catch (e) {}
    if (window.Viz) window.Viz.activate(slides[cur]);
  }
  const act = {
    next, prev, ov: () => overview(!document.body.classList.contains("ov")), notes: () => notes.classList.toggle("on"), theme,
    full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),
    print: () => { if (window.Viz) window.Viz.all(); setTimeout(() => print(), 400); },
  };
  chrome.addEventListener("click", (e) => { const a = e.target.dataset && e.target.dataset.a; if (a) act[a](); });
  addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === "ArrowRight" || k === " " || k === "PageDown" || k === "Enter") { e.preventDefault(); next(); }
    else if (k === "ArrowLeft" || k === "PageUp" || k === "Backspace") { e.preventDefault(); prev(); }
    else if (k === "Home") show(0, 0); else if (k === "End") show(slides.length - 1, 99);
    else if (k === "o" || k === "O" || k === "Escape") { if (k !== "Escape" || document.body.classList.contains("ov")) act.ov(); }
    else if (k === "f" || k === "F") act.full(); else if (k === "n" || k === "N") act.notes();
    else if (k === "t" || k === "T") theme(); else if (k === "p" || k === "P") act.print();
  });
  stage.addEventListener("click", (e) => {
    if (document.body.classList.contains("ov")) { const s = e.target.closest(".slide"); if (s) { cur = slides.indexOf(s); overview(false); } return; }
    if (e.target.closest("a,button,video,.viz,input,select")) return;
    const r = stage.getBoundingClientRect(); (e.clientX - r.left) / r.width < 0.3 ? prev() : next();
  });
  let tx = null;
  addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; }, { passive: true });
  addEventListener("touchend", (e) => { if (tx == null) return; const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 50) d < 0 ? next() : prev(); tx = null; });
  addEventListener("resize", fit);
  addEventListener("hashchange", () => { const n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== cur) show(n - 1, 0); });

  // Slides with no full-height chart are scaled up until their content fills the frame.
  function autoFit() {
    slides.forEach((s) => {
      if (s.classList.contains("cover") || s.classList.contains("center") || s.querySelector(".viz:not(.short):not(.mid),video")) return;
      const body = [...s.children].filter((c) => !c.matches("aside,.src,.kicker,h2,.big") && getComputedStyle(c).position !== "absolute");
      if (!body.length) return;
      const src = s.querySelector(".src"), lim = (src ? src.offsetTop : H - 86) - 14;
      const bottom = () => { const r = s.getBoundingClientRect(), q = r.height / H; let m = 0;
        s.querySelectorAll(".card,.callout,table,.steps,.viz,p,li,h3,.formula,.stat").forEach((c) => { if (!c.closest("aside,.src")) m = Math.max(m, (c.getBoundingClientRect().bottom - r.top) / q); }); return m; };
      s.classList.add("measure");
      let k = 1.32; const set = (v) => body.forEach((c) => (c.style.zoom = v));
      for (; k > 1.001; k -= 0.04) { set(k); if (bottom() <= lim && s.scrollWidth <= W + 2 && ![...s.querySelectorAll(".card,.cols")].some((c) => c.scrollHeight > c.clientHeight + 4)) break; }
      if (k <= 1.001) set("");
      s.classList.remove("measure");
    });
  }
  try { const t = localStorage.getItem("qtc-theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
  autoFit();
  fit();
  show((parseInt(location.hash.slice(1), 10) || 1) - 1, 0);
})();
