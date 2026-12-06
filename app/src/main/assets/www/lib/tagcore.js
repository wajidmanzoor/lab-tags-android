// Tag geometry core: QR matrix -> height grid -> watertight STL.
// Used inline in the app and in node tests (qrcodeLib injected).
var TagCore = (function () {
  // IDs are 6-digit serials ("000123"): the most a 10x10 Data Matrix holds.
  function fmtId(n) { return String(n).padStart(6, "0"); }

  // bwip-js raw symbol -> {n, dark(r,c)}. fmt: "datamatrix" | "qrcode"
  function matrix(bwip, fmt, text) {
    var o = bwip.raw(fmt === "qrcode" ? { bcid: "qrcode", text: text, eclevel: "M" } : { bcid: "datamatrix", text: text })[0];
    return { n: o.pixx, dark: function (r, c) { return o.pixs[r * o.pixx + c] === 1; } };
  }

  // Build a cell grid for one tag. Cell size = one module.
  // Each cell: 0 empty, 1 plate, 2 plate + raised dark module.
  // opts: quiet (modules), tab (bool), hole (modules)
  function tagGrid(m, opts) {
    var q = opts.quiet, W = m.n + 2 * q;
    var hole = Math.max(2, Math.round(opts.holeMm / opts.module));
    var ring = Math.max(2, Math.round(0.6 / opts.module));
    var tabH = opts.tab ? hole + 2 * ring : 0;   // tab rows above the code plate
    var tabW = opts.tab ? hole + 2 * ring : 0;
    W = Math.max(W, tabW);
    var H = W + tabH;
    var g = [];
    for (var r = 0; r < H; r++) { g.push(new Array(W).fill(0)); }
    var x0 = Math.floor((W - tabW) / 2);
    for (r = 0; r < H; r++) for (var c = 0; c < W; c++) {
      if (r < tabH) {
        if (c >= x0 && c < x0 + tabW) {
          var hr = r - ring, hc = c - x0 - ring;
          var inHole = hr >= 0 && hr < hole && hc >= 0 && hc < hole;
          g[r][c] = inHole ? 0 : 1;
        }
      } else {
        var cq = Math.floor((W - m.n) / 2), rr = r - tabH - q, cc = c - cq;
        var code = rr >= 0 && rr < m.n && cc >= 0 && cc < m.n && m.dark(rr, cc);
        g[r][c] = code ? 2 : 1;
      }
    }
    return { g: g, W: W, H: H };
  }

  // Heightmap -> triangles. hOf(level) gives [zBottom, zTop] or null for a cell.
  // Emits per-cell tops/bottoms and walls only where the neighbour column differs,
  // so the shell is closed. Triangles pushed as flat arrays of 9 numbers.
  function meshGrid(grid, s, ox, oy, hOf, out, levels) {
    var g = grid.g, W = grid.W, H = grid.H;
    function col(r, c) {
      if (r < 0 || c < 0 || r >= H || c >= W) return null;
      return hOf(g[r][c]);
    }
    function quad(a, b, c2, d) { out.push(a.concat(b, c2)); out.push(a.concat(c2, d)); }
    for (var r = 0; r < H; r++) for (var c = 0; c < W; c++) {
      var z = col(r, c); if (!z) continue;
      // row 0 at the top (far from viewer): y grows downward in grid, flip for STL
      var x1 = ox + c * s, x2 = x1 + s, y2 = oy + (H - r) * s, y1 = y2 - s;
      var zb = z[0], zt = z[1];
      quad([x1, y1, zt], [x2, y1, zt], [x2, y2, zt], [x1, y2, zt]);     // top (+z)
      quad([x1, y1, zb], [x1, y2, zb], [x2, y2, zb], [x2, y1, zb]);     // bottom (-z)
      var nb = [[r, c + 1, "E"], [r, c - 1, "W"], [r - 1, c, "N"], [r + 1, c, "S"]];
      for (var k = 0; k < 4; k++) {
        var o = col(nb[k][0], nb[k][1]);
        // spans of this column not covered by neighbour column
        var spans = [];
        if (!o) spans.push([zb, zt]);
        else {
          if (o[0] > zb) spans.push([zb, Math.min(o[0], zt)]);
          if (o[1] < zt) spans.push([Math.max(o[1], zb), zt]);
        }
        for (var j = 0; j < spans.length; j++) {
          // split at every z level so vertical edges always meet edge-to-edge
          var cuts = [spans[j][0]];
          levels.forEach(function (L) { if (L > spans[j][0] + 1e-9 && L < spans[j][1] - 1e-9) cuts.push(L); });
          cuts.push(spans[j][1]);
          for (var u = 0; u + 1 < cuts.length; u++) {
          var a = cuts[u], b = cuts[u + 1]; if (b <= a) continue;
          var d = nb[k][2];
          if (d === "E") quad([x2, y1, a], [x2, y2, a], [x2, y2, b], [x2, y1, b]);
          if (d === "W") quad([x1, y2, a], [x1, y1, a], [x1, y1, b], [x1, y2, b]);
          if (d === "N") quad([x2, y2, a], [x1, y2, a], [x1, y2, b], [x2, y2, b]);
          if (d === "S") quad([x1, y1, a], [x2, y1, a], [x2, y1, b], [x1, y1, b]);
          }
        }
      }
    }
  }

  // part: "raised" (one STL, filament swap at base height), "recessed" (ink-fill wells;
  // also the plate of a two-colour inlay), "inlay" (the dark inserts that fill those wells)
  function batchTriangles(bwip, ids, o) {
    var tris = [], s = o.module, gap = o.gap;
    var cols = Math.max(1, Math.ceil(Math.sqrt(ids.length)));
    var cell = null;
    ids.forEach(function (id, i) {
      var grid = tagGrid(matrix(bwip, o.format, id), o);
      if (!cell) cell = { w: grid.W * s + gap, h: grid.H * s + gap };
      var ox = (i % cols) * cell.w, oy = -Math.floor(i / cols) * cell.h;
      var B = o.base, R = o.relief;
      meshGrid(grid, s, ox, oy, function (v) {
        if (o.part === "recessed") return v === 2 ? [0, B - R] : v === 1 ? [0, B] : null;
        if (o.part === "inlay") return v === 2 ? [B - R, B] : null;
        return v === 2 ? [0, B + R] : v === 1 ? [0, B] : null;
      }, tris, [0, B - R, B, B + R]);
    });
    return tris;
  }

  function toBinarySTL(tris, name) {
    var buf = new ArrayBuffer(84 + tris.length * 50), dv = new DataView(buf);
    var hdr = (name || "lab tags").slice(0, 79);
    for (var i = 0; i < hdr.length; i++) dv.setUint8(i, hdr.charCodeAt(i));
    dv.setUint32(80, tris.length, true);
    var p = 84;
    tris.forEach(function (t) {
      var ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2];
      var vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var L = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(p, nx / L, true); dv.setFloat32(p + 4, ny / L, true); dv.setFloat32(p + 8, nz / L, true);
      for (var k = 0; k < 9; k++) dv.setFloat32(p + 12 + k * 4, t[k], true);
      dv.setUint16(p + 48, 0, true); p += 50;
    });
    return new Uint8Array(buf);
  }

  return { fmtId: fmtId, matrix: matrix, tagGrid: tagGrid, batchTriangles: batchTriangles, toBinarySTL: toBinarySTL };
})();
if (typeof module !== "undefined") module.exports = TagCore;
