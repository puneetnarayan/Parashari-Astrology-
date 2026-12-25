/* Live transit chart (Charts tab): the native's planets and the planets in the
   sky right now, in one large chart counted from the native's Ascendant.
   Native planets are plain coloured text; transit planets sit in a thin grey box. */
const LIVE_PLANET_COLORS = {
  Sun: '#e65100', Moon: '#3f86b5', Mars: '#c62828', Mercury: '#2e7d32', Jupiter: '#a87900',
  Venus: '#d81b7a', Saturn: '#111111', Rahu: '#7b4fb0', Ketu: '#795548', As: '#1565c0'
};
const LIVE_FONT = 6, LIVE_ROW = 9.4;

// Width of a convex shape between two heights: the [left, right] shared by both.
function liveSpan(points, y1, y2) {
  const at = y => {
    const xs = [];
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      if (ay === by) { if (Math.abs(y - ay) < 1e-9) xs.push(ax, bx); return; }
      const t = (y - ay) / (by - ay);
      if (t >= -1e-9 && t <= 1 + 1e-9) xs.push(ax + t * (bx - ax));
    });
    return xs.length ? [Math.min(...xs), Math.max(...xs)] : [0, 0];
  };
  const a = at(y1), b = at(y2);
  return [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
}

// Places native planets, then transit planets on their own rows, inside a
// shape. Text shrinks only as far as a crowded house needs.
// box: { points, from, to } where rows run from the sign name towards "to".
function liveSlots(box, groups) {
  const dir = box.to > box.from ? 1 : -1, order = dir > 0 ? groups : groups.slice().reverse();
  const widest = Math.max(1, ...groups.flat().map(i => i.text.length));
  for (let scale = 1; scale > 0.3; scale -= 0.05) {
    const w = (widest * LIVE_FONT * 0.56 + 5) * scale, step = LIVE_ROW * scale, placed = [];
    let y = box.from, fits = true;
    for (const group of order) {
      const rows = []; let room = 0;
      while (room < group.length) {
        const y2 = y + dir * step;
        if (dir > 0 ? y2 > box.to : y2 < box.to) { fits = false; break; }
        const [l, r] = liveSpan(box.points, y, y2), cap = Math.min(4, Math.floor((r - l - 4) / w));
        if (cap > 0) { rows.push({ mid: (y + y2) / 2, x: (l + r) / 2, cap }); room += cap; }
        y = y2;
      }
      if (!fits) break;
      rows.sort((a, b) => a.mid - b.mid);
      let left = group.length;
      rows.forEach((row, i) => {
        const later = rows.slice(i + 1).reduce((s, r) => s + r.cap, 0), n = Math.min(row.cap, Math.max(left - later, Math.ceil(left / (rows.length - i))));
        for (let k = 0; k < n; k++) placed.push({ item: group[group.length - left + k], x: row.x + (k - (n - 1) / 2) * w, y: row.mid, w: w - 2 * scale, h: step - 1.6 * scale, scale });
        left -= n;
      });
    }
    if (fits) return placed;
  }
  return [];
}

// The 12 regions: { signIndex, house, points, sign:[x,y], from, to }.
function liveRegions(layout, ascSignIndex) {
  if (layout === 'south') {
    return SOUTH_INDIAN_GRID.map((sign, i) => {
      if (!sign) return null;
      const x = (i % 4) * 75, y = Math.floor(i / 4) * 75, signIndex = SIGNS.indexOf(sign);
      return { signIndex, house: wholeSignHouseOf(signIndex, ascSignIndex), points: [[x, y], [x + 75, y], [x + 75, y + 75], [x, y + 75]], sign: [x + 17, y + 9], from: y + 12, to: y + 74 };
    }).filter(Boolean);
  }
  return NORTH_INDIAN_HOUSES.map(h => {
    const [cx, cy] = h.center, points = h.points.split(' ').map(p => p.split(',').map(Number));
    const [sx, sy, from, to] = {
      diamond: [cx, cy - 42, cy - 39, cy + 73], top: [cx, 11, 14, 73], bottom: [cx, 295, 286, 227],
      left: [17, cy - 33, cy - 30, cy + 73], right: [283, cy - 33, cy - 30, cy + 73]
    }[h.shape];
    return { signIndex: (ascSignIndex + h.house - 1) % 12, house: h.house, points, sign: [sx, sy], from, to };
  });
}

// Rahu and Ketu always move backwards, so marking them would say nothing.
const liveRetroMark = p => (p.retrograde && p.name !== 'Rahu' && p.name !== 'Ketu' ? ' R' : '');

function liveItems(planets, transits) {
  const signOf = lon => Math.floor(normalizeDegrees(lon) / 30);
  const make = (p, transit) => ({ name: p.name, transit, signIndex: signOf(p.longitude), longitude: p.longitude,
    text: `${planetLabel(p.name)} ${chartDegreeFormat(p.longitude)}${liveRetroMark(p)}` });
  return planets.map(p => make(p, false)).concat(transits.map(p => make(p, true)));
}

// ---- Degree scale: every planet marked at its own degree inside the house ----
// a -> b is the 0 to 30 degree line. It follows the order of the signs, so a
// planet leaving one house at 30 enters the next at 0.
function liveScaleRegions(layout, ascSignIndex) {
  const base = liveRegions(layout, ascSignIndex);
  if (layout === 'south') {
    return base.map(r => {
      const [x, y] = r.points[0], cx = x + 37.5, cy = y + 37.5, q = 28, i = 11;
      const wall = y === 0 ? 'top' : y === 225 ? 'bottom' : x === 0 ? 'left' : 'right';
      const [a, b] = { top: [[cx - q, y + i], [cx + q, y + i]], right: [[x + 75 - i, cy - q], [x + 75 - i, cy + q]], bottom: [[cx + q, y + 75 - i], [cx - q, y + 75 - i]], left: [[x + i, cy + q], [x + i, cy - q]] }[wall];
      const sign = { top: [cx, y + 69], bottom: [cx, y + 6], left: [cx + 14, y + 6.5], right: [cx - 14, y + 6.5] }[wall];
      return Object.assign({}, r, { wall, a, b, sign });
    });
  }
  return base.map(r => {
    const h = NORTH_INDIAN_HOUSES[r.house - 1], [cx, cy] = h.center, q = 54, i = 11, d = 60;
    const [a, b] = { top: [[cx + q, i], [cx - q, i]], left: [[i, cy - q], [i, cy + q]], bottom: [[cx - q, 300 - i], [cx + q, 300 - i]], right: [[300 - i, cy + q], [300 - i, cy - q]],
      diamond: { 1: [[cx + d, cy], [cx - d, cy]], 4: [[cx, cy - d], [cx, cy + d]], 7: [[cx - d, cy], [cx + d, cy]], 10: [[cx, cy + d], [cx, cy - d]] }[r.house] }[h.shape];
    const vertical = a[0] === b[0];
    const sign = { diamond: vertical ? [cx + 22, cy - 34] : [cx, cy - 52], top: [cx, 58], bottom: [cx, 242], left: [57, cy], right: [243, cy] }[h.shape];
    return Object.assign({}, r, { wall: h.shape, a, b, sign });
  });
}
function livePointAt(r, deg) { return [r.a[0] + (r.b[0] - r.a[0]) * deg / 30, r.a[1] + (r.b[1] - r.a[1]) * deg / 30]; }
const liveEdge = (c, m) => [Math.max(c.x - c.w / 2, Math.min(c.x + c.w / 2, m[0])), Math.max(c.y - c.h / 2, Math.min(c.y + c.h / 2, m[1]))];

// Chooses where each name goes: near its marker, inside the house, never on
// another name, and with pointer lines that avoid crossing names or each other.
// items: [{ deg, transit, text }] -> [{ x, y, w, h, scale }] in the same order.
function livePlaceLabels(r, items) {
  if (!items.length) return [];
  const { abs, min, max, sign, hypot, floor } = Math;
  const FONT = 5.7, ROW = 8.2, BLOCK = 150, vertical = r.a[0] === r.b[0], pts = r.points, n = items.length;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), minX = min(...xs), maxX = max(...xs), minY = min(...ys), maxY = max(...ys);
  // Inside test for a whole box at once: distance of its centre from each wall.
  const turn = sign((pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) - (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]));
  const walls = pts.map(([ax, ay], i) => { const [bx, by] = pts[(i + 1) % pts.length], len = hypot(bx - ax, by - ay); return { ax, ay, nx: -turn * (by - ay) / len, ny: turn * (bx - ax) / len }; });
  const inside = c => walls.every(q => (c.x - q.ax) * q.nx + (c.y - q.ay) * q.ny >= 1.4 + abs(q.nx) * c.w / 2 + abs(q.ny) * c.h / 2);
  const hit = (a, b, gap) => abs(a.x - b.x) < (a.w + b.w) / 2 + gap && abs(a.y - b.y) < (a.h + b.h) / 2 + gap;
  const side = (a, b, c) => sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const cross = (p, q) => side(p[0], p[1], q[0]) !== side(p[0], p[1], q[1]) && side(q[0], q[1], p[0]) !== side(q[0], q[1], p[1]);
  const through = (l, b) => { // does the line enter the box?
    const x = l[0][0], y = l[0][1], dx = l[1][0] - x, dy = l[1][1] - y, hw = b.w / 2 - 0.3, hh = b.h / 2 - 0.6;
    let t0 = 0, t1 = 1;
    if (abs(dx) < 1e-9) { if (abs(x - b.x) >= hw) return false; } else { const u = (b.x - hw - x) / dx, v = (b.x + hw - x) / dx; t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v)); }
    if (abs(dy) < 1e-9) { if (abs(y - b.y) >= hh) return false; } else { const u = (b.y - hh - y) / dy, v = (b.y + hh - y) / dy; t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v)); }
    return t0 < t1;
  };
  const rnd = k => abs(Math.sin(k * 78.233) * 43758.5453) % 1; // repeatable, so names do not jump about
  const band = { x: (r.a[0] + r.b[0]) / 2, y: (r.a[1] + r.b[1]) / 2, w: vertical ? 7 : abs(r.a[0] - r.b[0]) + 2, h: vertical ? abs(r.a[1] - r.b[1]) + 2 : 7 };
  const signBox = { x: r.sign[0], y: r.sign[1], w: 23, h: 8 };
  let best = null;
  // The search stops after a fixed amount of work, so a crowded house never holds up the screen.
  let work = 0; const LIMIT = 120000;
  for (let scale = n < 6 ? 1 : n < 10 ? 0.84 : 0.68; scale > 0.3 && !(best && (best.total < BLOCK || scale < 0.68 || work > LIMIT)); scale -= 0.08) {
    const its = items.map(i => ({ m: livePointAt(r, i.deg), transit: i.transit, w: (i.text.length * FONT * 0.56 + 4) * scale, h: ROW * scale }));
    const cand = its.map(i => {
      const out = [];
      for (let x = minX + 4; x < maxX; x += 2.5) for (let y = minY + 4; y < maxY; y += 2) {
        const c = { x, y, w: i.w, h: i.h };
        if (hit(c, band, 2.4) || hit(c, signBox, 0.8) || !inside(c)) continue;
        const e = liveEdge(c, i.m); c.line = [i.m, e];
        c.cost = hypot(e[0] - i.m[0], e[1] - i.m[1]) + 0.25 * hypot(x - i.m[0], y - i.m[1]) + (through(c.line, signBox) ? BLOCK : 0);
        if (r.wall === 'diamond' && (vertical ? x < r.a[0] : y < r.a[1]) === i.transit) c.cost += 40; // native one side, current the other
        out.push(c);
      }
      return out.sort((p, q) => p.cost - q.cost);
    });
    if (cand.some(c => !c.length)) continue;
    const put = [];
    const choose = k => {
      let pick = null, low = 1e9;
      for (const c of cand[k]) {
        if (c.cost >= low) break;
        let cost = c.cost, clash = false;
        for (let j = 0; j < n && cost < low; j++) {
          const o = put[j]; if (!o || j === k) continue;
          work++;
          if (hit(c, o, 0.9)) { clash = true; break; }
          if (cross(c.line, o.line)) cost += BLOCK; if (through(c.line, o)) cost += BLOCK; if (through(o.line, c)) cost += BLOCK;
        }
        if (!clash && cost < low) { low = cost; pick = c; }
      }
      return pick && { pick, low };
    };
    const tries = n === 1 ? 1 : n < 6 ? 40 : n < 10 ? 16 : 6;
    for (let t = 0; t < tries && !(best && work > LIMIT); t++) {
      put.length = 0;
      const order = its.map((_, k) => k).sort((p, q) => (t === 0 ? items[p].deg - items[q].deg : t === 1 ? items[q].deg - items[p].deg : rnd((t + 1) * (p + 1)) - rnd((t + 1) * (q + 1))));
      let ok = true;
      for (const k of order) {
        const free = t >= tries / 4 && t > 1 ? cand[k].filter(c => c.cost < 70 && !put.some(o => o && hit(c, o, 0.9))) : [];
        const c = free.length ? free[floor(rnd((t + 3) * (k + 1)) * free.length)] : (choose(k) || {}).pick;
        if (!c) { ok = false; break; }
        put[k] = c;
      }
      if (!ok) continue;
      for (let sweep = 0; sweep < (n < 10 ? 5 : 3); sweep++) for (const k of order) put[k] = choose(k).pick;
      const total = put.reduce((s, _, k) => s + choose(k).low, 0);
      if (!best || total < best.total - 1e-6) best = { total, scale, put: put.map(c => ({ x: c.x, y: c.y, w: c.w, h: c.h, scale })) };
      if (best.total < 6 * n) break; // every name is right beside its marker
    }
  }
  return best ? best.put : [];
}

// Names keep their place while a planet creeps along; they are placed again
// only when something in the house has moved by half a degree or changed.
const liveLabelCache = new Map();
function liveLabelsFor(r, items) {
  const key = [r.points.join(), r.a.join(), ...items.map(i => `${i.name}${i.transit}${Math.round(i.deg * 2)}/${i.text.length}`)].join('|');
  if (!liveLabelCache.has(key)) {
    if (liveLabelCache.size > 300) liveLabelCache.clear();
    liveLabelCache.set(key, livePlaceLabels(r, items));
  }
  return liveLabelCache.get(key);
}

function liveScaleCell(r, here) {
  const items = here.map(i => Object.assign({}, i, { deg: normalizeDegrees(i.longitude) % 30 }));
  const labels = liveLabelsFor(r, items), vertical = r.a[0] === r.b[0], f = v => v.toFixed(2);
  const x0 = Math.min(r.a[0], r.b[0]), y0 = Math.min(r.a[1], r.b[1]), long = Math.abs(vertical ? r.a[1] - r.b[1] : r.a[0] - r.b[0]);
  let o = `<polygon points="${r.points.map(p => p.join(',')).join(' ')}" fill="#fff" stroke="#555" stroke-width="1" />
    <rect class="live-scale" x="${vertical ? x0 - 1.6 : x0}" y="${vertical ? y0 : y0 - 1.6}" width="${vertical ? 3.2 : long}" height="${vertical ? long : 3.2}" fill="#e3ebf3" />`;
  for (let d = 0; d <= 30; d += 5) {
    const [x, y] = livePointAt(r, d), t = d % 10 ? 1.6 : 2.6;
    o += `<line ${vertical ? `x1="${x - t}" x2="${x + t}" y1="${f(y)}" y2="${f(y)}"` : `y1="${y - t}" y2="${y + t}" x1="${f(x)}" x2="${f(x)}"`} stroke="#90a4b8" stroke-width="0.5" />`;
    if (d % 10) continue;
    const end = d === 0 || d === 30, back = r.a[vertical ? 1 : 0] > r.b[vertical ? 1 : 0] ? -1 : 1, out = (d === 0 ? -1 : 1) * back;
    const [dx, dy] = { top: [0, -3.4], bottom: [0, 6.6], left: [-5.6, 1.2], right: [5.6, 1.2], diamond: vertical ? (end ? [0, out < 0 ? -2.6 : 5.4] : [-5, 1.2]) : (end ? [out * 5, 1.3] : [0, 6.4]) }[r.wall];
    o += `<text x="${f(x + dx)}" y="${f(y + dy)}" text-anchor="middle" fill="#78909c" style="font-size:3.7px">${d}</text>`;
  }
  o += `<text x="${r.sign[0]}" y="${r.sign[1] + 2.4}" text-anchor="middle" fill="#333" style="font-size:7px" font-weight="bold">${SIGNS[r.signIndex].slice(0, 3)} <tspan fill="#999" font-weight="normal" style="font-size:5.5px">${r.house}</tspan></text>`;
  const marks = items.map((i, k) => ({ i, m: livePointAt(r, i.deg), l: labels[k], color: LIVE_PLANET_COLORS[i.name] }));
  const hold = (k, svg) => (k.i.name === 'As' ? svg : `<g data-pick="${liveKey(k.i)}">${svg}</g>`);
  let dots = marks.filter(k => k.l).map(k => { const e = liveEdge(k.l, k.m); return `<line x1="${f(k.m[0])}" y1="${f(k.m[1])}" x2="${f(e[0])}" y2="${f(e[1])}" stroke="${k.color}" stroke-width="0.45" opacity="0.75" />`; }).join('');
  // Current planets first, so a native planet at the same degree shows inside the grey square.
  dots += marks.slice().sort((p, q) => q.i.transit - p.i.transit).map(k => hold(k, k.i.transit
    ? `<rect x="${f(k.m[0] - 2.7)}" y="${f(k.m[1] - 2.7)}" width="5.4" height="5.4" fill="#fff" stroke="#9e9e9e" stroke-width="0.5" /><circle class="live-dot" cx="${f(k.m[0])}" cy="${f(k.m[1])}" r="1.5" fill="${k.color}" />`
    : `<circle class="live-dot" cx="${f(k.m[0])}" cy="${f(k.m[1])}" r="2" fill="${k.color}" stroke="#fff" stroke-width="0.3" />`)).join('');
  const names = marks.filter(k => k.l).map(k => liveGroup(k.i, r.house, `${k.i.transit ? `<rect x="${f(k.l.x - k.l.w / 2)}" y="${f(k.l.y - k.l.h / 2)}" width="${f(k.l.w)}" height="${f(k.l.h)}" rx="1" fill="#fff" stroke="#9e9e9e" stroke-width="0.5" />` : ''}<text x="${f(k.l.x)}" y="${f(k.l.y + 2 * k.l.scale)}" text-anchor="middle" font-weight="bold" fill="${k.color}" style="font-size:${f(5.7 * k.l.scale)}px" stroke="#fff" stroke-width="0.9" paint-order="stroke">${k.i.text}</text>`)).join('');
  const band = { x: (r.a[0] + r.b[0]) / 2, y: (r.a[1] + r.b[1]) / 2, w: vertical ? 6 : long, h: vertical ? long : 6 };
  return { base: o, marks: dots + names, sign: { x: r.sign[0], y: r.sign[1], w: 23, h: 8 }, boxes: labels.map(l => ({ x: l.x, y: l.y, w: l.w, h: l.h })), avoid: band, starts: marks.map(k => ({ item: k.i, x: k.m[0], y: k.m[1], w: 5, h: 5 })) };
}

// Plain layout (no scale): names stacked under the sign.
function livePlainCell(r, here) {
  const placed = liveSlots(r, [here.filter(i => !i.transit), here.filter(i => i.transit)]);
  const base = `<polygon points="${r.points.map(p => p.join(',')).join(' ')}" fill="#fff" stroke="#555" stroke-width="1" />
    <text x="${r.sign[0]}" y="${r.sign[1]}" text-anchor="middle" fill="#333" style="font-size:7px" font-weight="bold">${SIGNS[r.signIndex].slice(0, 3)} <tspan fill="#999" font-weight="normal" style="font-size:5.5px">${r.house}</tspan></text>`;
  const marks = placed.map(p => {
    const frame = p.item.transit ? `<rect x="${(p.x - p.w / 2).toFixed(2)}" y="${(p.y - p.h / 2).toFixed(2)}" width="${p.w.toFixed(2)}" height="${p.h.toFixed(2)}" rx="1" fill="#fff" stroke="#9e9e9e" stroke-width="0.5" />` : '';
    return liveGroup(p.item, r.house, `${frame}<text x="${p.x.toFixed(2)}" y="${(p.y + 2.1 * p.scale).toFixed(2)}" text-anchor="middle" font-weight="bold" fill="${LIVE_PLANET_COLORS[p.item.name]}" style="font-size:${(LIVE_FONT * p.scale).toFixed(2)}px" stroke="#fff" stroke-width="0.9" paint-order="stroke">${p.item.text}</text>`);
  }).join('');
  return { base, marks, sign: { x: r.sign[0], y: r.sign[1] - 2.4, w: 23, h: 8 }, boxes: placed.map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h })), starts: placed.map(p => ({ item: p.item, x: p.x, y: p.y, w: p.w, h: p.h })) };
}
const liveKey = i => (i.transit ? 'now:' : 'native:') + i.name;
// A planet's name; it can be chosen by mouse, touch or keyboard (the Ascendant casts no aspect).
function liveGroup(item, house, inner) {
  const pick = item.name === 'As' ? '' : ` data-pick="${liveKey(item)}" tabindex="0" role="button" aria-label="${item.transit ? 'Current' : 'Native'} ${item.name}: highlight its aspects"`;
  return `<g class="${item.transit ? 'live-transit' : 'live-natal'}" data-planet="${item.name}" data-house="${house}"${pick}>${inner}</g>`;
}

// ---- Aspects (graha drishti), by the same rules as the rest of the app (js/aspects.js) ----
function liveAspectsOf(item) {
  if (item.name === 'As') return [];
  return (ASPECT_OFFSETS[item.name] || ASPECT_OFFSETS.default).map(count => ({ count, signIndex: (item.signIndex + count - 1) % 12 }));
}

function liveCurve(sx, sy, tx, ty) { // bends gently towards the middle of the chart
  const mx = (sx + tx) / 2, my = (sy + ty) / 2, len = Math.hypot(tx - sx, ty - sy), dx = 150 - mx, dy = 150 - my, d = Math.hypot(dx, dy);
  if (d > 14) { const k = Math.min(0.16 * len, 0.7 * d) / d; return [mx + dx * k, my + dy * k]; }
  return [mx - (ty - sy) / len * 0.08 * len, my + (tx - sx) / len * 0.08 * len];
}

// Where each arrow ends: a clear spot in the aspected house, towards the
// middle of the chart, away from names and from other arrow heads.
const liveLandingCache = new Map();
function liveLandings(cells, regions, arrows, cacheKey) {
  if (liveLandingCache.has(cacheKey)) return liveLandingCache.get(cacheKey);
  const { abs, hypot } = Math, boxes = cells.flatMap(c => c.boxes.concat(c.sign)), taken = regions.map(() => []);
  const spots = regions.map((r, k) => {
    const out = [], xs = r.points.map(p => p[0]), ys = r.points.map(p => p[1]), cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length;
    const D = hypot(cx - 150, cy - 150), gx = cx + (150 - cx) / D * 14, gy = cy + (150 - cy) / D * 14;
    for (let x = Math.min(...xs) + 4; x < Math.max(...xs); x += 4) for (let y = Math.min(...ys) + 4; y < Math.max(...ys); y += 4) {
      const [l, rr] = liveSpan(r.points, y - 3.5, y + 3.5); if (x < l + 3.5 || x > rr - 3.5) continue;
      if (cells[k].boxes.concat(cells[k].sign, cells[k].avoid || []).some(b => abs(x - b.x) < b.w / 2 + 3 && abs(y - b.y) < b.h / 2 + 3)) continue;
      out.push({ x, y, cost: hypot(x - gx, y - gy) });
    }
    return out.length ? out : [{ x: gx, y: gy, cost: 0 }];
  });
  const ends = arrows.map(a => {
    const k = regions.findIndex(r => r.signIndex === a.to.signIndex); let best = null, low = Infinity;
    spots[k].forEach(s => {
      let cost = s.cost; if (cost >= low) return;
      taken[k].forEach(t => { const d = hypot(t.x - s.x, t.y - s.y); if (d < 8) cost += (8 - d) * 12; });
      const [mx, my] = liveCurve(a.from.x, a.from.y, s.x, s.y);
      for (let t = 0.12; t <= 1 && cost < low; t += 0.08) {
        const u = 1 - t, x = u * u * a.from.x + 2 * u * t * mx + t * t * s.x, y = u * u * a.from.y + 2 * u * t * my + t * t * s.y;
        for (const b of boxes) if (abs(x - b.x) < b.w / 2 && abs(y - b.y) < b.h / 2 && !(abs(a.from.x - b.x) <= b.w / 2 && abs(a.from.y - b.y) <= b.h / 2)) cost += 6;
      }
      if (cost < low) { low = cost; best = s; }
    });
    taken[k].push(best); return best;
  });
  if (liveLandingCache.size > 100) liveLandingCache.clear();
  liveLandingCache.set(cacheKey, ends);
  return ends;
}

// Faint until a planet is chosen. Native: solid line. Current: dashed line.
// show: true for all, or { native, now } to draw only some.
function liveArrowsSvg(cells, regions, picked, cacheKey, show) {
  const arrows = cells.flatMap(c => c.starts).flatMap(from => liveAspectsOf(from.item).map(to => ({ from, to })));
  const ends = liveLandings(cells, regions, arrows, cacheKey), f = v => v.toFixed(2);
  const known = picked && arrows.some(a => liveKey(a.from.item) === picked);
  return arrows.map((a, i) => {
    const { item, x, y, w, h } = a.from, end = ends[i], [mx, my] = liveCurve(x, y, end.x, end.y), on = known && liveKey(item) === picked;
    const q = Math.min((w / 2 + 1) / Math.max(1e-6, Math.abs(mx - x)), (h / 2 + 1) / Math.max(1e-6, Math.abs(my - y)), 0.8), sx = x + (mx - x) * q, sy = y + (my - y) * q;
    const len = Math.hypot(end.x - mx, end.y - my) || 1, ux = (end.x - mx) / len, uy = (end.y - my) / len, head = on ? 7 : 4.5, color = LIVE_PLANET_COLORS[item.name];
    return { on, kind: item.transit ? 'now' : 'native', svg: `<g class="live-aspect${on ? ' picked' : ''}" data-from="${liveKey(item)}" data-to-sign="${a.to.signIndex}" opacity="${on ? 1 : known ? 0.07 : 0.28}"><path d="M${f(sx)} ${f(sy)} Q${f(mx)} ${f(my)} ${f(end.x - ux * head * 0.7)} ${f(end.y - uy * head * 0.7)}" fill="none" stroke="${color}" stroke-width="${on ? 1.7 : 0.8}"${item.transit ? ` stroke-dasharray="${on ? '5 3' : '3 2'}"` : ''} /><path d="M${f(end.x)} ${f(end.y)} L${f(end.x - ux * head - uy * head * 0.42)} ${f(end.y - uy * head + ux * head * 0.42)} L${f(end.x - ux * head + uy * head * 0.42)} ${f(end.y - uy * head - ux * head * 0.42)} Z" fill="${color}" /></g>` };
  }).filter(a => !show || show === true || show[a.kind]).sort((p, q) => p.on - q.on).map(a => a.svg).join('');
}

const LIVE_NTH = { 3: '3rd', 4: '4th', 5: '5th', 7: '7th', 8: '8th', 9: '9th', 10: '10th' };
const liveOrdinal = n => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
function livePickText(picked, chart, transits, locked) {
  if (!picked) return 'Point at a planet to see its aspects. Click or tap it to lock them.';
  const [kind, name] = picked.split(':'), p = (kind === 'now' ? transits : chart.planets).find(q => q.name === name);
  const signIndex = Math.floor(normalizeDegrees(p.longitude) / 30), asc = Math.floor(normalizeDegrees(chart.ascendant.longitude) / 30);
  return `<b style="color:${LIVE_PLANET_COLORS[name]}">${kind === 'now' ? 'Current' : 'Native'} ${name}</b> in ${SIGNS[signIndex]} (${liveOrdinal(wholeSignHouseOf(signIndex, asc))} house) aspects: ${liveAspectsOf({ name, signIndex }).map(a => `${SIGNS[a.signIndex]}, ${liveOrdinal(wholeSignHouseOf(a.signIndex, asc))} house (${LIVE_NTH[a.count]} aspect)`).join('; ')}. ${locked ? `<button type="button" class="live-clear" data-pick="${picked}">Unlock</button>` : '<span class="live-hint">Click to lock.</span>'}`;
}

// options: { scale, aspects, picked, title }
function liveChartSvg(layout, chart, transits, options) {
  const opt = options || {}, asc = chart.ascendant.longitude, ascSign = Math.floor(normalizeDegrees(asc) / 30);
  const items = liveItems([{ name: 'As', longitude: asc }].concat(chart.planets), transits);
  const regions = (opt.scale ? liveScaleRegions : liveRegions)(layout, ascSign);
  const cells = regions.map(r => (opt.scale ? liveScaleCell : livePlainCell)(r, items.filter(i => i.signIndex === r.signIndex)));
  const key = [layout, ascSign, !!opt.scale, ...items.map(i => `${i.name}${Math.round(i.longitude * 2)}/${i.text.length}`)].join();
  const middle = layout === 'south' ? `<text x="150" y="152" text-anchor="middle" fill="#999" style="font-size:7px">${transits.length ? 'Native + current planets' : 'D1 (Rasi)'}</text>` : '';
  return `<svg class="live-chart-svg" viewBox="-2 -2 304 304" role="group" aria-label="${transits.length ? "Native planets and current planet positions, counted from the native's Ascendant" : 'D1 (Rasi) chart'}">${cells.map(c => c.base).join('')}${middle}${opt.aspects ? liveArrowsSvg(cells, regions, opt.picked, key, opt.aspects) : ''}${cells.map(c => c.marks).join('')}</svg>`;
}

// D1 on the Charts tab: the same drawing, native planets only.
const livePicked = { d1: null, live: null }; // locked by a click
const liveHover = { d1: null, live: null }; // under the mouse
const liveAspectShow = { native: true, now: true }; // the live chart's checkboxes
const liveShown = which => { const k = livePicked[which] || liveHover[which]; return k && (which === 'd1' || liveAspectShow[k.split(':')[0]]) ? k : null; };
function renderD1AspectChart() {
  const el = document.getElementById('d1AspectChart'); if (!el || !state.chart) return;
  const aspects = document.getElementById('d1AspectsToggle').checked;
  liveSet(el, liveChartSvg(document.getElementById('chartLayout').value, state.chart, [], { aspects, picked: liveShown('d1') }) + (aspects ? `<p class="live-pick">${livePickText(liveShown('d1'), state.chart, [], livePicked.d1)}</p>` : ''));
}
// Replaces content only when it changed, and keeps the keyboard focus where it was.
function liveSet(el, html) {
  if (el.liveHtml === html) return;
  const at = el.contains(document.activeElement) && document.activeElement.dataset.pick;
  el.innerHTML = html; el.liveHtml = html;
  if (at) { const again = el.querySelector(`[data-pick="${at}"][tabindex], button[data-pick="${at}"]`); if (again) again.focus({ preventScroll: true }); }
}

const liveCache = { retroAt: 0, retro: {}, ready: null };
function liveTransitsAt(date) {
  const lon = computePlanetLongitudes(date), minute = Math.floor(date.getTime() / 60000);
  if (liveCache.retroAt !== minute || liveCache.ready !== !!window.SWISSEPH_READY) { // direction rarely changes, so once a minute is enough
    Object.keys(lon).forEach(n => { liveCache.retro[n] = isRetrogradeNow(n, date); });
    liveCache.retroAt = minute; liveCache.ready = !!window.SWISSEPH_READY;
  }
  return Object.keys(LIVE_PLANET_COLORS).filter(n => n !== 'As').map(name => ({ name, longitude: lon[name], retrograde: liveCache.retro[name] }));
}

function renderLiveTransitChart() {
  const el = document.getElementById('liveTransitOutput');
  if (!state.chart) { el.innerHTML = ''; return; }
  if (!el.querySelector('#liveChart')) {
    el.innerHTML = `<h3>Native and current planets (live)</h3>
      <p class="live-key"><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="#c62828" /></svg> Native: <b style="color:#c62828">Ma 6°43'</b></span><span><svg width="15" height="15" aria-hidden="true"><rect x="0.5" y="0.5" width="14" height="14" fill="#fff" stroke="#9e9e9e" /><circle cx="7.5" cy="7.5" r="4" fill="#c62828" /></svg> Now in the sky: <b class="live-box" style="color:#c62828">Ma 6°43'</b></span><span><svg width="30" height="8" aria-hidden="true"><path d="M0 4H24" stroke="#555" stroke-width="1.6" /><path d="M30 4L23 1V7Z" fill="#555" /></svg> native aspect</span><span><svg width="30" height="8" aria-hidden="true"><path d="M0 4H24" stroke="#555" stroke-width="1.6" stroke-dasharray="5 3" /><path d="M30 4L23 1V7Z" fill="#555" /></svg> transit aspect</span><span>R = retrograde</span><span id="liveClock"></span></p>
      <div class="live-aspect-choice" role="group" aria-label="Aspect lines"><span>Aspect lines:</span>
        <label><input type="checkbox" data-aspects="none"> No aspects</label>
        <label><input type="checkbox" data-aspects="native"> Native aspects</label>
        <label><input type="checkbox" data-aspects="now"> Transit aspects</label></div>
      <div id="liveChart"></div><p id="livePick" class="live-pick"></p><div id="liveReadout" class="live-readout"></div>`;
  }
  const now = new Date(), transits = liveTransitsAt(now), any = liveAspectShow.native || liveAspectShow.now;
  el.querySelectorAll('[data-aspects]').forEach(x => { x.checked = x.dataset.aspects === 'none' ? !any : liveAspectShow[x.dataset.aspects]; });
  const set = (id, html) => liveSet(document.getElementById(id), html), checked = id => document.getElementById(id).checked;
  set('liveClock', now.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }));
  set('liveChart', liveChartSvg(document.getElementById('chartLayout').value, state.chart, transits, { scale: checked('liveScaleToggle'), aspects: any && liveAspectShow, picked: liveShown('live') }));
  set('livePick', any ? livePickText(liveShown('live'), state.chart, transits, livePicked.live) : '');
  const ascSign = Math.floor(normalizeDegrees(state.chart.ascendant.longitude) / 30);
  set('liveReadout', transits.map(t => {
    const s = Math.floor(normalizeDegrees(t.longitude) / 30);
    return `<button type="button" class="live-box" data-pick="now:${t.name}"><b style="color:${LIVE_PLANET_COLORS[t.name]}">${t.name}</b> ${SIGNS[s]} ${formatDegMinSec(t.longitude)}${liveRetroMark(t)} · house ${wholeSignHouseOf(s, ascSign)}</button>`;
  }).join(''));
}

// Updates every second, only while the chart is on screen (and not in the
// middle of a press, which redrawing would cancel).
function startLiveTransitChart() {
  let pressing = false;
  const release = () => { pressing = false; };
  document.getElementById('tabCharts').addEventListener('pointerdown', () => { pressing = true; });
  ['pointerup', 'pointercancel'].forEach(e => document.addEventListener(e, () => setTimeout(release)));
  const draw = which => { if (!state.chart) return; if (which === 'd1') renderD1AspectChart(); else renderLiveTransitChart(); };
  const chartOf = t => (!t ? null : t.closest('#d1AspectChart') ? 'd1' : 'live');
  // Sets one planet (or none) across both charts and redraws what changed.
  const put = (store, which, key) => ['d1', 'live'].forEach(w => {
    const next = w === which ? key : null;
    if (store[w] !== next) { store[w] = next; draw(w); }
  });
  // Pointing at a planet shows its aspects (a finger has no hover: it taps).
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const t = e.target.closest('[data-pick]:not(.live-clear)');
    put(liveHover, chartOf(t), t && t.dataset.pick);
  });
  document.documentElement.addEventListener('pointerleave', () => put(liveHover, null, null));
  // Clicking a planet locks it; clicking it again, or anywhere else, releases it.
  const choose = e => {
    const t = e.target.closest && e.target.closest('[data-pick]');
    if (e.type === 'keydown') {
      if (e.key === 'Escape') { put(livePicked, null, null); return; }
      if (!t || t.tagName === 'BUTTON' || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
    }
    const which = chartOf(t);
    put(livePicked, which, t && livePicked[which] !== t.dataset.pick ? t.dataset.pick : null);
  };
  ['click', 'keydown'].forEach(e => document.addEventListener(e, choose));
  document.getElementById('d1AspectsToggle').addEventListener('change', renderD1AspectChart);
  document.getElementById('liveScaleToggle').addEventListener('change', renderLiveTransitChart);
  // "No aspects" clears the other two; unticking it brings both back.
  document.getElementById('liveTransitOutput').addEventListener('change', e => {
    const k = e.target.dataset.aspects; if (!k) return;
    if (k === 'none') liveAspectShow.native = liveAspectShow.now = !e.target.checked; else liveAspectShow[k] = e.target.checked;
    renderLiveTransitChart();
  });
  setInterval(() => {
    const el = document.getElementById('liveTransitOutput');
    if (state.chart && !pressing && !document.hidden && el.offsetParent) renderLiveTransitChart();
  }, 1000);
}
