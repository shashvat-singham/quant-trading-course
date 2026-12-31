/* Quant Trading Course — animated visualisations.
   Usage: <div class="viz" data-viz="paths" data-caption="..." data-opts='{"mu":0.08}'></div>
   Every picture drawn from generated numbers carries a "Simulated" badge; pass data-real for charts of quoted figures. */
(() => {
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = () => ({ ink: css("--ink"), ink2: css("--ink2"), ink3: css("--ink3"), line: css("--line"), panel: css("--panel"), panel2: css("--panel2"),
    acc: css("--accent"), good: css("--good"), bad: css("--bad"), warn: css("--warn"),
    s: [css("--s1"), css("--s2"), css("--s3"), css("--s4"), css("--s5"), css("--s6"), css("--s7"), css("--s8")] });
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const lerp = (a, b, t) => a + (b - a) * t;
  const fmt = (v, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const F = (px, w = 500) => `${w} ${px}px ${css("--font") || "system-ui"}`;
  const M = (px, w = 500) => `${w} ${px}px ${css("--mono") || "monospace"}`;

  // ---------- drawing helpers ----------
  function frame(g, w, h, pad) { return { x: pad.l, y: pad.t, w: w - pad.l - pad.r, h: h - pad.t - pad.b }; }
  function grid(g, c, b, { ymin, ymax, ticks = 4, yfmt = (v) => fmt(v), xl = [], title } = {}) {
    g.strokeStyle = c.line; g.lineWidth = 1; g.fillStyle = c.ink3; g.font = M(13); g.textBaseline = "middle"; g.textAlign = "right";
    for (let i = 0; i <= ticks; i++) { const v = lerp(ymin, ymax, i / ticks), y = b.y + b.h - (i / ticks) * b.h;
      g.globalAlpha = .55; g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x + b.w, y); g.stroke(); g.globalAlpha = 1; g.fillText(yfmt(v), b.x - 10, y); }
    g.textAlign = "center"; g.textBaseline = "top";
    xl.forEach((t, i) => g.fillText(t, b.x + (xl.length === 1 ? .5 : i / (xl.length - 1)) * b.w, b.y + b.h + 10));
    if (title) { g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = c.ink2; g.font = F(15, 600); g.fillText(title, b.x, b.y - 14); }
  }
  function line(g, pts, color, lw = 2, upTo = 1, dash) {
    const n = Math.max(2, Math.floor(pts.length * upTo)); g.beginPath(); g.setLineDash(dash || []);
    for (let i = 0; i < n; i++) i ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1]);
    g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); g.setLineDash([]);
    return pts[n - 1];
  }
  function area(g, pts, base, color, alpha, upTo = 1) {
    const n = Math.max(2, Math.floor(pts.length * upTo)); g.beginPath(); g.moveTo(pts[0][0], base);
    for (let i = 0; i < n; i++) g.lineTo(pts[i][0], pts[i][1]); g.lineTo(pts[n - 1][0], base); g.closePath();
    g.globalAlpha = alpha; g.fillStyle = color; g.fill(); g.globalAlpha = 1;
  }
  function label(g, t, x, y, color, opt = {}) { g.font = opt.font || F(15, 600); g.fillStyle = color; g.textAlign = opt.align || "left"; g.textBaseline = opt.base || "middle"; g.fillText(t, x, y); }
  function dot(g, x, y, color, r = 5, ring) { g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fillStyle = ring; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); }
  function rrect(g, x, y, w, h, r) { r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2); g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  const sx = (b, i, n) => b.x + (i / (n - 1)) * b.w;
  const sy = (b, v, lo, hi) => b.y + b.h - ((v - lo) / (hi - lo)) * b.h;
  function legend(g, c, items, x, y) { g.font = F(14, 500); g.textBaseline = "middle"; g.textAlign = "left";
    items.forEach(([t, col]) => { g.fillStyle = col; rrect(g, x, y - 5, 16, 10, 3); g.fill(); g.fillStyle = c.ink2; g.fillText(t, x + 23, y); x += g.measureText(t).width + 50; }); }

  // ---------- data generators ----------
  function walk(r, n, mu, sig, start = 100) { const o = [start]; for (let i = 1; i < n; i++) o.push(o[i - 1] * Math.exp((mu - sig * sig / 2) / 252 + (sig / Math.sqrt(252)) * gauss(r))); return o; }
  const extent = (arrs) => { let lo = Infinity, hi = -Infinity; arrs.forEach((a) => a.forEach((v) => { if (v < lo) lo = v; if (v > hi) hi = v; })); return [lo, hi]; };

  // ---------- the pictures: each (g, w, h, t, o, st) with t = 0..1 draw-in, st.T = seconds since start ----------
  const V = {};

  // Many accounts trading the same per-trade edge: where they end up.
  V.paths = (g, w, h, t, o, st) => {
    const c = C(), b = frame(g, w, h, { l: 70, r: 120, t: 46, b: 44 }), n = o.days || 504, k = o.n || 40;
    if (!st.d) { const r = rng(o.seed || 7); st.d = Array.from({ length: k }, () => walk(r, n, (o.mu ?? 0) + (o.sigma ?? 0.35) ** 2 / 2, o.sigma ?? 0.35)); }
    const [lo, hi] = extent(st.d), e = ease(t);
    grid(g, c, b, { ymin: lo, ymax: hi, yfmt: (v) => fmt(v), xl: ["start", "year 1", "year 2"], title: o.title || "Account value, start = 100" });
    const y100 = sy(b, 100, lo, hi); g.strokeStyle = c.ink3; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(b.x, y100); g.lineTo(b.x + b.w, y100); g.stroke(); g.setLineDash([]);
    let up = 0;
    st.d.forEach((p) => { const win = p[n - 1] >= 100; up += win; g.globalAlpha = .5; line(g, p.map((v, i) => [sx(b, i, n), sy(b, v, lo, hi)]), win ? c.good : c.bad, 1.3, e); g.globalAlpha = 1; });
    if (e > .98) { label(g, `${up} of ${k} above start`, b.x + b.w + 12, b.y + 16, c.good); label(g, `${k - up} below`, b.x + b.w + 12, b.y + 40, c.bad); }
  };

  // Equity on top, underwater (drawdown) below: two panels, one time axis.
  V.drawdown = (g, w, h, t, o, st) => {
    const c = C(), n = o.days || 756;
    if (!st.d) { const r = rng(o.seed || 21); const p = walk(r, n, o.mu ?? 0.18, o.sigma ?? 0.22); let pk = p[0]; st.d = p; st.dd = p.map((v) => { pk = Math.max(pk, v); return (v / pk - 1) * 100; }); }
    const top = { x: 70, y: 46, w: w - 100, h: (h - 130) * .6 }, bot = { x: 70, y: top.y + top.h + 46, w: w - 100, h: (h - 130) * .4 };
    const [lo, hi] = extent([st.d]), mdd = Math.min(...st.dd), e = ease(t);
    grid(g, c, top, { ymin: lo, ymax: hi, ticks: 3, title: "Equity (start = 100)" });
    grid(g, c, bot, { ymin: Math.floor(mdd / 5) * 5, ymax: 0, ticks: 2, yfmt: (v) => fmt(v) + "%", xl: ["year 0", "year 1", "year 2", "year 3"], title: "Drawdown from the last peak" });
    const pe = st.d.map((v, i) => [sx(top, i, n), sy(top, v, lo, hi)]); area(g, pe, top.y + top.h, c.s[0], .12, e); line(g, pe, c.s[0], 2, e);
    const lowB = Math.floor(mdd / 5) * 5, pd = st.dd.map((v, i) => [sx(bot, i, n), sy(bot, v, lowB, 0)]); area(g, pd, bot.y, c.bad, .25, e); line(g, pd, c.bad, 2, e);
    if (e > .98) { const i = st.dd.indexOf(mdd); dot(g, pd[i][0], pd[i][1], c.bad, 5, c.panel); label(g, `worst ${fmt(mdd, 1)}%`, pd[i][0] + 12, pd[i][1] - 4, c.ink); }
  };

  // A live limit order book: resting bids and asks, then a market order walks the book.
  V.book = (g, w, h, t, o, st) => {
    const c = C(), rows = 9, r = st.r || (st.r = rng(5)), T = st.T;
    if (!st.q) { st.q = { b: Array.from({ length: rows }, (_, i) => 30 + r() * 60 + i * 9), a: Array.from({ length: rows }, (_, i) => 30 + r() * 60 + i * 9) }; st.next = 0; }
    if (T > st.next) { st.next = T + .12; ["b", "a"].forEach((s) => { const i = Math.floor(r() * rows); st.q[s][i] = Math.max(8, st.q[s][i] + (r() - .5) * 26); }); }
    const cyc = (T % 7) / 7, eat = cyc > .55 && cyc < .9 ? (cyc - .55) / .35 : 0;   // a buy order sweeping asks
    const mid = w / 2, rowH = Math.min(38, (h - 140) / rows), top = 62, max = 160, bw = mid - 130, px = o.price || 24500, tick = o.tick || 0.05;
    label(g, "BIDS · buyers waiting", mid - 60, 34, c.good, { align: "right", font: M(13, 600) }); label(g, "ASKS · sellers waiting", mid + 60, 34, c.bad, { font: M(13, 600) });
    let need = eat * 260, filled = 0, cost = 0;
    for (let i = 0; i < rows; i++) { const y = top + i * rowH;
      const qb = st.q.b[i], qa = st.q.a[i], take = Math.min(qa, need); need -= take; filled += take; cost += take * (px + (i + 1) * tick);
      g.fillStyle = c.good; g.globalAlpha = .22 + .5 * (1 - i / rows); rrect(g, mid - 56 - (qb / max) * bw, y, (qb / max) * bw, rowH - 6, 5); g.fill();
      g.fillStyle = c.bad; g.globalAlpha = .22 + .5 * (1 - i / rows); rrect(g, mid + 56, y, ((qa - take) / max) * bw, rowH - 6, 5); g.fill();
      if (take > 0) { g.globalAlpha = .9; g.fillStyle = c.acc; rrect(g, mid + 56 + ((qa - take) / max) * bw, y, (take / max) * bw, rowH - 6, 5); g.fill(); }
      g.globalAlpha = 1; label(g, fmt(px - i * tick, 2), mid - 6, y + rowH / 2 - 3, c.ink2, { align: "right", font: M(13) }); label(g, fmt(px + (i + 1) * tick, 2), mid + 6, y + rowH / 2 - 3, c.ink2, { font: M(13) });
    }
    const y = top + rows * rowH + 22;
    label(g, `spread ${fmt(tick, 2)}`, mid, y, c.ink3, { align: "center", font: M(13) });
    if (filled > 0) label(g, `market buy fills ${fmt(filled)} lots at avg ${fmt(cost / filled, 2)} · slippage ${fmt(cost / filled - px - tick, 2)}`, mid, y + 26, c.acc, { align: "center", font: F(16, 600) });
    else label(g, "a large market order is about to arrive…", mid, y + 26, c.ink3, { align: "center", font: F(15) });
  };

  // Generic bars. o.items = [[label, value, colorIndex?]], o.unit, o.title, o.neg allowed
  V.bars = (g, w, h, t, o) => {
    const c = C(), it = o.items || [], horiz = !!o.h, e = ease(t), vals = it.map((x) => x[1]), hi = Math.max(0, ...vals) * 1.12, lo = Math.min(0, ...vals) * 1.12;
    const u = o.unit || "", d = o.d ?? 0, col = (x, i) => typeof x[2] === "string" ? c[x[2]] : c.s[x[2] ?? (o.same ? 0 : i % 8)];
    if (horiz) { const b = frame(g, w, h, { l: o.left || 250, r: 90, t: o.title ? 50 : 22, b: 22 }), rh = b.h / it.length;
      if (o.title) label(g, o.title, 24, 26, c.ink2, { font: F(15, 600) });
      const x0 = b.x + ((0 - lo) / (hi - lo)) * b.w;
      it.forEach((x, i) => { const y = b.y + i * rh + rh * .2, bw = ((x[1]) / (hi - lo)) * b.w * e; g.fillStyle = col(x, i); rrect(g, bw < 0 ? x0 + bw : x0, y, Math.abs(bw), Math.min(34, rh * .6), 4); g.fill();
        label(g, x[0], b.x - 14, y + Math.min(34, rh * .6) / 2, c.ink2, { align: "right", font: F(16) }); label(g, fmt(x[1] * e, d) + u, x0 + bw + (bw < 0 ? -8 : 8), y + Math.min(34, rh * .6) / 2, c.ink, { align: bw < 0 ? "right" : "left", font: M(15, 600) }); });
      return; }
    const b = frame(g, w, h, { l: 70, r: 26, t: 50, b: 56 }); grid(g, c, b, { ymin: lo, ymax: hi, yfmt: (v) => fmt(v, d) + u, title: o.title });
    const bw = Math.min(90, (b.w / it.length) * .56), y0 = sy(b, 0, lo, hi);
    it.forEach((x, i) => { const cx = b.x + ((i + .5) / it.length) * b.w, y = sy(b, x[1] * e, lo, hi); g.fillStyle = col(x, i); rrect(g, cx - bw / 2, Math.min(y, y0), bw, Math.abs(y0 - y), 4); g.fill();
      label(g, fmt(x[1] * e, d) + u, cx, x[1] >= 0 ? y - 14 : y + 16, c.ink, { align: "center", font: M(15, 600) }); label(g, x[0], cx, b.y + b.h + 22, c.ink2, { align: "center", font: F(15) }); });
  };

  // Generic lines. o.series = [{name, data:[..]}], o.xl labels, o.unit
  V.lines = (g, w, h, t, o) => {
    const c = C(), S = o.series || [], b = frame(g, w, h, { l: 76, r: 150, t: 50, b: 44 }), [lo0, hi0] = extent(S.map((s) => s.data));
    const lo = o.min ?? lo0 - (hi0 - lo0) * .06, hi = o.max ?? hi0 + (hi0 - lo0) * .06, e = ease(t), u = o.unit || "", d = o.d ?? 0;
    grid(g, c, b, { ymin: lo, ymax: hi, yfmt: (v) => fmt(v, d) + u, xl: o.xl || [], title: o.title });
    S.forEach((s, k) => { const n = s.data.length, p = s.data.map((v, i) => [sx(b, i, n), sy(b, v, lo, hi)]), last = line(g, p, c.s[s.c ?? k], 2.4, e, s.dash ? [6, 6] : null);
      if (e > .98) { dot(g, last[0], last[1], c.s[s.c ?? k], 4, c.panel); label(g, s.name, last[0] + 12, last[1], c.ink2, { font: F(15, 600) }); } });
  };

  // Gross edge against cost at each holding horizon: the same idea, slower, survives.
  V.costs = (g, w, h, t, o) => {
    const c = C(), it = o.items || [["1 min", 0.4, 2.2], ["5 min", 0.9, 2.2], ["15 min", 1.8, 2.2], ["1 hour", 3.6, 2.2], ["4 hour", 7.5, 2.2], ["1 day", 16, 2.2]];
    const b = frame(g, w, h, { l: 70, r: 26, t: 84, b: 56 }), hi = Math.max(...it.map((x) => Math.max(x[1], x[2]))) * 1.15, e = ease(t), u = o.unit || " bp";
    grid(g, c, b, { ymin: 0, ymax: hi, yfmt: (v) => fmt(v, 0) + u, title: o.title || "Average move captured per trade against round-trip cost" });
    const gw = b.w / it.length, bw = Math.min(46, gw * .3);
    it.forEach((x, i) => { const cx = b.x + (i + .5) * gw, y1 = sy(b, x[1] * e, 0, hi), y2 = sy(b, x[2] * e, 0, hi), y0 = b.y + b.h;
      g.fillStyle = c.s[0]; rrect(g, cx - bw - 1, y1, bw, y0 - y1, 4); g.fill(); g.fillStyle = c.s[1]; rrect(g, cx + 1, y2, bw, y0 - y2, 4); g.fill();
      label(g, x[0], cx, y0 + 22, c.ink2, { align: "center", font: F(15) });
      if (e > .98) label(g, x[1] > x[2] ? "edge left" : "cost wins", cx, Math.min(y1, y2) - 14, x[1] > x[2] ? c.good : c.bad, { align: "center", font: M(12, 600) }); });
    legend(g, c, [["move captured", c.s[0]], ["cost", c.s[1]]], b.x, 28);
  };

  // Try N random rules, keep the best in-sample one: its out-of-sample result falls back to nothing.
  V.overfit = (g, w, h, t, o, st) => {
    const c = C(), N = o.n || 200, b = frame(g, w, h, { l: 70, r: 26, t: 54, b: 50 });
    if (!st.d) { const r = rng(o.seed || 11); st.d = Array.from({ length: N }, () => [gauss(r) * .9, gauss(r) * .9]).sort((a, b2) => a[0] - b2[0]); }
    const lo = -3, hi = 3, e = ease(t), shown = Math.floor(N * e);
    grid(g, c, b, { ymin: lo, ymax: hi, ticks: 6, yfmt: (v) => fmt(v, 0), title: `Sharpe ratio of ${N} rules with no real edge: tested period (x) against the next period (y)` });
    g.strokeStyle = c.ink3; g.beginPath(); g.moveTo(b.x + b.w / 2, b.y); g.lineTo(b.x + b.w / 2, b.y + b.h); g.stroke();
    const X = (v) => b.x + ((v - lo) / (hi - lo)) * b.w;
    for (let i = 0; i < shown; i++) { const [a, z] = st.d[i]; g.globalAlpha = .55; g.fillStyle = c.s[0]; g.beginPath(); g.arc(X(a), sy(b, z, lo, hi), 4, 0, 7); g.fill(); }
    g.globalAlpha = 1; label(g, "tested-period Sharpe →", b.x + b.w, b.y + b.h + 26, c.ink3, { align: "right", font: M(13) });
    if (e > .98) { const [a, z] = st.d[N - 1]; dot(g, X(a), sy(b, z, lo, hi), c.acc, 7, c.panel); label(g, `the "winner": ${fmt(a, 1)} tested, ${fmt(z, 1)} after`, X(a) - 14, sy(b, z, lo, hi) - 18, c.ink, { align: "right" }); }
  };

  // Walk-forward: fit on a window, trade the next slice, roll.
  V.walk = (g, w, h, t, o) => {
    const c = C(), k = o.folds || 5, b = frame(g, w, h, { l: 40, r: 40, t: 60, b: 60 }), rh = b.h / k, e = t * k, unit = b.w / (k + 3);
    label(g, "time →", b.x + b.w, b.y + b.h + 30, c.ink3, { align: "right", font: M(13) });
    for (let i = 0; i < k; i++) { const a = ease(e - i); if (a <= 0) continue; const y = b.y + i * rh + 8, x = b.x + i * unit;
      g.globalAlpha = a; g.fillStyle = c.s[0]; rrect(g, x, y, unit * 3 - 4, rh - 18, 6); g.fill(); g.fillStyle = c.acc; rrect(g, x + unit * 3, y, unit - 4, rh - 18, 6); g.fill();
      label(g, "fit the rules here", x + 14, y + (rh - 18) / 2, "#fff", { font: F(14, 600) }); label(g, "trade", x + unit * 3 + 12, y + (rh - 18) / 2, "#111", { font: F(14, 700) }); g.globalAlpha = 1; }
    legend(g, c, [["in-sample (fit)", c.s[0]], ["out-of-sample (the only result that counts)", c.acc]], b.x, 30);
  };

  // Bell curve against real-market fat tails.
  V.dist = (g, w, h, t, o) => {
    const c = C(), b = frame(g, w, h, { l: 40, r: 40, t: 70, b: 50 }), e = ease(t), N = 200;
    const norm = (x) => Math.exp(-x * x / 2) / 2.5066, tdf = (x) => { const v = 3; return 0.3675 * Math.pow(1 + x * x / v, -(v + 1) / 2) / 1.0; };
    const X = (v) => b.x + ((v + 6) / 12) * b.w, Y = (p) => b.y + b.h - (p / .42) * b.h * e;
    const pn = [], pt = []; for (let i = 0; i <= N; i++) { const x = -6 + (12 * i) / N; pn.push([X(x), Y(norm(x))]); pt.push([X(x), Y(tdf(x))]); }
    area(g, pt, b.y + b.h, c.s[1], .16); line(g, pt, c.s[1], 2.4); line(g, pn, c.s[0], 2.4, 1, [6, 6]);
    g.strokeStyle = c.line; g.beginPath(); g.moveTo(b.x, b.y + b.h); g.lineTo(b.x + b.w, b.y + b.h); g.stroke();
    [-6, -4, -2, 0, 2, 4, 6].forEach((v) => label(g, (v > 0 ? "+" : "") + v + "σ", X(v), b.y + b.h + 18, c.ink3, { align: "center", font: M(13) }));
    legend(g, c, [["textbook bell curve", c.s[0]], ["what markets do: fat tails", c.s[1]]], b.x, 28);
    if (e > .98) { label(g, "crash days live here", X(-4.4), b.y + b.h - 46, c.ink, { align: "center" }); g.strokeStyle = c.ink2; g.beginPath(); g.moveTo(X(-4.4), b.y + b.h - 34); g.lineTo(X(-4.4), b.y + b.h - 12); g.stroke(); }
  };

  // Kelly: long-run growth against the fraction of capital risked.
  V.kelly = (g, w, h, t, o) => {
    const c = C(), p = o.p ?? .55, bb = o.b ?? 1, b = frame(g, w, h, { l: 76, r: 30, t: 54, b: 50 }), f0 = (p * (bb + 1) - 1) / bb, e = ease(t), N = 160, fmax = Math.min(.95, f0 * 2.4);
    const G = (f) => p * Math.log(1 + bb * f) + (1 - p) * Math.log(1 - f), gm = G(f0), lo = -gm * 1.2, hi = gm * 1.25;
    grid(g, c, b, { ymin: lo * 100, ymax: hi * 100, yfmt: (v) => fmt(v, 2) + "%", title: `Growth per bet against fraction risked (win rate ${fmt(p * 100)}%, payoff ${bb}:1)` });
    const pts = []; for (let i = 0; i <= N; i++) { const f = (fmax * i) / N; pts.push([b.x + (i / N) * b.w, sy(b, Math.max(lo, G(f)), lo, hi)]); }
    const y0 = sy(b, 0, lo, hi); g.strokeStyle = c.ink3; g.beginPath(); g.moveTo(b.x, y0); g.lineTo(b.x + b.w, y0); g.stroke();
    line(g, pts, c.s[0], 2.6, e);
    [0, .5, 1, 1.5, 2].forEach((k) => { if (k * f0 <= fmax) label(g, fmt(k * f0 * 100, 0) + "%", b.x + ((k * f0) / fmax) * b.w, b.y + b.h + 18, c.ink3, { align: "center", font: M(13) }); });
    if (e > .98) { const X = (f) => b.x + (f / fmax) * b.w; dot(g, X(f0), sy(b, gm, lo, hi), c.acc, 6, c.panel); label(g, "full Kelly: fastest, and violent", X(f0) + 12, sy(b, gm, lo, hi) - 14, c.ink);
      dot(g, X(f0 / 2), sy(b, G(f0 / 2), lo, hi), c.good, 6, c.panel); label(g, "half Kelly: 75% of the growth", X(f0 / 2) + 14, sy(b, G(f0 / 2), lo, hi) + 20, c.ink);
      label(g, "past 2× Kelly you shrink", X(Math.min(fmax, f0 * 2)) - 10, y0 + 22, c.bad, { align: "right" }); }
  };

  // Chance of losing half the account against risk per trade (simulated bets).
  V.ruin = (g, w, h, t, o, st) => {
    const c = C(), risks = o.risks || [0.5, 1, 2, 3, 5, 8, 10], p = o.p ?? .5, rr = o.b ?? 1.2, n = o.trades || 300;
    if (!st.d) { const r = rng(o.seed || 3); st.d = risks.map((x) => { let hit = 0; for (let s = 0; s < 600; s++) { let eq = 1, pk = 1; for (let i = 0; i < n; i++) { eq *= r() < p ? 1 + (x / 100) * rr : 1 - x / 100; pk = Math.max(pk, eq); if (eq / pk < .5) { hit++; break; } } } return (hit / 600) * 100; }); }
    V.bars(g, w, h, t, { items: risks.map((x, i) => [x + "%", st.d[i], st.d[i] > 50 ? "bad" : st.d[i] > 15 ? "warn" : "good"]), unit: "%", title: `Chance of a 50% drawdown in ${n} trades, by % of account risked per trade` });
  };

  // Efficient frontier from random portfolios.
  V.frontier = (g, w, h, t, o, st) => {
    const c = C(), b = frame(g, w, h, { l: 76, r: 30, t: 54, b: 54 });
    if (!st.d) { const r = rng(o.seed || 9), mu = [.07, .11, .05, .14, .09], sg = [.12, .2, .06, .3, .16], rho = .25; st.d = [];
      for (let k = 0; k < 420; k++) { let wts = mu.map(() => r() ** 2), s = wts.reduce((a, x) => a + x, 0); wts = wts.map((x) => x / s);
        let m = 0, v = 0; for (let i = 0; i < 5; i++) { m += wts[i] * mu[i]; for (let j = 0; j < 5; j++) v += wts[i] * wts[j] * sg[i] * sg[j] * (i === j ? 1 : rho); } st.d.push([Math.sqrt(v) * 100, m * 100]); } }
    const e = ease(t), xl = 4, xh = 30, yl = 4, yh = 15, X = (v) => b.x + ((v - xl) / (xh - xl)) * b.w;
    grid(g, c, b, { ymin: yl, ymax: yh, yfmt: (v) => fmt(v) + "%", xl: ["4%", "", "17%", "", "30%"], title: "Expected return (y) against volatility (x): each dot is one mix of five assets" });
    const shown = Math.floor(st.d.length * e); let best = null;
    for (let i = 0; i < shown; i++) { const [v, m] = st.d[i]; if (!best || m / v > best[1] / best[0]) best = st.d[i]; g.globalAlpha = .5; g.fillStyle = c.s[0]; g.beginPath(); g.arc(X(v), sy(b, m, yl, yh), 3.5, 0, 7); g.fill(); }
    g.globalAlpha = 1; label(g, "volatility →", b.x + b.w, b.y + b.h + 32, c.ink3, { align: "right", font: M(13) });
    if (e > .98 && best) { dot(g, X(best[0]), sy(b, best[1], yl, yh), c.acc, 7, c.panel); label(g, "best return per unit of risk", X(best[0]) + 14, sy(b, best[1], yl, yh) - 14, c.ink); }
  };

  // Correlations in calm markets against a crisis: diversification fades when needed.
  V.corr = (g, w, h, t, o, st) => {
    const c = C(), names = o.names || ["NIFTY", "S&P 500", "Gold", "BTC", "USDINR", "Crude"];
    const calm = o.calm || [[1, .45, .05, .2, -.3, .15], [.45, 1, .05, .3, -.1, .2], [.05, .05, 1, .1, .1, .15], [.2, .3, .1, 1, -.05, .1], [-.3, -.1, .1, -.05, 1, .05], [.15, .2, .15, .1, .05, 1]];
    const cris = o.crisis || [[1, .85, -.1, .7, -.65, .6], [.85, 1, -.05, .75, -.5, .65], [-.1, -.05, 1, .2, .25, 0], [.7, .75, .2, 1, -.45, .5], [-.65, -.5, .25, -.45, 1, -.35], [.6, .65, 0, .5, -.35, 1]];
    const ph = (Math.sin(st.T * .7 - 1.4) + 1) / 2, n = names.length, size = Math.min((w - 220) / n, (h - 110) / n), x0 = (w - size * n) / 2 + 40, y0 = 64;
    label(g, ph > .5 ? "CRISIS WEEK" : "CALM YEAR", x0, 30, ph > .5 ? c.bad : c.good, { font: M(15, 700) }); label(g, "illustrative values", x0 + size * n, 30, c.ink3, { align: "right", font: M(12) });
    for (let i = 0; i < n; i++) { label(g, names[i], x0 - 12, y0 + i * size + size / 2, c.ink2, { align: "right", font: F(14, 600) }); label(g, names[i], x0 + i * size + size / 2, y0 + n * size + 16, c.ink2, { align: "center", font: F(13, 600) });
      for (let j = 0; j < n; j++) { const v = lerp(calm[i][j], cris[i][j], ph); g.globalAlpha = .12 + Math.abs(v) * .85; g.fillStyle = v >= 0 ? c.s[0] : c.s[1]; rrect(g, x0 + j * size + 2, y0 + i * size + 2, size - 4, size - 4, 6); g.fill(); g.globalAlpha = 1;
        label(g, fmt(v, 2), x0 + j * size + size / 2, y0 + i * size + size / 2, c.ink, { align: "center", font: M(13, 600) }); } }
    st.loop = true;
  };

  // Cash-and-carry: the futures premium over spot closes by expiry.
  V.basis = (g, w, h, t, o, st) => {
    const c = C(), n = 60, b = frame(g, w, h, { l: 76, r: 150, t: 54, b: 46 });
    if (!st.d) { const r = rng(o.seed || 4), spot = walk(r, n, .02, .06, o.start || 24000); st.s = spot; st.f = spot.map((v, i) => v * (1 + (o.prem ?? .011) * (1 - i / (n - 1))) + gauss(r) * 6 * (1 - i / n)); }
    const [lo, hi] = extent([st.s, st.f]), e = ease(t);
    grid(g, c, b, { ymin: lo, ymax: hi, yfmt: (v) => fmt(v), xl: ["entry", "", "", "expiry"], title: "Buy the stock, sell the future: the gap between them is locked in at entry" });
    const ps = st.s.map((v, i) => [sx(b, i, n), sy(b, v, lo, hi)]), pf = st.f.map((v, i) => [sx(b, i, n), sy(b, v, lo, hi)]);
    const k = Math.max(2, Math.floor(n * e)); g.beginPath(); for (let i = 0; i < k; i++) i ? g.lineTo(pf[i][0], pf[i][1]) : g.moveTo(pf[i][0], pf[i][1]); for (let i = k - 1; i >= 0; i--) g.lineTo(ps[i][0], ps[i][1]); g.closePath(); g.globalAlpha = .18; g.fillStyle = c.acc; g.fill(); g.globalAlpha = 1;
    const a = line(g, ps, c.s[0], 2.4, e), f = line(g, pf, c.s[1], 2.4, e); label(g, "spot", a[0] + 10, a[1] + 10, c.ink2); label(g, "future", f[0] + 10, f[1] - 10, c.ink2);
    label(g, `locked gap ${fmt((st.f[0] / st.s[0] - 1) * 100, 2)}%`, ps[0][0] + 10, (ps[0][1] + pf[0][1]) / 2 - 22, c.acc);
  };

  // Perpetual funding: long spot, short perp collects funding while it stays positive.
  V.funding = (g, w, h, t, o, st) => {
    const c = C(), n = 365;
    if (!st.d) { const r = rng(o.seed || 12); let f = .012; st.f = []; st.c = [0]; for (let i = 0; i < n; i++) { f += (.01 - f) * .05 + gauss(r) * .004; if (i > 250) f -= .0004; st.f.push(f); st.c.push(st.c[i] + f * 3); } st.c.shift(); }
    const top = { x: 76, y: 46, w: w - 110, h: (h - 130) * .45 }, bot = { x: 76, y: top.y + top.h + 46, w: w - 110, h: (h - 130) * .55 }, e = ease(t);
    const [fl, fh] = extent([st.f]), [cl, ch] = extent([st.c]);
    grid(g, c, top, { ymin: fl, ymax: fh, ticks: 2, yfmt: (v) => fmt(v, 3) + "%", title: "Funding rate per 8 hours" });
    grid(g, c, bot, { ymin: Math.min(0, cl), ymax: ch, ticks: 3, yfmt: (v) => fmt(v, 1) + "%", xl: ["month 0", "month 4", "month 8", "month 12"], title: "Cumulative funding collected, long spot + short perp" });
    const z = sy(top, 0, fl, fh); g.strokeStyle = c.ink3; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(top.x, z); g.lineTo(top.x + top.w, z); g.stroke(); g.setLineDash([]);
    line(g, st.f.map((v, i) => [sx(top, i, n), sy(top, v, fl, fh)]), c.s[1], 1.8, e);
    const pc = st.c.map((v, i) => [sx(bot, i, n), sy(bot, v, Math.min(0, cl), ch)]); area(g, pc, bot.y + bot.h, c.s[2], .15, e); line(g, pc, c.s[2], 2.4, e);
    if (e > .98) label(g, "funding turns negative: the carry pays the other side", top.x + top.w, top.y + top.h - 10, c.bad, { align: "right", font: F(14, 600) });
  };

  // Option payoff at expiry. o.legs = [{t:"c"|"p"|"s", k, q, prem}] q>0 long
  const PRE = { "long-call": [{ t: "c", k: 100, q: 1, prem: 4 }], "long-put": [{ t: "p", k: 100, q: 1, prem: 4 }], "short-put": [{ t: "p", k: 100, q: -1, prem: 4 }],
    "covered-call": [{ t: "s", k: 100, q: 1, prem: 0 }, { t: "c", k: 108, q: -1, prem: 2.5 }], "short-straddle": [{ t: "c", k: 100, q: -1, prem: 4 }, { t: "p", k: 100, q: -1, prem: 4 }],
    "short-strangle": [{ t: "c", k: 110, q: -1, prem: 1.8 }, { t: "p", k: 90, q: -1, prem: 1.8 }], "iron-condor": [{ t: "c", k: 110, q: -1, prem: 1.8 }, { t: "c", k: 116, q: 1, prem: .7 }, { t: "p", k: 90, q: -1, prem: 1.8 }, { t: "p", k: 84, q: 1, prem: .7 }],
    "bull-call-spread": [{ t: "c", k: 100, q: 1, prem: 4 }, { t: "c", k: 110, q: -1, prem: 1.2 }], "long-straddle": [{ t: "c", k: 100, q: 1, prem: 4 }, { t: "p", k: 100, q: 1, prem: 4 }], "protective-put": [{ t: "s", k: 100, q: 1, prem: 0 }, { t: "p", k: 94, q: 1, prem: 1.6 }],
    "short-call": [{ t: "c", k: 100, q: -1, prem: 4 }], "long-strangle": [{ t: "c", k: 110, q: 1, prem: 1.8 }, { t: "p", k: 90, q: 1, prem: 1.8 }],
    "bear-put-spread": [{ t: "p", k: 100, q: 1, prem: 4 }, { t: "p", k: 90, q: -1, prem: 1.2 }], "bull-put-spread": [{ t: "p", k: 100, q: -1, prem: 4 }, { t: "p", k: 90, q: 1, prem: 1.2 }],
    "bear-call-spread": [{ t: "c", k: 100, q: -1, prem: 4 }, { t: "c", k: 110, q: 1, prem: 1.2 }],
    "long-butterfly": [{ t: "c", k: 90, q: 1, prem: 11 }, { t: "c", k: 100, q: -2, prem: 4 }, { t: "c", k: 110, q: 1, prem: 1.2 }],
    "short-butterfly": [{ t: "c", k: 90, q: -1, prem: 11 }, { t: "c", k: 100, q: 2, prem: 4 }, { t: "c", k: 110, q: -1, prem: 1.2 }],
    "iron-butterfly": [{ t: "c", k: 100, q: -1, prem: 4 }, { t: "p", k: 100, q: -1, prem: 4 }, { t: "c", k: 112, q: 1, prem: 1 }, { t: "p", k: 88, q: 1, prem: 1 }],
    "broken-wing-butterfly": [{ t: "c", k: 95, q: 1, prem: 7 }, { t: "c", k: 100, q: -2, prem: 4 }, { t: "c", k: 110, q: 1, prem: 1.2 }],
    "long-condor": [{ t: "c", k: 88, q: 1, prem: 12.6 }, { t: "c", k: 96, q: -1, prem: 6.2 }, { t: "c", k: 104, q: -1, prem: 2.4 }, { t: "c", k: 112, q: 1, prem: .9 }],
    "call-ratio-spread": [{ t: "c", k: 100, q: 1, prem: 4 }, { t: "c", k: 108, q: -2, prem: 1.6 }], "put-ratio-spread": [{ t: "p", k: 100, q: 1, prem: 4 }, { t: "p", k: 92, q: -2, prem: 1.6 }],
    "call-backspread": [{ t: "c", k: 100, q: -1, prem: 4 }, { t: "c", k: 108, q: 2, prem: 1.6 }],
    "collar": [{ t: "s", k: 100, q: 1, prem: 0 }, { t: "p", k: 94, q: 1, prem: 1.6 }, { t: "c", k: 108, q: -1, prem: 1.6 }],
    "strap": [{ t: "c", k: 100, q: 2, prem: 4 }, { t: "p", k: 100, q: 1, prem: 4 }], "strip": [{ t: "c", k: 100, q: 1, prem: 4 }, { t: "p", k: 100, q: 2, prem: 4 }],
    "jade-lizard": [{ t: "p", k: 92, q: -1, prem: 2.2 }, { t: "c", k: 106, q: -1, prem: 2 }, { t: "c", k: 110, q: 1, prem: 1 }],
    "synthetic-long": [{ t: "c", k: 100, q: 1, prem: 4 }, { t: "p", k: 100, q: -1, prem: 4 }], "risk-reversal": [{ t: "c", k: 108, q: 1, prem: 1.6 }, { t: "p", k: 92, q: -1, prem: 1.6 }],
    "long-stock": [{ t: "s", k: 100, q: 1, prem: 0 }], "short-stock": [{ t: "s", k: 100, q: -1, prem: 0 }], "cash-secured-put": [{ t: "p", k: 95, q: -1, prem: 2.4 }],
    "box-spread": [{ t: "c", k: 95, q: 1, prem: 7.4 }, { t: "c", k: 105, q: -1, prem: 2.2 }, { t: "p", k: 105, q: 1, prem: 6.6 }, { t: "p", k: 95, q: -1, prem: 1.9 }] };
  V.payoff = (g, w, h, t, o) => {
    const c = C(), legs = o.legs || PRE[o.type || "long-call"], sm = h < 260, b = frame(g, w, h, sm ? { l: 52, r: 16, t: 34, b: 30 } : { l: 70, r: 30, t: 54, b: 48 }), e = ease(t), N = 240, xl = 70, xh = 130;
    const pay = (S) => legs.reduce((a, L) => a + L.q * ((L.t === "c" ? Math.max(0, S - L.k) : L.t === "p" ? Math.max(0, L.k - S) : S - L.k) - L.prem), 0);
    const vals = []; for (let i = 0; i <= N; i++) vals.push(pay(xl + ((xh - xl) * i) / N)); let lo = Math.min(...vals), hi = Math.max(...vals); const padv = (hi - lo) * .15 || 1; lo -= padv; hi += padv;
    grid(g, c, b, { ymin: lo, ymax: hi, yfmt: (v) => (v > 0 ? "+" : "") + fmt(v, 0), xl: ["70", "85", "100", "115", "130"], ticks: sm ? 2 : 4, title: (o.title || (o.type || "long call").replace(/-/g, " ")) + (sm ? "" : " · profit at expiry against the price of the underlying") });
    const y0 = sy(b, 0, lo, hi), pts = vals.map((v, i) => [b.x + (i / N) * b.w, sy(b, v, lo, hi)]), n = Math.max(2, Math.floor(pts.length * e));
    g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, y0 - b.y); g.clip(); area(g, pts.slice(0, n), y0, c.good, .2); g.restore();
    g.save(); g.beginPath(); g.rect(b.x, y0, b.w, b.y + b.h - y0); g.clip(); area(g, pts.slice(0, n), y0, c.bad, .2); g.restore();
    g.strokeStyle = c.ink3; g.beginPath(); g.moveTo(b.x, y0); g.lineTo(b.x + b.w, y0); g.stroke(); line(g, pts, c.ink, 2.6, e);
    if (e > .98) { const mx = Math.max(...vals), mn = Math.min(...vals), R = vals[N] - vals[N - 1], L = vals[1] - vals[0], eps = 1e-9;
      label(g, R > eps ? "profit keeps growing" : L < -eps ? "profit grows as price falls" : `max profit +${fmt(mx, 1)}`, b.x + b.w - 8, b.y + 16, c.good, { align: "right" });
      label(g, R < -eps ? "loss keeps growing" : L > eps ? "loss grows as price falls" : `max loss ${fmt(mn, 1)}`, b.x + b.w - 8, b.y + b.h - 16, c.bad, { align: "right" }); }
  };

  // Black-Scholes (no dividends). cdf by Abramowitz-Stegun.
  const cdf = (x) => { const k = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2), p = d * k * (.3193815 + k * (-.3565638 + k * (1.781478 + k * (-1.821256 + k * 1.330274)))); return x > 0 ? 1 - p : p; };
  const pdf = (x) => Math.exp(-x * x / 2) / 2.5066283;
  function bsm(S, K, T, r, v, put) { T = Math.max(T, 1e-6); const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + v * v / 2) * T) / sq, d2 = d1 - sq, df = Math.exp(-r * T);
    const price = put ? K * df * cdf(-d2) - S * cdf(-d1) : S * cdf(d1) - K * df * cdf(d2);
    return { price, delta: put ? cdf(d1) - 1 : cdf(d1), gamma: pdf(d1) / (S * sq), vega: S * pdf(d1) * Math.sqrt(T) / 100,
      theta: (-(S * pdf(d1) * v) / (2 * Math.sqrt(T)) + (put ? r * K * df * cdf(-d2) : -r * K * df * cdf(d2))) / 365 }; }

  // Option value before expiry: the Black-Scholes curve melting onto the payoff. o.put, o.k, o.vol, o.r, o.days = [90,30,7]
  V.bs = (g, w, h, t, o) => {
    const c = C(), K = o.k || 100, v = o.vol ?? .2, r = o.r ?? .05, days = o.days || [90, 30, 7], put = !!o.put, b = frame(g, w, h, { l: 70, r: 130, t: 54, b: 48 }), xl = 70, xh = 130, N = 120, e = ease(t);
    const hi = (put ? K - xl : xh - K) * 1.08; grid(g, c, b, { ymin: 0, ymax: hi, yfmt: (x) => fmt(x, 0), xl: ["70", "85", "100", "115", "130"], title: `${put ? "Put" : "Call"} value against the underlying price (strike ${K}, volatility ${fmt(v * 100)}%, Black-Scholes)` });
    const pay = []; for (let i = 0; i <= N; i++) { const S = xl + ((xh - xl) * i) / N; pay.push([b.x + (i / N) * b.w, sy(b, put ? Math.max(0, K - S) : Math.max(0, S - K), 0, hi)]); }
    line(g, pay, c.ink3, 2, 1, [6, 5]); label(g, "at expiry", pay[put ? 0 : N][0] + (put ? 8 : 10), pay[put ? 0 : N][1] + 16, c.ink3, { font: F(14, 600) });
    days.forEach((d, k) => { const pts = []; for (let i = 0; i <= N; i++) { const S = xl + ((xh - xl) * i) / N; pts.push([b.x + (i / N) * b.w, sy(b, Math.min(hi, bsm(S, K, d / 365, r, v, put).price), 0, hi)]); }
      const a = ease(t * days.length - k); if (a <= 0) return; g.globalAlpha = a; line(g, pts, c.s[k], 2.4); const mid = pts[Math.floor(N / 2)]; g.globalAlpha = 1;
      if (e > .98) label(g, `${d} days left`, b.x + b.w + 10, sy(b, Math.min(hi, bsm(put ? xl : xh, K, d / 365, r, v, put).price), 0, hi) - 18 + k * 20, c.s[k], { font: F(14, 600) }); });
    g.globalAlpha = 1;
  };

  // One Greek against the underlying price for several times to expiry. o.greek = delta|gamma|theta|vega, o.put
  V.greeks = (g, w, h, t, o) => {
    const c = C(), K = o.k || 100, v = o.vol ?? .2, r = o.r ?? .05, days = o.days || [90, 30, 7], put = !!o.put, G = o.greek || "delta", b = frame(g, w, h, { l: 76, r: 130, t: 54, b: 48 }), xl = 70, xh = 130, N = 120, e = ease(t);
    const all = days.map((d) => { const a = []; for (let i = 0; i <= N; i++) a.push(bsm(xl + ((xh - xl) * i) / N, K, d / 365, r, v, put)[G]); return a; }), [lo0, hi0] = extent(all), padv = (hi0 - lo0) * .08, lo = Math.min(0, lo0 - (lo0 < 0 ? padv : 0)), hi = Math.max(0, hi0 + (hi0 > 0 ? padv : 0));
    const what = { delta: "Delta: change in option price per 1 move in the underlying", gamma: "Gamma: how fast delta changes", theta: "Theta: value lost per day", vega: "Vega: change in price per 1 point of volatility" }[G];
    grid(g, c, b, { ymin: lo, ymax: hi, yfmt: (x) => fmt(x, G === "delta" ? 1 : G === "gamma" ? 2 : 2), xl: ["70", "85", "100", "115", "130"], title: `${what} (${put ? "put" : "call"}, strike ${K})` });
    all.forEach((a, k) => { const pts = a.map((x, i) => [b.x + (i / N) * b.w, sy(b, x, lo, hi)]); line(g, pts, c.s[k], 2.4, e); });
    if (e > .98) days.forEach((d, k) => label(g, `${d} days left`, b.x + b.w + 10, b.y + 14 + k * 22, c.s[k], { font: F(14, 600) }));
  };

  // Implied-volatility smile across strikes for two expiries.
  V.smile = (g, w, h, t, o) => {
    const N = 40, mk = (base, skew, curv) => Array.from({ length: N }, (_, i) => { const m = -1 + (2 * i) / (N - 1); return base - skew * m + curv * m * m; });
    V.lines(g, w, h, t, { title: "Implied volatility across strikes (illustrative index smile)", unit: "%", series: [{ name: "1 week", data: mk(13, 5, 9) }, { name: "3 months", data: mk(15, 3.2, 3.5) }], xl: ["deep puts", "at the money", "far calls"] });
  };

  // Trend following: price, a slow average, and the periods the rule is long.
  V.trend = (g, w, h, t, o, st) => {
    const c = C(), n = o.days || 520, L = o.len || 60, b = frame(g, w, h, { l: 70, r: 120, t: 84, b: 44 });
    if (!st.d) { const r = rng(o.seed || 31); let p = 100, drift = .0012; st.p = []; for (let i = 0; i < n; i++) { if (i % 110 === 0) drift = (r() - .42) * .004; p *= Math.exp(drift + gauss(r) * .011); st.p.push(p); }
      st.m = st.p.map((_, i) => { const a = st.p.slice(Math.max(0, i - L + 1), i + 1); return a.reduce((x, y) => x + y, 0) / a.length; }); }
    const [lo, hi] = extent([st.p]), e = ease(t), k = Math.max(2, Math.floor(n * e));
    grid(g, c, b, { ymin: lo, ymax: hi, xl: ["year 0", "year 1", "year 2"], title: `Long only while price is above its ${L}-day average` });
    for (let i = L; i < k; i++) if (st.p[i] > st.m[i]) { g.fillStyle = c.good; g.globalAlpha = .1; g.fillRect(sx(b, i, n), b.y, b.w / n + 1, b.h); } g.globalAlpha = 1;
    line(g, st.m.map((v, i) => [sx(b, i, n), sy(b, v, lo, hi)]), c.acc, 2, e, [6, 5]); const a = line(g, st.p.map((v, i) => [sx(b, i, n), sy(b, v, lo, hi)]), c.s[0], 2, e);
    label(g, "price", a[0] + 10, a[1], c.ink2); legend(g, c, [["in the trade", c.good], [`${L}-day average`, c.acc]], b.x, 28);
  };

  // Pairs / mean reversion: the spread between two related prices as a z-score.
  V.meanrev = (g, w, h, t, o, st) => {
    const c = C(), n = 400, b = frame(g, w, h, { l: 70, r: 30, t: 54, b: 44 });
    if (!st.d) { const r = rng(o.seed || 17); let z = 0; st.d = []; for (let i = 0; i < n; i++) { z += -.06 * z + gauss(r) * .42; st.d.push(z); } }
    const lo = -3.5, hi = 3.5, e = ease(t), k = Math.max(2, Math.floor(n * e));
    grid(g, c, b, { ymin: lo, ymax: hi, ticks: 7, yfmt: (v) => (v > 0 ? "+" : "") + fmt(v, 0) + "σ", title: "Spread between two related stocks, in standard deviations from its average" });
    [[2, c.bad, "sell the spread"], [-2, c.good, "buy the spread"]].forEach(([v, col, tx]) => { const y = sy(b, v, lo, hi); g.strokeStyle = col; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x + b.w, y); g.stroke(); g.setLineDash([]); label(g, tx, b.x + b.w - 8, y + (v > 0 ? -14 : 14), col, { align: "right" }); });
    const pts = st.d.map((v, i) => [sx(b, i, n), sy(b, v, lo, hi)]); line(g, pts, c.s[0], 2, e);
    for (let i = 1; i < k; i++) if (Math.abs(st.d[i]) > 2 && Math.abs(st.d[i - 1]) <= 2) dot(g, pts[i][0], pts[i][1], st.d[i] > 0 ? c.bad : c.good, 5, c.panel);
  };

  // Triangular arbitrage: three pairs, one loop, the tiny residual.
  V.tri = (g, w, h, t, o, st) => {
    const c = C(), cx = w / 2, cy = h / 2 + 14, R = Math.min(w, h) * .32, names = o.names || ["USD", "EUR", "GBP"], rates = o.rates || ["EUR/USD 1.0850", "EUR/GBP 0.8560", "GBP/USD 1.2680"];
    const P = [0, 1, 2].map((i) => [cx + R * Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 3), cy + R * Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 3)]);
    const ph = (st.T * .35) % 3, seg = Math.floor(ph), f = ph - seg;
    for (let i = 0; i < 3; i++) { const a = P[i], b2 = P[(i + 1) % 3]; g.strokeStyle = c.line; g.lineWidth = 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.stroke();
      label(g, rates[i], (a[0] + b2[0]) / 2 + (i === 1 ? 0 : i === 0 ? 70 : -70), (a[1] + b2[1]) / 2 + (i === 1 ? 26 : -6), c.ink2, { align: "center", font: M(14, 600) }); }
    const a = P[seg], b2 = P[(seg + 1) % 3]; dot(g, lerp(a[0], b2[0], ease(f)), lerp(a[1], b2[1], ease(f)), c.acc, 9, c.panel);
    P.forEach((p, i) => { g.fillStyle = c.panel2; g.strokeStyle = c.acc; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 44, 0, 7); g.fill(); g.stroke(); label(g, names[i], p[0], p[1], c.ink, { align: "center", font: F(19, 700) }); });
    label(g, o.note || "1,000,000 USD → EUR → GBP → USD = 1,000,376 before costs · three spreads later: gone", cx, h - 22, c.ink2, { align: "center", font: F(15, 600) }); st.loop = true;
  };

  // A pipeline / flow: o.nodes = ["Data","Signal",...] with a pulse travelling through.
  V.flow = (g, w, h, t, o, st) => {
    const c = C(), nodes = o.nodes || ["Data", "Research", "Backtest", "Risk", "Execution", "Monitor"], sub = o.sub || [], n = nodes.length, perRow = o.perRow || n, rows = Math.ceil(n / perRow);
    const gw = (w - 60) / perRow, bw = Math.min(220, gw - 34), bh = 84, pos = nodes.map((_, i) => [30 + (i % perRow) * gw + gw / 2, h / 2 + (Math.floor(i / perRow) - (rows - 1) / 2) * 150]);
    const ph = (st.T * .6) % n, e = t * n;
    for (let i = 0; i < n - 1; i++) { if (Math.floor(i / perRow) !== Math.floor((i + 1) / perRow)) continue; const a = pos[i], b2 = pos[i + 1]; g.globalAlpha = ease(e - i); g.strokeStyle = c.line; g.lineWidth = 2; g.beginPath(); g.moveTo(a[0] + bw / 2, a[1]); g.lineTo(b2[0] - bw / 2 - 4, b2[1]); g.stroke();
      g.fillStyle = c.line; g.beginPath(); g.moveTo(b2[0] - bw / 2, b2[1]); g.lineTo(b2[0] - bw / 2 - 10, b2[1] - 6); g.lineTo(b2[0] - bw / 2 - 10, b2[1] + 6); g.fill(); }
    nodes.forEach((nm, i) => { const [x, y] = pos[i], hot = Math.floor(ph) === i; g.globalAlpha = ease(e - i + .5); g.fillStyle = c.panel2; g.strokeStyle = hot ? c.acc : c.line; g.lineWidth = hot ? 2.5 : 1.5; rrect(g, x - bw / 2, y - bh / 2, bw, bh, 16); g.fill(); g.stroke();
      label(g, nm, x, y - (sub[i] ? 10 : 0), c.ink, { align: "center", font: F(19, 650) }); if (sub[i]) label(g, sub[i], x, y + 16, c.ink3, { align: "center", font: F(13.5) }); });
    g.globalAlpha = 1; st.loop = true;
  };

  // Slow background field for cover slides.
  V.field = (g, w, h, t, o, st) => {
    const c = C(), r = st.r0 || (st.r0 = rng(o.seed || 2)); if (!st.d) st.d = Array.from({ length: 9 }, (_, k) => walk(r, 220, .25 + k * .02, .3 + k * .03));
    const [lo, hi] = extent(st.d), e = ease(t); st.d.forEach((p, k) => { g.globalAlpha = .16 + k * .05; line(g, p.map((v, i) => [(i / 219) * w, h - 40 - ((v - lo) / (hi - lo)) * (h - 160)]), k % 3 === 0 ? c.acc : c.s[0], 1.5, e); }); g.globalAlpha = 1;
  };

  // ---------- runner ----------
  const live = new Map();
  function mount(elm) {
    if (elm._viz) return elm._viz;
    const name = elm.dataset.viz, fn = V[name]; if (!fn) { elm.textContent = "unknown viz: " + name; return null; }
    let o = {}; try { o = JSON.parse(elm.dataset.opts || "{}"); } catch (e) { console.warn("bad data-opts on", name, e); }
    const cv = document.createElement("canvas"); elm.append(cv);
    const bg = name === "field";
    if (!bg) { const rp = document.createElement("button"); rp.className = "replay"; rp.textContent = "↻"; rp.title = "Replay"; rp.onclick = () => start(elm); elm.append(rp);
      if (elm.dataset.caption || !("real" in elm.dataset)) { const cap = document.createElement("div"); cap.className = "cap"; cap.innerHTML = `<span>${elm.dataset.caption || ""}</span>` + ("real" in elm.dataset ? "" : `<span class="sim">${elm.dataset.badge || "Simulated"}</span>`); elm.append(cap); } }
    return (elm._viz = { fn, o, cv, st: {}, raf: 0 });
  }
  function draw(v, t, T) {
    const cv = v.cv, dpr = Math.min(2.5, (window.devicePixelRatio || 1) * 1.5), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); v.st.T = T;
    try { v.fn(g, w, h, t, v.o, v.st); } catch (e) { console.error("viz", e); }
  }
  function start(elm) {
    const v = mount(elm); if (!v) return; cancelAnimationFrame(v.raf); const t0 = performance.now(), dur = (+elm.dataset.dur || 2.4) * 1000;
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const tick = (now) => { const T = (now - t0) / 1000, t = still ? 1 : Math.min(1, (now - t0) / dur); draw(v, t, T); if ((t < 1 || v.st.loop || elm.dataset.viz === "book") && live.has(elm) && !still) v.raf = requestAnimationFrame(tick); };
    live.set(elm, v); v.raf = requestAnimationFrame(tick);
  }
  window.Viz = {
    activate(slide) { live.forEach((v) => cancelAnimationFrame(v.raf)); live.clear(); slide.querySelectorAll("[data-viz]").forEach(start); slide.querySelectorAll("video[data-auto]").forEach((x) => { x.currentTime = 0; x.play().catch(() => {}); }); },
    all() { document.querySelectorAll("[data-viz]").forEach((elm) => { const v = mount(elm); if (v) draw(v, 1, 3); }); },
    names: Object.keys(V),
  };
  addEventListener("resize", () => live.forEach((v) => draw(v, 1, v.st.T || 3)));
})();
