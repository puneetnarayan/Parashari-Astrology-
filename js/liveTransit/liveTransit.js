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

function liveChartSvg(layout, chart, transits) {
  const asc = chart.ascendant.longitude;
  const items = liveItems([{ name: 'As', longitude: asc }].concat(chart.planets), transits);
  const cells = liveRegions(layout, Math.floor(normalizeDegrees(asc) / 30)).map(r => {
    const here = items.filter(i => i.signIndex === r.signIndex);
    const marks = liveSlots(r, [here.filter(i => !i.transit), here.filter(i => i.transit)]).map(p => {
      const color = LIVE_PLANET_COLORS[p.item.name];
      const frame = p.item.transit ? `<rect x="${(p.x - p.w / 2).toFixed(2)}" y="${(p.y - p.h / 2).toFixed(2)}" width="${p.w.toFixed(2)}" height="${p.h.toFixed(2)}" rx="1" fill="#fff" stroke="#9e9e9e" stroke-width="0.5" />` : '';
      return `<g class="${p.item.transit ? 'live-transit' : 'live-natal'}" data-planet="${p.item.name}" data-house="${r.house}">${frame}<text x="${p.x.toFixed(2)}" y="${(p.y + 2.1 * p.scale).toFixed(2)}" text-anchor="middle" font-weight="bold" fill="${color}" style="font-size:${(LIVE_FONT * p.scale).toFixed(2)}px">${p.item.text}</text></g>`;
    }).join('');
    return `<polygon points="${r.points.map(p => p.join(',')).join(' ')}" fill="#fff" stroke="#555" stroke-width="1" />
      <text x="${r.sign[0]}" y="${r.sign[1]}" text-anchor="middle" fill="#333" style="font-size:7px" font-weight="bold">${SIGNS[r.signIndex].slice(0, 3)} <tspan fill="#999" font-weight="normal" style="font-size:5.5px">${r.house}</tspan></text>${marks}`;
  }).join('');
  const middle = layout === 'south' ? '<text x="150" y="148" text-anchor="middle" fill="#777" style="font-size:7px">Native + current transits</text>' : '';
  return `<svg class="live-chart-svg" viewBox="-2 -2 304 304" role="img" aria-label="Native planets and current planet positions, counted from the native's Ascendant">${cells}${middle}</svg>`;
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
      <p class="live-key"><span>Native: <b style="color:#c62828">Ma 6°43'</b></span><span>Now in the sky: <b class="live-box" style="color:#c62828">Ma 6°43'</b></span><span>R = retrograde</span><span id="liveClock"></span></p>
      <div id="liveChart"></div><div id="liveReadout" class="live-readout"></div>`;
  }
  const now = new Date(), transits = liveTransitsAt(now);
  const set = (id, html) => { const e = document.getElementById(id); if (e.liveHtml !== html) { e.innerHTML = html; e.liveHtml = html; } };
  set('liveClock', now.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' }));
  set('liveChart', liveChartSvg(document.getElementById('chartLayout').value, state.chart, transits));
  const ascSign = Math.floor(normalizeDegrees(state.chart.ascendant.longitude) / 30);
  set('liveReadout', transits.map(t => {
    const s = Math.floor(normalizeDegrees(t.longitude) / 30);
    return `<span class="live-box"><b style="color:${LIVE_PLANET_COLORS[t.name]}">${t.name}</b> ${SIGNS[s]} ${formatDegMinSec(t.longitude)}${liveRetroMark(t)} · house ${wholeSignHouseOf(s, ascSign)}</span>`;
  }).join(''));
}

// Updates every second, only while the chart is on screen.
function startLiveTransitChart() {
  setInterval(() => {
    const el = document.getElementById('liveTransitOutput');
    if (state.chart && !document.hidden && el.offsetParent) renderLiveTransitChart();
  }, 1000);
}
