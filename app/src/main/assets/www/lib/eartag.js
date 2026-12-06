// Pierce-and-snap ear tag geometry, built with manifold-3d (exact, watertight solids).
// Part 1 "tag":  square code plate (code on the outer face) with a post on its back.
//                The post ends in a cone-shaped barb.
// Part 2 "cap":  a snap-lock back. Slit petals flex over the barb and spring back
//                behind it, so the cap can't pull off.
// Units: mm. Tag is modelled code-face up; the post points down (-z).
var EarTag = (function () {
  var PRESETS = {
    mouse: { module: 0.30, base: 0.8, relief: 0.3, post: 0.70, gap: 0.5 }
  };

  // Derived sizes from the post diameter so every part scales together.
  function dims(o) {
    var rs = o.post / 2;
    var d = {
      rs: rs,                    // shaft radius
      rb: rs + 0.20,             // barb base radius (the lock lip)
      rt: rs * 0.55,             // barb tip radius
      hb: 0.55 + rs * 0.4,       // barb length
      tp: 0.40 + rs * 0.15,      // petal thickness (what the barb locks behind)
      tr: 0.25,                  // extra rim height on the cap's outer side
      rc: rs * 4.0,              // cap outer radius
      rp: rs * 2.8,              // petal (slit) outer radius
      sw: Math.max(0.18, rs * 0.4) // slit width
    };
    d.L = o.gap + d.tp;          // shaft length from plate back to barb base
    return d;
  }

  // Square plate with rounded corners (rc, seen from above) and every top/bottom
  // edge rounded (re): the convex hull of four doughnuts at each corner, top and bottom.
  function roundedPlate(M, W, H, rc, re) {
    var torus = M.CrossSection.circle(re, 20).translate([rc - re, 0]).revolve(40);
    var pts = [], a = W / 2 - rc;
    [[-a, -a], [a, -a], [a, a], [-a, a]].forEach(function (p) {
      pts.push(torus.translate([p[0], p[1], re]));
      pts.push(torus.translate([p[0], p[1], H - re]));
    });
    return M.Manifold.hull(pts);
  }

  function tag(M, mat, o) {
    var Manifold = M.Manifold, CrossSection = M.CrossSection;
    var m = o.module, q = 1, n = mat.n, W = (n + 2 * q) * m;
    var plate = roundedPlate(M, W, o.base, Math.min(0.5, W * 0.14), Math.min(0.2, o.base * 0.25));
    var wells = [];
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (mat.dark(y, x)) {
      // row 0 at +y so the code reads correctly when viewed from above
      var cx = -W / 2 + (x + q + 0.5) * m, cy = W / 2 - (y + q + 0.5) * m;
      wells.push(Manifold.cube([m + 0.002, m + 0.002, o.relief + 0.01], true).translate([cx, cy, o.base - o.relief / 2 + 0.005]));
    }
    var d = dims(o);
    var shaft = Manifold.cylinder(d.L + 0.1, d.rs, d.rs, 32).translate([0, 0, -d.L]);
    var barb = Manifold.cylinder(d.hb, d.rt, d.rb, 32).translate([0, 0, -d.L - d.hb]);
    // small fillet ring where the post meets the plate (strength)
    var root = Manifold.cylinder(0.15, d.rs + 0.12, d.rs, 32).translate([0, 0, -0.15]);
    var solid = Manifold.union([plate, shaft, barb, root]);
    return wells.length ? Manifold.difference([solid].concat(wells)) : solid;
  }

  // fit: extra clearance of the hole over the shaft radius (mm). notches: 0-3 marks on the rim.
  function cap(M, o, fit, notches) {
    var Manifold = M.Manifold, CrossSection = M.CrossSection, d = dims(o);
    var rh = d.rs + fit;
    // body = disk + raised rim, made by revolving a profile with rounded outer corners
    var H = d.tp + d.tr, re = 0.15;
    var prof = CrossSection.square([d.rc - re, H - 2 * re]).translate([0, re]).offset(re, "Round", 2, 16)
      .intersect(CrossSection.square([d.rc + 1, H + 1]).translate([0, -0.5]));
    var body = prof.revolve(64);
    var recess = Manifold.cylinder(d.tr + 0.1, d.rp + 0.05, d.rp + 0.05, 48).translate([0, 0, d.tp]);
    var cuts = [Manifold.cylinder(d.tp + 0.1, rh, rh, 32).translate([0, 0, -0.05]),
      // lead-in chamfer on the ear side, so the barb finds the hole
      Manifold.cylinder(0.12, rh + 0.12, rh, 32).translate([0, 0, -0.001])];
    for (var k = 0; k < 4; k++) cuts.push(Manifold.cube([d.rp, d.sw, d.tp + 0.1]).translate([0, -d.sw / 2, -0.05]).rotate([0, 0, 45 + 90 * k]));
    for (var j = 0; j < notches; j++) cuts.push(Manifold.cube([0.3, 0.2, d.tp + d.tr + 0.1], true).translate([d.rc, 0, (d.tp + d.tr) / 2]).rotate([0, 0, 90 + j * 25]));
    return Manifold.difference([body, recess].concat(cuts));
  }

  function grid(parts, pitch) {
    var cols = Math.max(1, Math.ceil(Math.sqrt(parts.length)));
    return parts.map(function (p, i) { return p.translate([(i % cols) * pitch, -Math.floor(i / cols) * pitch, 0]); });
  }

  // Returns { tags: Manifold, caps: Manifold, size: {...} }
  // caps: one standard cap per tag, plus a fit-test set (tight/standard/loose = 1/2/3 notches).
  function batch(M, bwip, ids, o) {
    var d = dims(o), W = (TagCore.matrix(bwip, "datamatrix", ids[0]).n + 2) * o.module;
    var tags = grid(ids.map(function (id) { return tag(M, TagCore.matrix(bwip, "datamatrix", id), o); }), W + 2.5);
    var fits = [0.03, 0.06, 0.10];
    var caps = ids.map(function () { return cap(M, o, fits[1], 0); });
    if (o.fitTest !== false) fits.forEach(function (f, i) { caps.push(cap(M, o, f, i + 1)); });
    caps = grid(caps, 2 * d.rc + 1.5);
    return {
      tags: M.Manifold.compose(tags), caps: M.Manifold.compose(caps),
      size: { plate: W, thick: o.base, post: o.post, gap: o.gap, total: o.base + d.L + d.hb, cap: 2 * d.rc, capThick: d.tp + d.tr, barb: 2 * d.rb }
    };
  }

  function toSTL(man, name) {
    var mesh = man.getMesh(), np = mesh.numProp, v = mesh.vertProperties, t = mesh.triVerts;
    var nt = t.length / 3, buf = new ArrayBuffer(84 + nt * 50), dv = new DataView(buf);
    var hdr = (name || "ear tags").slice(0, 79);
    for (var i = 0; i < hdr.length; i++) dv.setUint8(i, hdr.charCodeAt(i));
    dv.setUint32(80, nt, true);
    var p = 84;
    for (var f = 0; f < nt; f++) {
      var a = t[3 * f] * np, b = t[3 * f + 1] * np, c = t[3 * f + 2] * np;
      var ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
      var wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, L = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(p, nx / L, true); dv.setFloat32(p + 4, ny / L, true); dv.setFloat32(p + 8, nz / L, true);
      [a, b, c].forEach(function (q, k) { dv.setFloat32(p + 12 + k * 12, v[q], true); dv.setFloat32(p + 16 + k * 12, v[q + 1], true); dv.setFloat32(p + 20 + k * 12, v[q + 2], true); });
      dv.setUint16(p + 48, 0, true); p += 50;
    }
    return new Uint8Array(buf);
  }

  return { PRESETS: PRESETS, dims: dims, tag: tag, cap: cap, batch: batch, toSTL: toSTL };
})();
