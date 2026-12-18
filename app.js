const CARD = {
  width: 24, length: 82, thickness: 2.8, rail: 2,
  detect: 3.8, handleLen: 21
};

const SPEC = {
  14: { zero: { bar: 1.7, gap: 0.5 }, one: { bar: 0.9, gap: 1.3 }, max: 16383 },
  12: { zero: { bar: 1.9, gap: 0.6 }, one: { bar: 1.0, gap: 1.5 }, max: 4095 }
};

const $ = id => document.getElementById(id);
const state = { bits: 14, code: 5555, scale: 7, bars: [], bin: '' };

const nf = n => String(n).replace('.', ',');
const fx = n => Number(n.toFixed(4));

function compute() {
  const mode = SPEC[state.bits];
  const raw = $('codeInput').value.trim();
  const num = Number(raw);
  const err = !raw || !Number.isInteger(num) || num < 0 || num > mode.max;
  $('codeHint').textContent = err ? `0 – ${mode.max}` : '';
  $('codeHint').classList.toggle('error', err);

  state.code = err ? 0 : num;
  state.bin = state.code.toString(2).padStart(state.bits, '0');

  state.bars = [];
  let y = CARD.detect;
  for (const ch of state.bin) {
    const d = ch === '0' ? mode.zero : mode.one;
    y += d.gap;
    state.bars.push({ y, h: d.bar, gap: d.gap });
    y += d.bar;
  }
  state.codeEnd = y;
}

function svgMarks(body) {
  const out = [];
  if (body) out.push(`<rect x="0" y="0" width="${CARD.width}" height="${CARD.length}" fill="#fff" stroke="#999" stroke-width=".4"/>`);
  out.push(`<rect x="${CARD.rail}" y="0" width="${CARD.width - 2 * CARD.rail}" height="${CARD.detect}" fill="#000"/>`);
  for (const b of state.bars) {
    out.push(`<rect x="${CARD.rail}" y="${fx(b.y)}" width="${CARD.width - 2 * CARD.rail}" height="${fx(b.h)}" fill="#000"/>`);
  }
  const hy = CARD.length - CARD.handleLen / 2;
  const digits = state.bits === 14 ? 5 : 4;
  out.push(`<text x="3" y="${hy - 6}" font-family="Arial,sans-serif" font-size="2.6" font-weight="bold">ELECTRA</text>`);
  out.push(`<text x="3" y="${hy - 2.4}" font-family="Arial,sans-serif" font-size="2.3" font-weight="bold">${String(state.code).padStart(digits, '0')}</text>`);
  out.push(`<circle cx="${CARD.width / 2}" cy="${hy + 5}" r="3.2" fill="none" stroke="#000" stroke-width=".6"/>`);
  return out.join('\n');
}

function render() {
  compute();
  const w = CARD.width + 2, h = CARD.length + 2;
  const svg = $('cardSvg');
  svg.setAttribute('width', Math.round(w * state.scale));
  svg.setAttribute('height', Math.round(h * state.scale));
  svg.setAttribute('viewBox', `-1 -1 ${w} ${h}`);
  svg.innerHTML = svgMarks(true);
  $('binOut').textContent = state.bin.match(/.{1,4}/g).join(' ');
  $('codeLenOut').textContent = nf(state.bars.reduce((a, b) => a + b.h + b.gap, 0)) + ' mm';
}

function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function fileExt(ext) { return `cartela_${state.bits}biti_${state.code}.${ext}`; }

function downloadSVG() {
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}mm" height="${CARD.length}mm" viewBox="0 0 ${CARD.width} ${CARD.length}">${svgMarks(false)}</svg>`;
  download(fileExt('svg'), new Blob([s], { type: 'image/svg+xml' }));
}

function downloadPNG() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width * 12}" height="${CARD.length * 12}" viewBox="0 0 ${CARD.width} ${CARD.length}"><rect width="100%" height="100%" fill="#fff"/>${svgMarks(false)}</svg>`;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = CARD.width * 12; c.height = CARD.length * 12;
    c.getContext('2d').drawImage(img, 0, 0);
    c.toBlob(b => download(fileExt('png'), b));
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const stl = [];
function facet(a, b, c) {
  stl.push(`facet normal 0 0 0\nouter loop\nvertex ${fx(a[0])} ${fx(a[1])} ${fx(a[2])}\nvertex ${fx(b[0])} ${fx(b[1])} ${fx(b[2])}\nvertex ${fx(c[0])} ${fx(c[1])} ${fx(c[2])}\nendloop\nendfacet`);
}
function quad(a, b, c, d) { facet(a, b, c); facet(a, c, d); }
function prism(v) {
  quad(v[3], v[2], v[1], v[0]); quad(v[4], v[5], v[6], v[7]);
  quad(v[0], v[1], v[5], v[4]); quad(v[2], v[3], v[7], v[6]);
  quad(v[3], v[0], v[4], v[7]); quad(v[1], v[2], v[6], v[5]);
}
function box(x, y, z, w, l, h) {
  prism([[x,y,z],[x+w,y,z],[x+w,y+l,z],[x,y+l,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+l,z+h],[x,y+l,z+h]]);
}
function plateWithHole(x0, y0, x1, y1, cx, cy, r, z, h, seg = 64) {
  const ray = a => {
    const dx = Math.cos(a), dy = Math.sin(a);
    let t = Infinity;
    if (dx > 1e-9) t = Math.min(t, (x1 - cx) / dx); else if (dx < -1e-9) t = Math.min(t, (x0 - cx) / dx);
    if (dy > 1e-9) t = Math.min(t, (y1 - cy) / dy); else if (dy < -1e-9) t = Math.min(t, (y0 - cy) / dy);
    return [cx + t * dx, cy + t * dy];
  };
  for (let i = 0; i < seg; i++) {
    const a0 = 2 * Math.PI * i / seg, a1 = 2 * Math.PI * (i + 1) / seg;
    const i0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
    const i1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
    const o0 = ray(a0), o1 = ray(a1);
    prism([
      [i0[0], i0[1], z], [o0[0], o0[1], z], [o1[0], o1[1], z], [i1[0], i1[1], z],
      [i0[0], i0[1], z + h], [o0[0], o0[1], z + h], [o1[0], o1[1], z + h], [i1[0], i1[1], z + h]
    ]);
  }
}

function downloadSTL() {
  stl.length = 0;
  const W = CARD.width, L = CARD.length, T = CARD.thickness, R = CARD.rail;
  box(0, 0, 0, L, R, T);
  box(0, W - R, 0, L, R, T);
  box(0, R, 0, CARD.detect, W - 2 * R, T);
  for (const b of state.bars) box(b.y, R, 0, b.h, W - 2 * R, T);
  const hx = L - CARD.handleLen;
  plateWithHole(hx, R, L, W - R, hx + CARD.handleLen / 2, W / 2, 3.2, 0, T);
  const s = `solid electra\n${stl.join('\n')}\nendsolid electra\n`;
  download(fileExt('stl'), new Blob([s], { type: 'model/stl' }));
}

function info() {
  document.getElementById("info_popup").style.visibility = "visible";
}

function close_info() {
  document.getElementById("info_popup").style.visibility = "hidden";
}
$('codeInput').addEventListener('input', render);
document.querySelectorAll('input[name="bits"]').forEach(r => r.addEventListener('change', () => {
  state.bits = Number(r.value);
  $('codeInput').max = SPEC[state.bits].max;
  if (state.code > SPEC[state.bits].max) $('codeInput').value = SPEC[state.bits].max;
  render();
}));
$('scaleRange').addEventListener('input', e => {
  state.scale = Number(e.target.value);
  $('scaleValue').textContent = state.scale;
  render();
});
$('btnSvg').addEventListener('click', downloadSVG);
$('btnPng').addEventListener('click', downloadPNG);
$('btnStl').addEventListener('click', downloadSTL);

render();
