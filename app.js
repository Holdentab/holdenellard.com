{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, f) => a + (b - a) * f;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const NAMES = {read: "Recent reads", want: "Want to read"}, KEY = "bookshelf-v1";
const copy = x => JSON.parse(JSON.stringify(x));

/* ---------- books ---------- */
const INKS = [["#a8322a","#ffe9c9"],["#1c6480","#fff3d6"],["#d9c8a2","#3b1a14"],["#29436e","#ffd98a"],["#6b2a4e","#ffd9e0"],["#2d2a32","#f0c46a"],["#33543f","#f1e6c8"]];
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const key = b => (b[0] + "|" + b[1]).toLowerCase().replace(/[^\p{L}\p{N}|]/gu, "");
const id = b => b[2] || key(b);
const short = t => t.length <= 32 ? t : t.split(/: | \(/)[0];
const rest = t => t.slice(short(t).length).replace(/^[: ]+/, "");
const last = a => a.split(",")[0].trim().split(" ").at(-1);
function look(b) {
  const a = Object.hasOwn(ART, id(b)) ? ART[id(b)] : null, h = hash(key(b)), k = INKS[h % INKS.length];
  return a ? {c: a[0], i: a[1], d: a[2], l: a[3], r: a[4], pages: a[5], h, n: a[6], img: cover(a[6])}
           : {c: k[0], i: k[1], d: "#1d1b19", l: "#e9e4d8", r: .66, pages: 0, h};
}
// Covers sit 16 to a sheet, each 440 × 660 with a 2px rim so neighbours never bleed in.
function cover(n) {
  const at = (i, px) => (i * (px + 4) + 2) / (4 * (px + 4) - px) * 100, i = n % 16;
  return `background-image:url(covers/${n >> 4}.webp);background-size:${1776 / 4.4}% ${2656 / 6.6}%;background-position:${at(i % 4, 440)}% ${at(i >> 2, 660)}%`;
}
const ready = new Set();
function preload(n) { const s = n >> 4; if (!ready.has(s)) { ready.add(s); new Image().src = `covers/${s}.webp`; } }
const alt = b => b[0] + (b[1] ? " by " + b[1] : "");

/* ---------- saved changes ---------- */
// "base" lists the built-in books this browser has already been given, as shelf/id, so new ones are added once.
const built = () => Object.keys(START).flatMap(s => START[s].map(b => [s, b]));
let state = copy(START), past = [];
try {
  let s = JSON.parse(localStorage.getItem(KEY));
  if (!s) { const old = JSON.parse(localStorage.getItem(KEY + "-sample")); if (old && !old.sample) s = old; }
  if (Array.isArray(s?.want) && Array.isArray(s?.read)) {
    const base = new Set(s.base || []), fresh = {want: [], read: []};
    for (const [n, b] of built()) {
      if (base.has(n + "/" + id(b)) || (n === "want" && base.has(key(b)))) continue;
      for (const k in NAMES) s[k] = s[k].filter(x => id(x) !== id(b));
      fresh[n].push(copy(b));
    }
    // Books someone added or moved stay at the front; the rest follow the order in books.js.
    for (const n in NAMES) {
      const at = new Map(START[n].map((b, i) => [id(b), i])), rank = b => at.get(id(b)) ?? -1;
      state[n] = [...s[n], ...fresh[n]].sort((a, b) => rank(a) - rank(b));
    }
  }
} catch {}
function save() { try { localStorage.setItem(KEY, JSON.stringify({...state, base: built().map(([n, b]) => n + "/" + id(b))})); } catch {} }
let timer;
function change(fn, note) { past.push(copy(state)); fn(); save(); refresh(); toast(note); }
function undo() { if (!past.length) return; state = past.pop(); save(); refresh(); $("toast").hidden = true; }
function toast(t) {
  if (!t) return;
  $("toast").firstElementChild.textContent = t; $("toast").hidden = false;
  clearTimeout(timer); timer = setTimeout(() => $("toast").hidden = true, 6000);
}

/* ---------- one 3D book ---------- */
function makeBook(b, H, inside) {
  const k = look(b), el = document.createElement("div"), h = H * (inside ? 1 : .94 + (k.h >>> 6) % 7 / 100), w = h * k.r;
  const t = h * (.058 + Math.min(k.pages || 330, 1100) / 1100 * .092), name = short(b[0]);
  el.className = "book";
  // Lettering is sized so the title fits the spine's length, on two lines if it is long.
  const lines = name.length > 26 ? 2 : 1, size = Math.max(11, Math.min(t * (lines > 1 ? .36 : .52), h * .66 / (name.length / lines * .47 + 1), h * .062));
  for (const [p, v] of Object.entries({"--w": w + "px", "--h": h + "px", "--t": t + "px", "--c": k.c, "--i": k.i, "--l": k.l, "--s": size + "px"})) el.style.setProperty(p, v);
  const art = `<h3>${esc(name)}</h3><em></em><p>${esc(b[1])}</p>`;
  el.innerHTML = `<div class="back"></div><div class="edge"></div><div class="cap"></div><div class="cap lo"></div>` +
    (inside ? `<div class="leaf"><h3>${esc(name)}</h3><p>${esc(b[1])}</p></div>` : "") +
    `<div class="spine"><span>${esc(last(b[1]))}</span><b>${esc(name)}</b><i class="dim"></i></div>` +
    `<div class="front">${inside ? `<div class="lining"></div>` : ""}${k.img ? `<div class="pic" style="${k.img}"></div>` : art}<i class="dim"></i></div>`;
  const [ds, df] = el.querySelectorAll(".dim");
  return Object.assign(el, {w, h, t, b, light(ry) { const a = ry * Math.PI / 180; ds.style.opacity = .5 * Math.abs(Math.cos(a)); df.style.opacity = .5 * Math.abs(Math.sin(a)); }});
}

/* ---------- the moving line of titles ---------- */
function Titles(el, pick) {
  let list = [], nodes = new Map();
  const make = i => {
    const n = document.createElement("button"), t = esc(short(list[i][0]));
    n.tabIndex = -1; n.innerHTML = `<i>${t}</i><b>${t}</b>` + (list[i][1] ? `<small>(${esc(last(list[i][1]))})</small>` : "");
    n.onclick = () => pick(i);
    el.append(n);
    const max = el.clientWidth - 48; n.w = n.offsetWidth;
    if (n.w > max) { n.style.fontSize = 100 * max / n.w + "%"; n.w = max; }
    n.full = n.w + (n.querySelector("small")?.offsetWidth || 0) + 6;
    nodes.set(i, n); return n;
  };
  return {
    set(l) { list = l; el.replaceChildren(); nodes.clear(); },
    draw(pos) {
      if (!list.length) return;
      const n = list.length - 1, at = clamp(Math.floor(pos), 0, n), lo = Math.max(0, at - 4), hi = Math.min(n, at + 5), W = el.clientWidth, x = {};
      for (const [i, e] of nodes) if (i < lo || i > hi) { e.remove(); nodes.delete(i); }
      for (let i = lo; i <= hi; i++) if (!nodes.has(i)) make(i);
      const gap = clamp(W * .04, 24, 60);
      x[at] = 0;
      for (let i = at + 1; i <= hi; i++) x[i] = x[i - 1] + nodes.get(i - 1).full + gap;
      for (let i = at - 1; i >= lo; i--) x[i] = x[i + 1] - nodes.get(i).full - gap;
      const mid = i => x[i] + nodes.get(i).w / 2, c = at < hi ? lerp(mid(at), mid(at + 1), clamp(pos - at, 0, 1)) : mid(at);
      for (let i = lo; i <= hi; i++) {
        const e = nodes.get(i);
        e.style.transform = `translate(${(W / 2 + x[i] - c).toFixed(1)}px,-50%)`;
        e.classList.toggle("on", i === Math.round(pos));
      }
    }
  };
}

/* ---------- a shelf ---------- */
const STEP = 92;
function Shelf(name) {
  const el = $(name);
  el.innerHTML = `<nav class="label tabs" aria-label="Shelves">${Object.keys(NAMES).map(s => `<button class="k" data-to="${s}"${s === name ? ` aria-current="true"` : ""}></button>`).join("")}</nav><div class="mq"></div>
    <div class="rail" tabindex="0" role="group" aria-label="${NAMES[name]}: use the left and right arrow keys to browse, Enter to open"><div class="run"><div class="stage"></div></div></div>
    <div class="bar"><span class="m now" aria-live="polite"></span><input type="range" id="r-${name}" min="0" step="1" aria-label="Position on the ${NAMES[name]} shelf"><div class="acts"><button class="k" data-a="move">${name === "want" ? "I’ve read it" : "Read again"} [+]</button><button class="k" data-a="open">Details [+]</button></div></div>`;
  const q = s => el.querySelector(s), rail = q(".rail"), run = q(".run"), stage = q(".stage"), range = q("input"), now = q(".now");
  let list = [], pos = 0, nodes = new Map(), H = 400, W = 800, hot = -1, frame = 0, was = 0, shown = -1, moved = false;
  const titles = Titles(q(".mq"), i => go(i));
  const at = () => clamp(Math.round(rail.scrollLeft / STEP), 0, Math.max(0, list.length - 1));

  function wake() { if (!frame) { was = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(ms) {
    const dt = Math.min(50, ms - was); was = ms;
    const to = clamp(rail.scrollLeft / STEP, 0, Math.max(0, list.length - 1));
    if (Math.abs(to - pos) > 13) pos = to - 13 * Math.sign(to - pos);   // long jumps riffle past the last few books only
    pos = calm.matches ? to : lerp(pos, to, 1 - Math.exp(-dt / 130));
    if (Math.abs(to - pos) < .0008) pos = to;
    let busy = pos !== to;
    for (const [i, n] of nodes) { const t = i === hot ? 1 : 0; n.up = Math.abs(t - n.up) < .01 ? t : lerp(n.up, t, 1 - Math.exp(-dt / 90)); busy ||= n.up !== t; }
    paint();
    frame = busy ? requestAnimationFrame(tick) : 0;
  }
  function pose(i) {
    const n = nodes.get(i), f = clamp(1 - Math.abs(i - pos), 0, 1), e = f * f * (3 - 2 * f), ry = 90 * (1 - e), a = ry * Math.PI / 180;
    n.ry = ry; n.e = e; n.foot = n.w * Math.cos(a) + n.t * Math.sin(a); n.deep = (n.w * Math.sin(a) + n.t * Math.cos(a)) / 2;
    return n;
  }
  function node(i) {
    if (nodes.has(i)) return;
    const n = makeBook(list[i], H), c = document.createElement("div");
    n.up = 0; n.cast = c; c.className = "cast"; n.dataset.n = i;
    n.style.top = 0;
    stage.prepend(c); stage.append(n); nodes.set(i, n);
  }
  function drop(i) { const n = nodes.get(i); n.cast.remove(); n.remove(); nodes.delete(i); }
  function paint() {
    if (!list.length) return;
    const mid = clamp(Math.floor(pos), 0, list.length - 1), reach = Math.ceil(W / 2 / (H * .135)) + 2;
    const lo = Math.max(0, mid - reach), hi = Math.min(list.length - 1, mid + reach + 1), gap = H * .062, x = {};
    for (const i of [...nodes.keys()]) if (i < lo || i > hi) drop(i);
    for (let i = lo; i <= hi; i++) { node(i); pose(i); }
    const g = (a, b) => gap * (1 + .5 * Math.max(a.e, b.e));
    x[mid] = 0;
    for (let i = mid + 1; i <= hi; i++) { const a = nodes.get(i - 1), b = nodes.get(i); x[i] = x[i - 1] + (a.foot + b.foot) / 2 + g(a, b); }
    for (let i = mid - 1; i >= lo; i--) { const a = nodes.get(i), b = nodes.get(i + 1); x[i] = x[i + 1] - (a.foot + b.foot) / 2 - g(a, b); }
    const c = mid < hi ? lerp(x[mid], x[mid + 1], pos - mid) : 0, floor = stage.clientHeight * .5 + H * .47;
    for (let i = lo; i <= hi; i++) {
      const n = nodes.get(i), X = x[i] - c, lift = n.up * (1 - n.e);
      n.style.transform = `translate3d(${X.toFixed(2)}px,${(floor - n.h - lift * 10).toFixed(2)}px,${(-n.deep + n.e * 34 + lift * 46).toFixed(2)}px) rotateY(${n.ry.toFixed(2)}deg)`;
      n.style.zIndex = 99 - Math.round(Math.abs(i - pos) * 2);   // nearer the middle sits in front
      n.light(n.ry);
      n.cast.style.transform = `translate(${(X + H * .05).toFixed(1)}px,${(floor + H * .035 + lift * 8).toFixed(1)}px) scaleX(${(n.foot * .92 / 100).toFixed(3)})`;
    }
    titles.draw(pos);
    const on = Math.round(pos);
    if (on !== shown) {
      shown = on; range.value = on; range.setAttribute("aria-valuetext", alt(list[on]));
      now.innerHTML = `[ ${on + 1} / ${list.length} ]<span> ${esc(list[on][1])}</span>`;
      for (const j of [on - 24, on + 24]) { const k = list[j] && look(list[j]); if (k?.img) preload(k.n); }
    }
  }
  function go(i) { rail.scrollLeft = clamp(i, 0, list.length - 1) * STEP; wake(); }
  function set(l) {
    const keep = at(); list = l; for (const i of [...nodes.keys()]) drop(i);
    stage.querySelector(".empty")?.remove(); shown = -1; hot = -1;
    range.max = Math.max(0, l.length - 1); q(".bar").hidden = !l.length;
    run.querySelectorAll("u").forEach(u => u.remove());
    run.insertAdjacentHTML("beforeend", l.map((_, i) => `<u style="left:${i * STEP}px"></u>`).join(""));
    titles.set(l); size();
    if (l.length) { rail.scrollLeft = Math.min(keep, l.length - 1) * STEP; pos = clamp(pos, 0, l.length - 1); wake(); }
    else stage.insertAdjacentHTML("beforeend", `<div class="empty">Nothing here yet.<button class="pill" data-a="add">Add books</button></div>`);
  }
  function size() {
    W = rail.clientWidth; const h = rail.clientHeight, n = Math.min(h * .8, W * 1.02, 640);
    run.style.width = W + Math.max(0, list.length - 1) * STEP + "px"; stage.style.width = W + "px";
    if (Math.abs(n - H) > 1) { H = n; for (const i of [...nodes.keys()]) drop(i); }
    titles.set(list); wake();
  }

  rail.addEventListener("scroll", wake, {passive: true});
  range.oninput = () => go(+range.value);
  rail.addEventListener("keydown", e => {
    const to = {ArrowRight: at() + 1, ArrowLeft: at() - 1, Home: 0, End: list.length - 1}[e.key];
    if (to !== undefined) { e.preventDefault(); go(to); }
    if (e.key === "Enter" && e.target === rail && list.length) open(name, at(), nodes.get(at()));
  });
  // Touch and trackpads scroll the rail natively; a mouse can drag it.
  let hold = null;
  rail.addEventListener("pointerdown", e => { moved = false; if (e.pointerType === "mouse" && e.button === 0) hold = {x: e.clientX, s: rail.scrollLeft, v: 0, l: e.clientX, t: e.timeStamp}; });
  addEventListener("pointermove", e => {
    if (!hold) return;
    const dx = e.clientX - hold.x;
    if (!moved && Math.abs(dx) < 5) return;
    moved = true; rail.classList.add("grab");
    hold.v = lerp(hold.v, (e.clientX - hold.l) / Math.max(1, e.timeStamp - hold.t), .4); hold.l = e.clientX; hold.t = e.timeStamp;
    rail.scrollLeft = hold.s - dx;
  });
  const release = () => { if (!hold) return; const v = clamp(hold.v, -2.5, 2.5); hold = null; if (moved) { const i = Math.round((rail.scrollLeft - v * 260) / STEP); rail.classList.remove("grab"); go(i); } };
  addEventListener("pointerup", release); addEventListener("pointercancel", release);
  stage.addEventListener("pointerover", e => { const n = e.target.closest(".book"), i = n ? +n.dataset.n : -1; if (e.pointerType === "mouse" && i !== hot) { hot = i; wake(); } });
  stage.addEventListener("pointerleave", () => { hot = -1; wake(); });
  el.addEventListener("click", e => {
    const n = e.target.closest(".book"), a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "add") return $("b-add").click();
    if (a === "open") return open(name, at(), nodes.get(at()));
    if (a === "move") return move(name, at());
    if (!n || moved) return;
    const i = +n.dataset.n;
    if (i === Math.round(pos)) open(name, i, n); else go(i);
  });
  const ro = new ResizeObserver(size); ro.observe(rail);
  return {set, go, node: i => nodes.get(i), get list() { return list; }};
}

/* ---------- latest reads: books that tumble as the page scrolls ---------- */
let panels = [];
const latest = Titles(document.querySelector("#latest .mq"), i => panels[i]?.el.scrollIntoView({block: "center", behavior: calm.matches ? "auto" : "smooth"}));
function drawLatest() {
  const top = state.read.slice(0, 4);
  $("latest").hidden = !top.length;
  $("panels").replaceChildren(); latest.set(top);
  panels = top.map((b, i) => {
    const k = look(b), el = document.createElement("div");
    el.className = "panel"; el.style.setProperty("--c", k.c);
    el.innerHTML = `<div class="wash">${k.img ? `<div class="pic" style="${k.img}"></div>` : ""}</div><div class="fly"></div><button class="k" aria-label="Details for ${esc(b[0])}">Details [+]</button>`;
    $("panels").append(el);
    const n = makeBook(b, Math.min(el.clientHeight * .92, el.clientWidth * 1.05, 660));
    el.querySelector(".fly").append(n);
    n.onclick = el.querySelector("button").onclick = () => open("read", i, n);
    return {el, n, p: null};
  });
  tumble();
}
let rolling = 0, lastRoll = 0;
function roll(ms) {
  const dt = Math.min(50, ms - lastRoll), vh = innerHeight; lastRoll = ms;
  let busy = false, near = 0, best = 1e9;
  const boxes = panels.map(p => p.el.getBoundingClientRect());
  panels.forEach((p, i) => {
    const to = clamp((boxes[i].top + boxes[i].height / 2 - vh * .56) / vh, -1.2, 1.2), d = Math.abs(to);
    p.p = p.p === null || calm.matches ? to : lerp(p.p, to, 1 - Math.exp(-dt / 140));
    if (Math.abs(to - p.p) < .0006) p.p = to; else busy = true;
    if (d < best) { best = d; near = i - to * vh / (boxes[i].height + 18); }
    const v = calm.matches ? 0 : p.p, ry = 27 - v * 26;
    p.n.style.transform = `translateY(${(v * -40).toFixed(1)}px) rotateX(${(-7 - v * 62).toFixed(2)}deg) rotateZ(${(-8 + v * 16).toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    p.n.light(ry * .6);
  });
  if (panels.length) latest.draw(clamp(near, 0, panels.length - 1));
  rolling = busy ? requestAnimationFrame(roll) : 0;
}
function tumble() { if (!rolling) { lastRoll = performance.now(); rolling = requestAnimationFrame(roll); } }
addEventListener("scroll", tumble, {passive: true});

/* ---------- details ---------- */
const view = $("view");
let spin = 0, seen = null;
function when(d) { const [y, m] = d.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-US", {month: "long", year: "numeric"}); }
function open(s, i, from) {
  const b = state[s][i]; if (!b) return;
  const k = look(b), sub = rest(b[0]), box = from?.querySelector(".front").getBoundingClientRect(), first = !view.open;
  const link = b[2] ? "https://www.amazon.com/dp/" + encodeURIComponent(b[2]) : "https://www.amazon.com/s?i=stripbooks&k=" + encodeURIComponent(alt(b));
  const facts = [["Pages", k.pages], ["Bought", b[3] && when(b[3])], ["Amazon ID", b[2]]].filter(f => f[1]);
  view.style.setProperty("--d", k.d); view.style.setProperty("--l", k.l); view.style.setProperty("--c", k.c);
  view.innerHTML = `<nav><span class="m">[ ${i + 1} / ${state[s].length} ] ${NAMES[s]}</span><button class="k" data-go="-1" aria-label="Previous book"${i ? "" : " disabled"}>[ ← ]</button><button class="k" data-go="1" aria-label="Next book"${i < state[s].length - 1 ? "" : " disabled"}>[ → ]</button><button class="k" data-act="shut">[ Close ]</button></nav>
    <div class="room"><div class="wash">${k.img ? `<div class="pic" style="${k.img}"></div>` : ""}<div class="cast"></div></div><div class="fly"></div></div>
    <div class="foot"><button class="k" data-act="look" aria-expanded="false">Open book [+]</button><span class="m">Drag to turn</span></div>
    <div class="info"><section><p class="m">[ Book + author ]</p><h2>${esc(short(b[0]))}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}${b[1] ? `<p class="by">by ${esc(b[1])}</p>` : ""}</section>
    ${facts.length ? `<section><p class="m">[ Details ]</p><dl>${facts.map(f => `<dt>${f[0]}</dt><dd>${esc(f[1])}</dd>`).join("")}</dl></section>` : ""}
    <section><p class="m">[ This copy ]</p><div class="row"><button class="pill on" data-act="move">${s === "want" ? "I’ve read it" : "Want to read again"}</button><a class="pill" target="_blank" rel="noopener" href="${esc(link)}">Find it on Amazon</a><button class="pill" data-act="drop">Remove</button></div></section></div>`;
  if (first) view.showModal();
  const room = view.querySelector(".room"), fly = view.querySelector(".fly"), r = room.getBoundingClientRect();
  const n = makeBook(b, Math.min(r.height * .84, r.width * .92 / k.r * .62, 720), true); fly.append(n);
  const me = seen = {s, i, n, rx: 0, ry: first && !calm.matches ? 0 : 24, tx: -5, ty: 24, x: 0, open: false};
  if (!calm.matches) {
    const ease = "cubic-bezier(.2,.75,.2,1)";
    if (first && box?.width) {
      const c = [box.left + box.width / 2 - r.left - r.width / 2, box.top + box.height / 2 - r.top - r.height / 2];
      fly.animate([{transform: `translate(${c[0]}px,${c[1]}px) scale(${box.height / n.h})`}, {transform: "none"}], {duration: 850, easing: ease});
      view.animate([{backgroundColor: getComputedStyle(document.body).backgroundColor}, {backgroundColor: k.d}], {duration: 600});
    } else fly.animate([{transform: "translateY(60px) scale(.94)", opacity: 0}, {transform: "none", opacity: 1}], {duration: 500, easing: ease});
    view.querySelector(".wash").animate([{opacity: 0}, {opacity: 1}], {duration: 700});
    view.querySelector(".info").animate([{transform: "translateX(70px)", opacity: 0}, {transform: "none", opacity: 1}], {duration: 750, easing: ease});
  }
  let hold = null;
  room.onpointerdown = e => { hold = {x: e.clientX, y: e.clientY, tx: me.tx, ty: me.ty}; room.setPointerCapture(e.pointerId); };
  room.onpointermove = e => { if (hold) { me.ty = hold.ty + (e.clientX - hold.x) * .45; me.tx = clamp(hold.tx - (e.clientY - hold.y) * .25, -50, 50); turn(); } };
  room.onpointerup = room.onpointercancel = () => hold = null;
  turn();
}
function turn() {
  if (spin) return;
  let was = performance.now();
  const step = ms => {
    const m = seen; if (!m || !view.open) return spin = 0;
    const f = calm.matches ? 1 : 1 - Math.exp(-Math.min(50, ms - was) / 130); was = ms;
    const X = m.open ? m.n.w * .42 : 0;
    m.rx = lerp(m.rx, m.tx, f); m.ry = lerp(m.ry, m.ty, f); m.x = lerp(m.x, X, f);
    m.n.style.transform = `translateX(${m.x.toFixed(1)}px) scale(${(1 - m.x / m.n.w * .5).toFixed(3)}) rotateX(${m.rx.toFixed(2)}deg) rotateZ(-3deg) rotateY(${m.ry.toFixed(2)}deg)`;
    m.n.light(m.ry * .7);
    spin = Math.abs(m.rx - m.tx) + Math.abs(m.ry - m.ty) + Math.abs(m.x - X) > .05 ? requestAnimationFrame(step) : 0;
  };
  spin = requestAnimationFrame(step);
}
async function shut() {
  if (!view.open) return;
  const {s, i} = seen || {};
  if (!calm.matches) await view.animate([{opacity: 1}, {opacity: 0}], {duration: 220, fill: "forwards"}).finished.catch(() => {});
  view.close(); view.getAnimations().forEach(a => a.cancel()); view.replaceChildren(); seen = null; spin = 0;
  if (s && i !== undefined && state[s][i]) shelves[s].go(i);
}
view.addEventListener("cancel", e => { e.preventDefault(); shut(); });
view.addEventListener("keydown", e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d && seen && state[seen.s][seen.i + d]) open(seen.s, seen.i + d); });
view.addEventListener("click", async e => {
  const t = e.target.closest("button"); if (!t || !seen) return;
  const {s, i} = seen, a = t.dataset.act;
  if (t.dataset.go) open(s, i + +t.dataset.go);
  if (a === "shut") shut();
  if (a === "look") { seen.open = !seen.open; seen.n.classList.toggle("open", seen.open); if (seen.open) { seen.ty = 8; seen.tx = -8; } else seen.ty = 24; t.setAttribute("aria-expanded", seen.open); t.textContent = seen.open ? "Close book [–]" : "Open book [+]"; turn(); }
  if (a === "move") { await shut(); move(s, i); }
  if (a === "drop") { await shut(); change(() => state[s].splice(i, 1), "Removed from your shelf."); }
});
function move(s, i) {
  const b = state[s][i], to = s === "want" ? "read" : "want"; if (!b) return;
  change(() => { state[s].splice(i, 1); state[to].unshift(b); }, `Moved to ${NAMES[to]}.`);
}

/* ---------- find ---------- */
function drawList() {
  const q = $("q").value.trim().toLowerCase(), plain = s => s.toLowerCase().replace(/[’']/g, "");
  $("list").innerHTML = Object.keys(NAMES).map(s => {
    const hit = state[s].map((b, i) => [b, i]).filter(([b]) => plain(b[0] + " " + b[1]).includes(plain(q)));
    return hit.length ? `<h3 class="m">[ ${NAMES[s]} – ${hit.length} ]</h3><ul>` + hit.map(([b, i]) => {
      const k = look(b);
      return `<li><button data-s="${s}" data-i="${i}" style="--c:${esc(k.c)}"><i class="th"${k.img ? ` style="background-image:url(covers/small.webp);background-position:${-40 * (k.n % 20)}px ${-60 * Math.floor(k.n / 20)}px"` : ""}></i><span><b>${esc(short(b[0]))}</b>${esc(b[1])}</span></button></li>`;
    }).join("") + "</ul>" : "";
  }).join("") || `<p style="padding:32px 0">No match on either shelf.</p>`;
}
function jump(s, i) { $("find").close(); $(s).scrollIntoView({behavior: calm.matches ? "auto" : "smooth"}); shelves[s].go(i); }
$("b-find").onclick = () => { $("q").value = ""; drawList(); $("find").showModal(); $("find").scrollTop = 0; $("q").focus(); };
$("q").oninput = drawList;
$("ff").onsubmit = e => { e.preventDefault(); $("list").querySelector("button")?.click(); };
$("list").onclick = e => { const b = e.target.closest("button"); if (b) jump(b.dataset.s, +b.dataset.i); };
$("b-pick").onclick = () => { if (state.want.length) jump("want", Math.floor(Math.random() * state.want.length)); else toast("Your want-to-read shelf is empty."); };
document.querySelectorAll("[data-shut]").forEach(b => b.onclick = () => b.closest("dialog").close());

/* ---------- add books ---------- */
function isbn10(x) {
  return /^\d{9}[\dX]$/.test(x) && [...x].reduce((t, c, i) => t + (c === "X" ? 10 : +c) * (10 - i), 0) % 11 === 0;
}
function csvRows(t) {
  const rows = [[]]; let cell = "", on = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (on) { if (c === '"') { if (t[i + 1] === '"') { cell += c; i++; } else on = false; } else cell += c; }
    else if (c === '"') on = true;
    else if (c === ",") { rows.at(-1).push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1).push(cell); cell = ""; rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  rows.at(-1).push(cell);
  return rows;
}
function fromCsv(t) {
  const [head, ...rows] = csvRows(t.replace(/^\uFEFF/, "")), h = head.map(x => x.trim().toLowerCase());
  const a = h.findIndex(x => /asin/.test(x)), n = h.findIndex(x => /^(product name|title)$/.test(x)), d = h.findIndex(x => /^order date$/.test(x));
  if (a < 0 || n < 0) return null;
  const code = r => { const x = (r[a] || "").replace(/[^\da-z]/gi, "").toUpperCase(); return /^\d{7,9}[\dX]?$/.test(x) ? x.padStart(10, "0") : x; };
  return rows.filter(r => r[n] && isbn10(code(r))).map(r => { const day = (r[d] || "").match(/^\d{4}-\d{2}-\d{2}/); return [r[n].trim(), "", code(r), ...(day ? [day[0]] : [])]; });
}
function fromText(t) {
  const lines = t.split(/\r?\n/).map(x => x.trim().replace(/^[*•]\s+/, "")).filter(Boolean), out = [];
  const fmt = /^by\s+(.+?)\s*\((?:[^()]*(?:paperback|hardcover|kindle|audio|board book|library binding|spiral)[^()]*)\)$/i;
  lines.forEach((l, i) => { const m = l.match(fmt); if (m && i) out.push([lines[i - 1], m[1]]); });
  if (out.length) return out.map(([l, a]) => { const m = l.match(/^\W*\[(.+)\]\(https:\/\/www\.amazon\.com\/dp\/(\w{10})/); return m ? [m[1], a, m[2]] : [l, a]; });
  return lines.map(l => { const m = l.match(/^(.+)\s+(?:by|[—–-])\s+(.+)$/i); return m ? [m[1], m[2]] : [l, ""]; });
}
function addBooks(list) {
  if (!list?.length) { $("msg").textContent = list ? "No books found in that." : "That CSV has no ASIN and title columns."; return; }
  const to = $("to").value, all = [...state.want, ...state.read], seen = new Set([...all.map(id), ...all.map(key)]), add = [];
  for (const b of list) if (!seen.has(id(b)) && !seen.has(key(b))) { seen.add(id(b)).add(key(b)); add.push(b); }
  if (add.length) change(() => state[to].unshift(...add));
  $("msg").textContent = `Added ${add.length} to ${NAMES[to]}.` + (add.length < list.length ? ` Skipped ${list.length - add.length} already on your shelves.` : "");
}
function draft(v) { try { sessionStorage.setItem(KEY + "-draft", v); } catch {} }
$("b-add").onclick = () => { $("msg").textContent = ""; $("load").showModal(); };
$("go").onclick = async () => {
  const f = $("csv").files[0], t = $("txt").value;
  if (!f && !t.trim()) { $("msg").textContent = "Paste some books or choose a CSV first."; return; }
  try { addBooks(f ? fromCsv(await f.text()) : fromText(t)); } catch { $("msg").textContent = "That file couldn’t be read."; }
  if (f) $("csv").value = ""; else { $("txt").value = ""; draft(""); }
};
$("txt").oninput = e => draft(e.target.value);
try { $("txt").value = sessionStorage.getItem(KEY + "-draft") || ""; } catch {}
$("csv").onchange = () => { $("to").value = "read"; };
$("undo").onclick = $("toast").querySelector("button").onclick = undo;

document.querySelector("main").addEventListener("click", e => {
  const to = e.target.closest("[data-to]")?.dataset.to;
  if (to) { $(to).scrollIntoView({behavior: calm.matches ? "auto" : "smooth"}); $(to).querySelector(`[data-to=${to}]`).focus({preventScroll: true}); }
});

/* ---------- start ---------- */
const shelves = {want: Shelf("want"), read: Shelf("read")};
function refresh() {
  for (const s in shelves) shelves[s].set(state[s]);
  document.querySelectorAll("[data-to]").forEach(b => b.textContent = `[ ${NAMES[b.dataset.to]} ${state[b.dataset.to].length} ]`);
  drawLatest();
  $("sum").textContent = `${state.read.length} read, ${state.want.length} to go.`;
  $("undo").hidden = !past.length;
}
refresh();
document.fonts?.ready.then(refresh);
// Fonts load after the shelf is up, so a slow font server never leaves the page blank.
const fonts = document.createElement("link");
fonts.rel = "stylesheet"; fonts.href = "https://fonts.googleapis.com/css2?family=DM+Mono&family=Hanken+Grotesk:wght@400;500&family=Instrument+Serif:ital@0;1&display=swap";
fonts.onload = () => { refresh(); Promise.all(['16px "DM Mono"', '16px "Hanken Grotesk"', '40px "Instrument Serif"', 'italic 40px "Instrument Serif"'].map(f => document.fonts.load(f))).then(refresh).catch(() => {}); };
document.head.append(fonts);
let wide = innerWidth;
addEventListener("resize", () => { if (innerWidth !== wide) { wide = innerWidth; drawLatest(); if (view.open && seen) open(seen.s, seen.i); } });
}
