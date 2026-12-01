/* engine.js - picture QR in the browser. Same method as picture_qr.py.
   Needs qrcode-generator (vendor/qrcode.js) loaded first as global `qrcode`. */
(function (root) {
  "use strict";

  function makeMatrix(text) {
    const Q = root.qrcode;
    Q.stringToBytes = Q.stringToBytesFuncs["UTF-8"];
    const qr = Q(0, "H");
    qr.addData(text, "Byte");
    qr.make();
    const n = qr.getModuleCount();
    const M = [];
    for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(qr.isDark(r, c)); M.push(row); }
    return { M, n, version: (n - 17) / 4 };
  }

  /* pic: {data: Uint8ClampedArray RGBA, size: n*K} already squared, padded and resized.
     bg:  [r,g,b] the picture's background colour (used by mono mode). */
  function weave(M, n, pic, opts) {
    const K = opts.k || 6, C = opts.c || 4, C0 = (K - C) >> 1;
    const INK = opts.ink || [8, 20, 30], PAPER = opts.paper || [255, 255, 255];
    const strength = opts.strength == null ? 0.45 : opts.strength;
    const inkT = opts.inkT || 90, accDark = opts.accDark || 0.35;
    const S = n * K, src = pic.data, bg = pic.bg;
    const cells = new Float32Array(S * S * 3);

    // 1. flatten to ink / accent / paper
    let accSum = [0, 0, 0], accN = 0;
    const tone = new Uint8Array(S * S); // 0 paper, 1 ink, 2 accent
    for (let i = 0; i < S * S; i++) {
      const r = src[i * 4], g = src[i * 4 + 1], b = src[i * 4 + 2];
      if (opts.mono) {
        tone[i] = (Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) > 60) ? 1 : 0;
      } else {
        const lum = (r + g + b) / 3, sat = Math.max(r, g, b) - Math.min(r, g, b);
        if (lum < inkT) tone[i] = 1;
        else if (sat > 60) { tone[i] = 2; accSum[0] += r; accSum[1] += g; accSum[2] += b; accN++; }
      }
    }
    const ACC = opts.accent || (accN ? accSum.map(v => v / accN) : null);
    for (let i = 0; i < S * S; i++) {
      const col = tone[i] === 1 ? INK : tone[i] === 2 && ACC ? ACC : PAPER;
      cells[i * 3] = col[0]; cells[i * 3 + 1] = col[1]; cells[i * 3 + 2] = col[2];
    }
    const solid = (r, c) => (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8) || r === 6 || c === 6;
    const accLight = ACC && (ACC[0] + ACC[1] + ACC[2]) / 3 > 110;

    // 2. weave the data in, module by module
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const want = M[r][c] ? INK : PAPER;
      for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) {
        const i = ((r * K + y) * S + (c * K + x)) * 3;
        let p0 = cells[i], p1 = cells[i + 1], p2 = cells[i + 2];
        if (solid(r, c) || (y >= C0 && y < C0 + C && x >= C0 && x < C0 + C)) {
          p0 = want[0]; p1 = want[1]; p2 = want[2];
        } else {
          if (M[r][c] && accLight && Math.abs(p0 - ACC[0]) < 1 && Math.abs(p1 - ACC[1]) < 1 && Math.abs(p2 - ACC[2]) < 1) {
            p0 *= accDark; p1 *= accDark; p2 *= accDark;
          }
          if (strength > 0) {
            const L = (p0 + p1 + p2) / 3;
            if (M[r][c] && L > 95) { p0 = p0 * (1 - strength) + INK[0] * strength; p1 = p1 * (1 - strength) + INK[1] * strength; p2 = p2 * (1 - strength) + INK[2] * strength; }
            if (!M[r][c] && L < 170) { p0 = p0 * (1 - strength) + PAPER[0] * strength; p1 = p1 * (1 - strength) + PAPER[1] * strength; p2 = p2 * (1 - strength) + PAPER[2] * strength; }
          }
        }
        cells[i] = p0; cells[i + 1] = p1; cells[i + 2] = p2;
      }
    }
    return { cells, size: S };
  }

  root.PictureQR = { makeMatrix, weave };
  if (typeof module !== "undefined") module.exports = root.PictureQR;
})(typeof window !== "undefined" ? window : globalThis);
