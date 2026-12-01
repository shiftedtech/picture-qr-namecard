{
"use strict";
const $ = s => document.querySelector(s);
const K = 6;

/* ---------- pause all motion (WCAG 2.2.2) ---------- */
const pauseBtn = $("#pauseBtn");
function setPaused(p) {
  document.body.classList.toggle("paused", p);
  pauseBtn.setAttribute("aria-pressed", p);
  pauseBtn.textContent = p ? "Play animations" : "Pause animations";
}
pauseBtn.addEventListener("click", () => setPaused(!document.body.classList.contains("paused")));
if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);

/* ---------- nav + reveal ---------- */
const nav = $(".nav");
addEventListener("scroll", () => nav.classList.toggle("scrolled", scrollY > 10), { passive: true });
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 });
document.querySelectorAll(".reveal").forEach(el => io.observe(el));
const title = $(".title");
title.querySelectorAll(".w").forEach((w, i) => w.style.transitionDelay = (0.12 + i * 0.09) + "s");
requestAnimationFrame(() => title.classList.add("in"));

/* ---------- sketch: draw on scroll ---------- */
const sk = $("#sketchSvg");
sk.querySelectorAll(".d").forEach((el, i) => {
  let len = 600;
  try { len = Math.ceil(el.getTotalLength()) + 2; } catch (e) {}
  el.style.setProperty("--len", len);
  el.style.transitionDelay = (i * 0.035) + "s";
});
const skObs = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { sk.classList.add("drawn"); skObs.disconnect(); } }), { threshold: .3 });
skObs.observe(sk);

/* ---------- helpers ---------- */
function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
}
function prepPicture(img, n, fill) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const probe = document.createElement("canvas"); probe.width = w; probe.height = h;
  const pc = probe.getContext("2d", { willReadFrequently: true });
  pc.fillStyle = "#fff"; pc.fillRect(0, 0, w, h); pc.drawImage(img, 0, 0);
  const b = pc.getImageData(Math.min(3, w - 1), Math.min(3, h - 1), 1, 1).data;
  const bg = [b[0], b[1], b[2]];
  const side = Math.round(Math.max(w, h) / fill);
  const sq = document.createElement("canvas"); sq.width = sq.height = side;
  const sc = sq.getContext("2d");
  sc.fillStyle = `rgb(${bg})`; sc.fillRect(0, 0, side, side);
  sc.drawImage(probe, (side - w) / 2, (side - h) / 2);
  const S = n * K, out = document.createElement("canvas"); out.width = out.height = S;
  const oc = out.getContext("2d", { willReadFrequently: true });
  oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = "high";
  oc.drawImage(sq, 0, 0, S, S);
  return { data: oc.getImageData(0, 0, S, S).data, bg };
}
function vcard(f) {
  const esc = s => s.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;");
  const L = ["BEGIN:VCARD", "VERSION:3.0", `N:;${esc(f.name)};;;`, `FN:${esc(f.name)}`];
  if (f.org) L.push(`ORG:${esc(f.org)}`);
  if (f.phone) L.push(`TEL;TYPE=CELL:${f.phone.replace(/\s+/g, "")}`);
  if (f.email) L.push(`EMAIL:${f.email}`);
  if (f.url) L.push(`URL:${f.url}`);
  L.push("END:VCARD");
  return L.join("\r\n");
}

/* ---------- hero: picture dissolving into code ---------- */
(async function hero() {
  const cv = $("#heroCanvas"), ctx = cv.getContext("2d");
  const text = vcard({ name: "Your Preferred Name", org: "Your Preferred Name (demo)", url: "https://example.com" });
  const { M, n } = PictureQR.makeMatrix(text);
  let img; try { img = await loadImage("img/demo_logo.png"); } catch (e) { return; }
  const pic = prepPicture(img, n, 0.8);
  const { cells, size } = PictureQR.weave(M, n, pic, {});
  cv.width = cv.height = size;
  const id = ctx.createImageData(size, size), D = id.data;
  const raw = pic.data;
  // stagger: modules near the centre turn first, with a little noise
  const delay = new Float32Array(n * n), c0 = (n - 1) / 2;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const d = Math.hypot(r - c0, c - c0) / (c0 * 1.42);
    delay[r * n + c] = d * 0.55 + ((r * 7 + c * 13) % 10) / 60;
  }
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  function draw(t) {
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const k = ease((t - delay[r * n + c]) / 0.35);
      for (let y = 0; y < K; y++) {
        let i = ((r * K + y) * size + c * K);
        for (let x = 0; x < K; x++, i++) {
          const a = i * 4, b = i * 3;
          D[a] = raw[a] + (cells[b] - raw[a]) * k;
          D[a + 1] = raw[a + 1] + (cells[b + 1] - raw[a + 1]) * k;
          D[a + 2] = raw[a + 2] + (cells[b + 2] - raw[a + 2]) * k;
          D[a + 3] = 255;
        }
      }
    }
    ctx.putImageData(id, 0, 0);
  }
  const range = $("#morphRange");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let manualUntil = 0, start = performance.now(), pausedAt = 0;
  range.addEventListener("input", () => { manualUntil = performance.now() + 5000; draw(range.value / 1000 * 1.05); });
  if (reduce) { draw(1.05); range.value = 1000; return; }
  const CYCLE = 7000;
  (function loop(now) {
    if (document.body.classList.contains("paused")) { if (!pausedAt) pausedAt = now; requestAnimationFrame(loop); return; }
    if (pausedAt) { start += now - pausedAt; pausedAt = 0; }
    if (now > manualUntil) {
      const p = ((now - start) % CYCLE) / CYCLE;            // 0..1
      const t = p < 0.12 ? 0 : p < 0.5 ? (p - 0.12) / 0.38 * 1.05 : p < 0.78 ? 1.05 : (1 - (p - 0.78) / 0.22) * 1.05;
      draw(t); range.value = Math.round(t / 1.05 * 1000);
    }
    requestAnimationFrame(loop);
  })(performance.now());
})();

/* ---------- code tabs ---------- */
const tabs = [...document.querySelectorAll(".tabs button")], panes = [...document.querySelectorAll(".pane")];
function hl(code) {
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return code.split("\n").map(line => {
    const m = line.match(/^(.*?)(\s#.*|^#.*)$/);
    let body = m ? m[1] : line, cmt = m ? m[2] : "";
    body = esc(body).replace(/(f?"[^"]*")/g, '<span class="tok-s">$1</span>')
      .replace(/\b(for|in|if|else|def|return|import|from|open|print)\b/g, '<span class="tok-k">$1</span>')
      .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-n">$1</span>');
    return body + (cmt ? `<span class="tok-c">${esc(cmt)}</span>` : "");
  }).join("\n");
}
panes.forEach(p => { const c = p.querySelector("pre code"); c.dataset.raw = c.textContent; c.innerHTML = hl(c.textContent); });
function show(i) {
  tabs.forEach((t, j) => { t.setAttribute("aria-selected", j === i); t.tabIndex = j === i ? 0 : -1; });
  panes.forEach((p, j) => p.classList.toggle("on", j === i));
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => show(i));
  t.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const n = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length; show(n); tabs[n].focus();
    }
  });
});
$("#copyCode").addEventListener("click", async e => {
  const code = document.querySelector(".pane.on pre code").dataset.raw;
  try { await navigator.clipboard.writeText(code); e.target.textContent = "Copied"; }
  catch (err) { e.target.textContent = "Select and copy"; }
  setTimeout(() => e.target.textContent = "Copy code", 1600);
});

/* ---------- live lab ---------- */
const out = $("#out"), octx = out.getContext("2d");
let labImg = null;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function fields() {
  return { name: $("#fName").value.trim() || "My Name", org: $("#fOrg").value.trim(), phone: $("#fPhone").value.trim(), email: $("#fEmail").value.trim(), url: $("#fUrl").value.trim() };
}
let pending = 0;
function render() {
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(() => {
    if (!labImg) return;
    const text = vcard(fields());
    let mat;
    try { mat = PictureQR.makeMatrix(text); } catch (e) { $("#meter").textContent = "Too much text for one QR. Shorten the details."; return; }
    const { M, n, version } = mat;
    const avatar = $("#fAvatar").checked, fill = parseFloat($("#fFill").value);
    const pic = prepPicture(labImg, n, fill);
    const { cells, size } = PictureQR.weave(M, n, pic, {
      mono: $("#fMono").checked, ink: hex($("#fInk").value), strength: parseFloat($("#fStrength").value),
      inkT: avatar ? 60 : 90, accDark: avatar ? 0.6 : 0.35
    });
    const px = Math.max(2, Math.floor(1000 / size)), q = 4 * K * px, T = size * px + 2 * q;
    out.width = out.height = T;
    octx.fillStyle = "#fff"; octx.fillRect(0, 0, T, T);
    const id = octx.createImageData(size, size);
    for (let i = 0; i < size * size; i++) { id.data[i * 4] = cells[i * 3]; id.data[i * 4 + 1] = cells[i * 3 + 1]; id.data[i * 4 + 2] = cells[i * 3 + 2]; id.data[i * 4 + 3] = 255; }
    const tmp = document.createElement("canvas"); tmp.width = tmp.height = size; tmp.getContext("2d").putImageData(id, 0, 0);
    octx.imageSmoothingEnabled = false; octx.drawImage(tmp, q, q, size * px, size * px);
    const len = text.length;
    $("#meter").innerHTML = `${len} characters · QR version ${version} · ${n}×${n}` + (len > 220 ? ` · <span class="warn">long: drop a field for a clearer picture</span>` : "");
    $("#vprev").textContent = text;
    try { $("#dl").href = out.toDataURL("image/png"); } catch (e) {}
    const nm = fields().name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "picture";
    $("#dl").download = nm + "-qr.png";
  });
}
function useFile(f) {
  if (!f || !f.type.startsWith("image/")) return;
  const url = URL.createObjectURL(f);
  loadImage(url).then(im => { labImg = im; $("#thumb").src = url; render(); });
}
$("#file").addEventListener("change", e => useFile(e.target.files[0]));
const drop = $("#drop");
["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", e => useFile(e.dataTransfer.files[0]));
$("#labForm").addEventListener("submit", e => e.preventDefault());
$("#labForm").addEventListener("input", e => {
  if (e.target.id === "fAvatar" && e.target.checked) { $("#fFill").value = 0.9; }
  $("#oStrength").textContent = parseFloat($("#fStrength").value).toFixed(2);
  $("#oFill").textContent = parseFloat($("#fFill").value).toFixed(2);
  render();
});
$("#showV").addEventListener("click", () => { const v = $("#vprev"); v.hidden = !v.hidden; $("#showV").textContent = v.hidden ? "Show vCard" : "Hide vCard"; });
loadImage("img/demo_logo.png").then(im => { labImg = im; render(); });
}
