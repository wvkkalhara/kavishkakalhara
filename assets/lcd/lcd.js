/* HD44780 character LCD on its real 5x8 dot grid.
   The static drawings in index.html use the same glyphs and geometry, so the no-JavaScript
   fallback and the live display are identical. "~" is drawn as an arrow, as in the ROM. */
window.LCD = (() => {
  'use strict';
  const G = ('0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649552250 0005030000 ' +
    '001C224100 0041221C00 082A1C2A08 08083E0808 0050300000 0808080808 0060600000 2010080402 ' +
    '3E5149453E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503 ' +
    '3649494936 064949291E 0036360000 0056360000 0008142241 1414141414 4122140800 0201510906 ' +
    '324979413E 7E1111117E 7F49494936 3E41414122 7F4141221C 7F49494941 7F09090101 3E41415132 ' +
    '7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F0204027F 7F0408107F 3E4141413E ' +
    '7F09090906 3E4151215E 7F09192946 4649494931 01017F0101 3F4040403F 1F2040201F 7F2018207F ' +
    '6314081463 0304780403 6151494543 00007F4141 0204081020 41417F0000 0402010204 4040404040 ' +
    '0001020400 2054545478 7F48444438 3844444420 384444487F 3854545418 087E090102 18A4A4A47C ' +
    '7F08040478 00447D4000 2040443D00 007F102844 00417F4000 7C04180478 7C08040478 3844444438 ' +
    '7C14141408 081414187C 7C08040408 4854545420 043F444020 3C4040207C 1C2040201C 3C4030403C ' +
    '4428102844 0C5050503C 4464544C44 0008364100 00007F0000 0041360800 08082A1C08').split(' ');

  /* one dot grid step is 1 x DY units; a dot fills DW x DH of it; a cell advances CW, a row RH */
  const DY = 1.16, DW = 0.9, DH = +(DW * DY).toFixed(4), CW = 6, RH = 8 * DY + 1.5;
  const BLOCK = '█';
  const n = (v) => +v.toFixed(3);

  function glyph(ch, x, y) {
    let columns;
    if (ch === BLOCK) columns = [255, 255, 255, 255, 255];
    else {
      let code = ch.charCodeAt(0) - 32;
      if (!(code >= 0 && code < G.length)) code = 31; /* "?" like the real module */
      columns = [0, 1, 2, 3, 4].map((i) => parseInt(G[code].substr(i * 2, 2), 16));
    }
    let d = '';
    for (let cx = 0; cx < 5; cx++) {
      for (let cy = 0; cy < 8; cy++) {
        if (columns[cx] >> cy & 1) d += `M${x + cx} ${n(y + cy * DY)}h${DW}v${DH}h-${DW}z`;
      }
    }
    return d;
  }

  /* Take over one of the static <svg class="lcd"> drawings. */
  function hydrate(svg) {
    const cols = +svg.dataset.cols;
    const rows = +svg.dataset.rows;
    const cells = svg.querySelectorAll('.on > path');
    const cur = svg.querySelector('.cur');
    const shown = new Array(cols * rows);
    return {
      svg,
      cols,
      rows,
      write(lines) {
        for (let r = 0; r < rows; r++) {
          const line = lines[r] || '';
          for (let c = 0; c < cols; c++) {
            const ch = line.charAt(c) || ' ';
            const i = r * cols + c;
            if (shown[i] !== ch) {
              shown[i] = ch;
              cells[i].setAttribute('d', glyph(ch, c * CW, r * RH));
            }
          }
        }
      },
      /* underline cursor; call with no arguments to hide it */
      cursor(r, c) {
        if (r === undefined || c < 0 || c >= cols) {
          cur.classList.remove('blink');
          return;
        }
        cur.setAttribute('x', c * CW);
        cur.setAttribute('y', n(r * RH + 7 * DY));
        cur.classList.add('blink');
      }
    };
  }

  /* Build a new screen in JS (same geometry as the static drawings) and return it hydrated. */
  let uid = 0;
  function create(cols, rows) {
    const NS = 'http://www.w3.org/2000/svg', id = 'cell-dyn' + (++uid);
    const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const svg = mk('svg', { class: 'lcd', 'data-cols': cols, 'data-rows': rows, 'aria-hidden': 'true', focusable: 'false',
      viewBox: `0 0 ${n((cols - 1) * CW + 4 + DW)} ${n((rows - 1) * RH + 7 * DY + DH)}` });
    let cell = '';
    for (let cx = 0; cx < 5; cx++) for (let cy = 0; cy < 8; cy++) cell += `M${cx} ${n(cy * DY)}h${DW}v${DH}h-${DW}z`;
    const defs = mk('defs', {}); defs.append(mk('path', { id, d: cell }));
    const off = mk('g', { class: 'off' }), on = mk('g', { class: 'on' });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      off.append(mk('use', { href: '#' + id, x: c * CW, y: n(r * RH) }));
      on.append(mk('path', { d: '' }));
    }
    svg.append(defs, off, on, mk('rect', { class: 'cur', width: 5 * DW, height: DH, x: 0, y: 0 }));
    return hydrate(svg);
  }

  return { hydrate, create, BLOCK, geometry: { DY, DW, DH, CW, RH } };
})();
