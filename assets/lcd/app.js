/* LCD Lab: the live module, the distance sensor, the pointer and the small motions.
   Every part is optional. If this file never runs, the page is complete as written. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const mq = (q) => window.matchMedia(q);
  const watch = (m, fn) => (m.addEventListener ? m.addEventListener('change', fn) : m.addListener(fn));
  const reduced = mq('(prefers-reduced-motion: reduce)');
  const finePointer = mq('(hover: hover) and (pointer: fine)');
  const forced = mq('(forced-colors: active)');
  const dark = mq('(prefers-color-scheme: dark)');
  const moving = () => !reduced.matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const twoThemes = Boolean(window.CSS && CSS.supports && CSS.supports('color', 'light-dark(#000, #fff)'));
  const isBlue = () => {
    const chosen = root.getAttribute('data-theme');
    return twoThemes && (chosen ? chosen === 'blue' : dark.matches);
  };

  const screens = {};
  if (window.LCD) $$('svg[data-lcd-screen]').forEach((svg) => { screens[svg.dataset.lcdScreen] = window.LCD.hydrate(svg); });

  /* Break text into LCD rows between words; very long words are cut at the edge. */
  function wrap(text, cols) {
    const rows = [''];
    String(text).replace(/\s+/g, ' ').split(' ').forEach((word) => {
      let rest = word;
      const last = rows.length - 1;
      if (rows[last] && (rows[last] + ' ' + rest).length <= cols) { rows[last] += ' ' + rest; return; }
      if (rows[last]) rows.push('');
      while (rest.length > cols) { rows[rows.length - 1] = rest.slice(0, cols); rest = rest.slice(cols); rows.push(''); }
      rows[rows.length - 1] = rest;
    });
    return rows;
  }

  const features = [];
  const feature = (fn) => features.push(fn);

  /* ---------------------------------------------------------------- backlight (theme) */
  feature(() => {
    if (!twoThemes) return; /* one backlight only: no switch to offer */
    const button = $('.backlight');
    const label = $('.backlight-label', button);
    const meta = $('meta[name="theme-color"]');
    const paint = () => {
      const blue = isBlue();
      label.textContent = blue ? 'Green backlight' : 'Blue backlight';
      button.dataset.lcd = blue ? 'Backlight: green' : 'Backlight: blue';
      meta.content = blue ? '#1d47cf' : '#a9cd2c';
    };
    button.addEventListener('click', () => {
      const next = isBlue() ? 'green' : 'blue';
      const apply = () => {
        root.setAttribute('data-theme', next);
        paint();
        document.dispatchEvent(new CustomEvent('backlight'));
      };
      try { localStorage.setItem('kk-backlight', next); } catch (e) { /* private window */ }
      if (document.startViewTransition && moving()) document.startViewTransition(apply);
      else apply();
    });
    watch(dark, paint);
    paint();
    button.hidden = false;
  });

  /* ---------------------------------------------------------------- the hero module */
  const hero = $('.hero');
  const heroState = { dist: null };

  feature(() => {
    const NAME = 'Kavishka Kalhara';
    const ROLE = 'I build websites';
    const range = $('#range');
    const rangeWrap = $('.range-wrap');
    const input = $('#print');
    const state = { hint: null, typed: '', typing: false, typedUntil: 0, distUntil: 0, boot: null };
    let timer = 0;

    const reading = (cm) => (cm > 400 ? '  Out of range' : `Distance: ${String(cm).padStart(3, ' ')} cm`);

    function secondRow(now) {
      if (state.typing) return state.typed.slice(-16);
      if (state.hint) return state.hint.slice(0, 16);
      if (state.distUntil > now) return reading(heroState.dist);
      if (state.typed && state.typedUntil > now) return state.typed.slice(-16);
      return ROLE;
    }

    function render() {
      const now = performance.now();
      const row = secondRow(now);
      if (state.boot) {
        const b = state.boot;
        screens.wide.write([b.name, b.role]);
        screens.name.write([b.name.slice(0, 8), b.blocks ? '' : b.name.slice(9)]);
        screens.role.write([b.role]);
      } else {
        screens.wide.write([NAME, row]);
        screens.name.write([NAME.slice(0, 8), NAME.slice(9)]);
        screens.role.write([row]);
      }
      const at = state.typing ? Math.min(state.typed.length, 15) : -1;
      screens.wide.cursor(...(at < 0 ? [] : [1, at]));
      screens.role.cursor(...(at < 0 ? [] : [0, at]));

      clearTimeout(timer);
      const next = [state.distUntil, state.typedUntil].filter((t) => t > now);
      if (next.length) timer = setTimeout(render, Math.min(...next) - now + 20);
    }

    /* The distance from the sensor to a point, scaled so the far corner is just out of range. */
    function sensorPoint() {
      const r = $('.sr04', $('.bench')).getBoundingClientRect();
      const k = r.width / 64;
      return { x: r.left + 32 * k, y: r.top + 15 * k };
    }
    function measure(x, y) {
      const s = sensorPoint();
      const box = hero.getBoundingClientRect();
      const far = Math.max(
        Math.hypot(s.x - box.left, s.y - box.top),
        Math.hypot(box.right - s.x, s.y - box.top)
      );
      return Math.max(2, Math.round((Math.hypot(x - s.x, y - s.y) / (far * .94)) * 400));
    }
    function setRange(cm) {
      const v = clamp(cm, 2, 400);
      range.value = v;
      range.setAttribute('aria-valuetext', `${v} centimetres`);
      rangeWrap.style.setProperty('--d', ((v - 2) / 398).toFixed(4));
    }
    function report(cm, hold) {
      heroState.dist = cm;
      state.distUntil = performance.now() + hold;
      setRange(cm);
      render();
    }

    /* dots that darken under the pointer, and the ultrasonic pings */
    let scope = null;
    try { scope = makeScope(sensorPoint); } catch (e) { scope = null; }
    const mouse = (e) => e.pointerType === 'mouse';

    hero.addEventListener('pointermove', (e) => {
      if (!mouse(e)) return;
      if (scope) scope.press(e.clientX, e.clientY);
      const t = e.target;
      if (t.closest('a, button, input, label')) {
        if (state.distUntil) { state.distUntil = 0; render(); }
        return;
      }
      report(measure(e.clientX, e.clientY), 1500);
      if (scope && !t.closest('.intro, .nav, .ranger')) scope.send(e.clientX, e.clientY);
    });
    hero.addEventListener('pointerleave', () => { state.distUntil = 0; state.hint = null; render(); });

    /* touch and pen: a tap places the obstacle and sends a wave through the dots */
    document.addEventListener('kk:tap', (e) => {
      const { x, y, target } = e.detail;
      if (!hero.contains(target)) return;
      if (scope) scope.wave(x, y, .9);
      if (target.closest('a, button, input, label, .ranger')) return;
      report(measure(x, y), 3200);
      if (scope) scope.send(x, y, true);
    });

    range.addEventListener('input', () => { report(+range.value, 2600); });

    /* whatever the pointer or the keyboard is on, the screen says */
    $$('[data-lcd]', hero).forEach((el) => {
      const on = () => { state.hint = el.dataset.lcd; render(); };
      const off = () => { state.hint = null; render(); };
      el.addEventListener('pointerenter', (e) => { if (mouse(e)) on(); });
      el.addEventListener('pointerleave', off);
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) on(); });
      el.addEventListener('blur', off);
      el.addEventListener('click', () => { if (el.classList.contains('backlight')) on(); });
    });

    input.addEventListener('focus', () => {
      state.typing = true;
      state.boot = null;
      render();
      if (mq('(max-width: 699px)').matches) {
        setTimeout(() => $('.screen-role').scrollIntoView({ block: 'start', behavior: moving() ? 'smooth' : 'auto' }), 280);
      }
    });
    input.addEventListener('input', () => {
      state.typed = input.value;
      render();
      if (scope) scope.flash(1, Math.min(state.typed.length, 16) - 1);
    });
    input.addEventListener('blur', () => {
      state.typing = false;
      state.typedUntil = state.typed ? performance.now() + 5000 : 0;
      render();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { input.value = ''; state.typed = ''; render(); input.blur(); }
      if (e.key === 'Enter') input.blur();
    });

    setRange(+range.value);
    $('.ranger').hidden = false;
    $('.print').hidden = false;

    /* power-on: the row of blocks every Arduino class knows, then lcd.print() */
    if (root.classList.contains('boot') && moving() && window.scrollY < 40) {
      const block = window.LCD.BLOCK;
      state.boot = { name: block.repeat(16), role: '', blocks: true };
      render();
      let i = 0;
      const type = () => {
        if (!state.boot) return;
        i += 1;
        state.boot = { name: NAME.slice(0, i), role: ROLE.slice(0, Math.max(0, i - 16)), blocks: false };
        render();
        if (i < 32) setTimeout(type, i === 16 ? 140 : 26);
        else {
          state.boot = null;
          render();
          if (scope) { const s = sensorPoint(); scope.wave(s.x, s.y, .75); }
        }
      };
      if (root.classList.contains('kk-go') || !root.classList.contains('kk-load')) setTimeout(type, 420);
      else window.addEventListener('kk-loader-out', () => setTimeout(type, 420), { once: true });
    } else {
      render();
    }
    root.classList.remove('boot');
  });

  /* ---------------------------------------------------------------- the dot field and the pings */
  function makeScope(sensorPoint) {
    const { DY, DW, DH, CW, RH } = window.LCD.geometry;
    const canvas = $('.pings', hero);
    const ctx = canvas.getContext('2d');
    const svg = $('.sr04', $('.bench'));
    const tx = $('.tx', svg);
    const rx = $('.rx', svg);
    const lcds = ['wide', 'name', 'role'].map((k) => screens[k]);
    const charge = lcds.map((l) => new Float32Array(l.cols * l.rows * 40));
    let pings = [];
    let waves = [];
    let raf = 0;
    let prev = 0;
    let lastPing = 0;
    let size = '';
    const alive = () => moving() && !forced.matches;

    function fit() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = hero.clientWidth;
      const h = hero.clientHeight;
      const key = `${w}x${h}@${dpr}`;
      if (key === size) return;
      size = key;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /* where each screen sits inside the hero, and how big one dot step is */
    function geometry() {
      const box = hero.getBoundingClientRect();
      return lcds.map((l) => {
        const r = l.svg.getBoundingClientRect();
        return r.width ? { x: r.left - box.left, y: r.top - box.top, s: r.width / l.svg.viewBox.baseVal.width } : null;
      });
    }

    /* raise the charge of every dot within reach of a point */
    function charged(px, py, reachFor, strength) {
      geometry().forEach((g, i) => {
        if (!g) return;
        const l = lcds[i];
        const buf = charge[i];
        const reach = reachFor(g);
        for (let r = 0; r < l.rows; r++) {
          const top = g.y + r * RH * g.s;
          if (py < top - reach || py > top + 9.3 * g.s + reach) continue;
          for (let c = 0; c < l.cols; c++) {
            const left = g.x + c * CW * g.s;
            if (px < left - reach || px > left + 5 * g.s + reach) continue;
            for (let k = 0; k < 40; k++) {
              const dx = left + (((k / 8) | 0) + .45) * g.s - px;
              const dy = top + ((k % 8) * DY + DH / 2) * g.s - py;
              const v = strength(Math.hypot(dx, dy), reach);
              const at = (r * l.cols + c) * 40 + k;
              if (v > buf[at]) buf[at] = v;
            }
          }
        }
      });
    }

    const flashRim = (el) => { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 130); };

    /* a short wavefront: it never grows wider than a hand, so it stays out of the words' way */
    function arc(p, radius, width, alpha) {
      const step = 12 / Math.max(radius, 24);
      const spread = Math.min(width, (width * 260) / Math.max(radius, 1));
      ctx.globalAlpha = alpha;
      for (let a = p.a - spread; a <= p.a + spread + .001; a += step) {
        ctx.fillRect(Math.round(p.x + Math.cos(a) * radius - 3), Math.round(p.y + Math.sin(a) * radius - 3), 6, 6);
      }
    }

    function draw(now) {
      raf = 0;
      const dt = prev ? Math.min(64, now - prev) : 16;
      prev = now;
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

      waves = waves.filter((w) => {
        const radius = (now - w.t) * 1.5;
        if (radius > w.far) return false;
        charged(w.x, w.y, () => radius + 60, (d) => {
          const off = Math.abs(d - radius);
          return off < 60 ? w.power * (1 - off / 60) : 0;
        });
        return true;
      });

      ctx.fillStyle = getComputedStyle(hero).color;
      let live = false;
      geometry().forEach((g, i) => {
        const l = lcds[i];
        const buf = charge[i];
        for (let at = 0; at < buf.length; at++) {
          if (!buf[at]) continue;
          buf[at] = Math.max(0, buf[at] - dt / 620);
          if (!buf[at] || !g) continue;
          live = true;
          const cell = (at / 40) | 0;
          const k = at % 40;
          const c = cell % l.cols;
          const r = (cell / l.cols) | 0;
          ctx.globalAlpha = Math.min(1, buf[at]) * .38;
          ctx.fillRect(g.x + (c * CW + ((k / 8) | 0)) * g.s, g.y + (r * RH + (k % 8) * DY) * g.s, DW * g.s, DH * g.s);
        }
      });

      pings = pings.filter((p) => {
        const gone = (now - p.t) * 1.35;
        if (gone >= p.d * 2) { flashRim(rx); return false; }
        if (gone < p.d) {
          arc(p, gone, .24, .42 - .24 * (gone / p.d));
          if (gone > 40) arc(p, gone - 22, .2, .18 - .1 * (gone / p.d));
        } else {
          arc(p, p.d * 2 - gone, .12, .18);
        }
        return true;
      });
      ctx.globalAlpha = 1;
      if (live || pings.length || waves.length) raf = requestAnimationFrame(draw);
      else prev = 0;
    }
    const run = () => { if (!raf) { fit(); prev = 0; raf = requestAnimationFrame(draw); } };
    const local = (x, y) => { const box = hero.getBoundingClientRect(); return { x: x - box.left, y: y - box.top }; };

    return {
      /* a finger on a real LCD leaves a dark patch: so does the pointer */
      press(clientX, clientY) {
        if (!alive()) return;
        const p = local(clientX, clientY);
        charged(p.x, p.y, (g) => Math.max(46, g.s * 5.2), (d, reach) => (d < reach ? 1 - (d / reach) ** 2 : 0));
        run();
      },
      wave(clientX, clientY, power) {
        if (!alive()) return;
        const p = local(clientX, clientY);
        const far = Math.hypot(hero.clientWidth, hero.clientHeight);
        waves.push({ t: performance.now(), x: p.x, y: p.y, far, power });
        run();
      },
      /* the cell just written flickers, like a refresh */
      flash(row, col) {
        if (!alive() || col < 0) return;
        const geo = geometry();
        const i = geo[0] ? 0 : 2;
        const r = i === 0 ? row : 0;
        for (let k = 0; k < 40; k++) charge[i][(r * lcds[i].cols + col) * 40 + k] = 1;
        run();
      },
      send(clientX, clientY, now) {
        if (!alive()) return;
        const t = performance.now();
        if (!now && t - lastPing < 430) return;
        lastPing = t;
        const s = sensorPoint();
        const from = local(s.x, s.y);
        const d = Math.hypot(clientX - s.x, clientY - s.y);
        if (d < 40) return;
        pings.push({ t, x: from.x, y: from.y, d, a: Math.atan2(clientY - s.y, clientX - s.x) });
        flashRim(tx);
        run();
      }
    };
  }

  /* ---------------------------------------------------------------- the pointer */
  feature(() => {
    const peek = $('.peek');
    const preview = $('.preview');
    const previewImg = $('img', preview);
    const pointer = { x: -1, y: -1, on: false };
    let cx = null;
    let dot;
    let ring;
    let tag;
    let raf = 0;
    let prev = 0;
    let broken = false;
    let target = null;
    let mode = 'free';
    let pressed = false;
    let follower = null; /* { el, key } the card that trails the pointer, if any */
    const ringAt = { x: 0, y: 0, w: 38, h: 38 };
    const cardAt = { x: 0, y: 0 };
    const magnets = $$('[data-magnetic]');

    const allowed = () => !broken && finePointer.matches && !reduced.matches && !forced.matches;

    function build() {
      cx = document.createElement('div');
      cx.className = 'cx';
      cx.setAttribute('aria-hidden', 'true');
      cx.innerHTML = '<div class="cx-ring"><i></i><i></i><i></i><i></i></div><div class="cx-dot"></div><div class="cx-tag"></div>';
      document.body.appendChild(cx);
      [ring, dot, tag] = [cx.children[0], cx.children[1], cx.children[2]];
    }

    function dropCard() {
      if (follower) follower.el.classList.remove('on');
      follower = null;
    }
    function off() {
      pointer.on = false;
      root.classList.remove('cursor-on');
      if (cx) cx.classList.add('off');
      dropCard();
      magnets.forEach((m) => { m.style.translate = ''; });
      cancelAnimationFrame(raf);
      raf = 0;
    }
    function fail() {
      broken = true;
      try { off(); } finally { root.classList.remove('cursor-on'); }
    }
    const guard = (fn) => (arg) => { if (broken) return; try { fn(arg); } catch (err) { fail(); } };

    /* a screenshot shows where it leads; a role shows the site itself */
    function card(node) {
      const shot = node.closest('[data-peek]');
      const role = node.closest('[data-preview]');
      const key = shot || role;
      if (follower && follower.key === key) return;
      dropCard();
      if (!key) return;
      if (shot) {
        if (!screens.peek) return;
        screens.peek.write(['Open live site ~', shot.dataset.peek]);
        follower = { el: peek, key };
      } else {
        previewImg.src = role.dataset.preview;
        follower = { el: preview, key };
      }
      cardAt.x = pointer.x + 26;
      cardAt.y = follower.el === preview && pointer.y > follower.el.offsetHeight + 36 ? pointer.y - follower.el.offsetHeight - 22 : pointer.y + 26;
      follower.el.style.transform = `translate3d(${cardAt.x}px, ${cardAt.y}px, 0)`;
      follower.el.classList.add('on');
    }

    /* What is under the pointer decides what the ring does. */
    function look(el) {
      const node = el && el.nodeType === 1 ? el : null;
      target = null;
      if (!node) { mode = 'free'; return; }
      if (node.closest('input, textarea, select')) mode = 'native';
      else {
        const picture = node.closest('[data-peek], .ph');
        const hit = node.closest('a[href], button, summary, [role="button"]');
        if (picture) mode = 'view';
        else if (hit) { mode = 'lock'; target = hit; }
        else mode = 'free';
      }
      const area = node.closest('[data-tone]');
      let tone = area ? area.dataset.tone : 'light';
      if (tone === 'lcd') tone = isBlue() ? 'dark' : 'light';
      else if (isBlue() && node.closest('.recognition, .about')) tone = 'dark';
      if (mode === 'view') tone = 'dark';
      cx.dataset.tone = tone;
      cx.dataset.mode = mode;
      card(node);
      /* the live reading rides along only over open screen, never over words or controls */
      const free = mode === 'free' && node.closest('.hero') && !node.closest('.lead, .avail, .nav-links, .ranger, .print');
      tag.classList.toggle('on', Boolean(free));
    }

    function frame(now) {
      raf = 0;
      const dt = Math.min(64, now - (prev || now - 16));
      prev = now;
      let goal;
      if (mode === 'lock' && target && target.isConnected) {
        const r = target.getBoundingClientRect();
        const pad = pressed ? 2 : 7;
        goal = { x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
      } else {
        const s = mode === 'view' ? (pressed ? 50 : 66) : (pressed ? 28 : 38);
        goal = { x: pointer.x - s / 2, y: pointer.y - s / 2, w: s, h: s };
      }
      const ease = (rate) => 1 - Math.pow(1 - rate, dt / 16.7);
      const k = ease(mode === 'lock' ? .3 : .2);
      let rest = 0;
      ['x', 'y', 'w', 'h'].forEach((p) => {
        const gap = goal[p] - ringAt[p];
        ringAt[p] += gap * k;
        if (Math.abs(gap) < .35) ringAt[p] = goal[p];
        rest = Math.max(rest, Math.abs(gap));
      });
      ring.style.transform = `translate3d(${ringAt.x}px, ${ringAt.y}px, 0)`;
      ring.style.width = `${ringAt.w}px`;
      ring.style.height = `${ringAt.h}px`;

      if (tag.classList.contains('on') && heroState.dist !== null) {
        tag.textContent = heroState.dist > 400 ? 'Out of range' : `${heroState.dist} cm`;
        const w = tag.offsetWidth;
        const x = pointer.x + 26 + w > window.innerWidth ? pointer.x - 26 - w : pointer.x + 24;
        tag.style.transform = `translate3d(${x}px, ${pointer.y + 22}px, 0)`;
      }
      if (follower) {
        const el = follower.el;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        const gx = pointer.x + 30 + w > window.innerWidth - 8 ? pointer.x - 30 - w : pointer.x + 30;
        /* a site preview rises above the pointer, so the list under it stays readable */
        const high = el === preview && pointer.y - h - 28 > 8;
        const gy = high ? pointer.y - h - 28 : (pointer.y + 30 + h > window.innerHeight - 8 ? pointer.y - 30 - h : pointer.y + 30);
        const f = ease(.18);
        cardAt.x += (gx - cardAt.x) * f;
        cardAt.y += (gy - cardAt.y) * f;
        rest = Math.max(rest, Math.abs(gx - cardAt.x), Math.abs(gy - cardAt.y));
        el.style.transform = `translate3d(${Math.round(cardAt.x)}px, ${Math.round(cardAt.y)}px, 0)`;
      }
      if (rest > .35 || mode === 'lock') raf = requestAnimationFrame(guard(frame));
    }
    const run = () => { if (!raf && pointer.on) { prev = 0; raf = requestAnimationFrame(guard(frame)); } };

    /* buttons lean a few pixels toward a near pointer */
    function attract() {
      magnets.forEach((m) => {
        const r = m.getBoundingClientRect();
        if (r.bottom < -80 || r.top > window.innerHeight + 80) return;
        const [ox = 0, oy = 0] = (m.style.translate || '').split(' ').map((v) => parseFloat(v) || 0);
        const dx = pointer.x - (r.left - ox + r.width / 2);
        const dy = pointer.y - (r.top - oy + r.height / 2);
        const near = Math.abs(dx) < r.width / 2 + 36 && Math.abs(dy) < r.height / 2 + 36;
        m.style.translate = near ? `${clamp(dx * .1, -9, 9).toFixed(1)}px ${clamp(dy * .22, -7, 7).toFixed(1)}px` : '';
      });
    }

    document.addEventListener('pointermove', guard((e) => {
      if (e.pointerType !== 'mouse') return;
      if (!allowed()) { off(); return; }
      if (!cx) build();
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      const arriving = !pointer.on;
      pointer.on = true;
      dot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      if (arriving) {
        cx.classList.remove('off');
        ringAt.x = e.clientX - 19;
        ringAt.y = e.clientY - 19;
        ringAt.w = ringAt.h = 38;
        ring.style.transform = `translate3d(${ringAt.x}px, ${ringAt.y}px, 0)`;
      }
      look(e.target);
      attract();
      run();
      /* the system cursor goes only once ours is on screen */
      if (!root.classList.contains('cursor-on')) {
        requestAnimationFrame(guard(() => { if (pointer.on && allowed() && dot.getBoundingClientRect().width) root.classList.add('cursor-on'); }));
      }
    }), { passive: true });

    window.addEventListener('scroll', guard(() => {
      if (!pointer.on) return;
      look(document.elementFromPoint(pointer.x, pointer.y));
      run();
    }), { passive: true });
    document.addEventListener('pointerdown', guard((e) => { if (e.pointerType === 'mouse') { pressed = true; run(); } else off(); }));
    document.addEventListener('pointerup', guard(() => { pressed = false; run(); }));
    document.addEventListener('backlight', guard(() => { if (pointer.on) look(document.elementFromPoint(pointer.x, pointer.y)); }));
    document.addEventListener('mouseout', guard((e) => { if (!e.relatedTarget) off(); }));
    root.addEventListener('pointerleave', guard(off));
    window.addEventListener('blur', guard(off));
    [finePointer, reduced, forced].forEach((m) => watch(m, guard(() => { if (!allowed()) off(); })));
    window.addEventListener('error', fail);
    window.addEventListener('unhandledrejection', fail);
  });

  /* ---------------------------------------------------------------- taps: a square ripple */
  feature(() => {
    let down = null;
    document.addEventListener('pointerdown', (e) => {
      down = e.pointerType === 'mouse' ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
    }, { passive: true });
    document.addEventListener('pointercancel', () => { down = null; });
    document.addEventListener('pointerup', (e) => {
      if (!down || e.pointerId !== down.id) return;
      const tap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && e.timeStamp - down.t < 650;
      down = null;
      if (!tap) return;
      const target = e.target.nodeType === 1 ? e.target : e.target.parentElement;
      document.dispatchEvent(new CustomEvent('kk:tap', { detail: { x: e.clientX, y: e.clientY, target } }));
      if (target.closest('input, textarea')) return;
      const ripple = document.createElement('div');
      ripple.className = 'ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.left = `${e.clientX}px`;
      ripple.style.top = `${e.clientY}px`;
      if (target.closest('.work-head, .contact, .footer, .btn-visit, .btn-primary')) {
        ripple.style.setProperty('--rp', '#ffffff');
        ripple.style.setProperty('--rp-halo', '#11130d');
      }
      document.body.appendChild(ripple);
      const done = () => ripple.remove();
      ripple.addEventListener('animationend', done);
      /* with reduced motion the square only appears, then goes */
      setTimeout(done, moving() ? 900 : 220);
    }, { passive: true });
  });

  /* ---------------------------------------------------------------- reveals as sections arrive */
  feature(() => {
    if (!('IntersectionObserver' in window) || !moving()) return;
    const below = (el) => el.getBoundingClientRect().top > window.innerHeight * .92;
    const once = (el, fn, threshold) => {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((x) => x.isIntersecting && x.intersectionRatio >= threshold * .99)) { io.disconnect(); fn(); }
      }, { threshold });
      io.observe(el);
    };

    /* the wires carry one pulse each into the work */
    const head = $('.work-head');
    if (head) once(head, () => head.classList.add('run'), .35);

    const lab = $('.lab');
    if (lab && below(lab)) once(lab, () => lab.classList.add('run'), .6);

    /* each figure rewrites itself: a row of blocks, then the value, one cell at a time */
    $$('.fact').forEach((fact) => {
      const svg = $('svg[data-lcd-screen]', fact);
      const lcd = svg && screens[svg.dataset.lcdScreen];
      if (!lcd || !below(fact)) return;
      const value = ($('.sr', fact) ? $('.sr', fact).textContent : '').trim().replace(' to ', '-');
      if (value.length !== lcd.cols) return;
      once(fact, () => {
        let i = 0;
        const step = () => {
          lcd.write([value.slice(0, i) + window.LCD.BLOCK.repeat(lcd.cols - i)]);
          if (i++ < lcd.cols) setTimeout(step, 110);
        };
        step();
      }, .9);
    });

    /* photographs arrive the way an image would on a dot display: coarse, then sharp */
    $$('img[data-resolve]').forEach((img) => {
      const box = img.parentElement;
      if (!below(box)) return;
      let canvas = null;
      let started = false;
      const paint = (block) => {
        const w = box.clientWidth;
        const h = box.clientHeight;
        if (!w || !h || !img.naturalWidth) return;
        if (!canvas) {
          canvas = document.createElement('canvas');
          canvas.setAttribute('aria-hidden', 'true');
          box.appendChild(canvas);
        }
        canvas.width = Math.ceil(w / block);
        canvas.height = Math.ceil(h / block);
        const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((v) => (v === 'left' || v === 'top' ? 0 : parseFloat(v) / 100));
        const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const sw = w / scale;
        const sh = h / scale;
        canvas.getContext('2d').drawImage(img, (img.naturalWidth - sw) * px, (img.naturalHeight - sh) * py, sw, sh, 0, 0, canvas.width, canvas.height);
      };
      const clear = () => { if (canvas) { canvas.remove(); canvas = null; } };
      const prime = () => { if (!started) paint(32); };
      if (img.complete) prime(); else img.addEventListener('load', prime, { once: true });
      once(box, () => {
        started = true;
        if (!canvas) return;
        const blocks = [24, 17, 12, 8, 5, 3];
        const next = () => {
          const b = blocks.shift();
          if (!b) { clear(); return; }
          paint(b);
          setTimeout(next, 80);
        };
        setTimeout(next, 90);
      }, .2);
      window.addEventListener('beforeprint', clear);
      window.addEventListener('resize', () => { if (started) clear(); else prime(); });
    });
  });

  /* ---------------------------------------------------------------- the clock in Imaduwa */
  feature(() => {
    const lcd = screens.clock;
    const format = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Colombo', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    });
    const draw = () => {
      const p = {};
      format.formatToParts(new Date()).forEach((part) => { p[part.type] = part.value; });
      lcd.write([`Imaduwa    ${p.hour}:${p.minute}`, `${p.weekday} ${p.day} ${p.month.slice(0, 3)} ${p.year}`]);
    };
    draw();
    setInterval(draw, 5000);
  });

  /* ---------------------------------------------------------------- write a message on the screen */
  feature(() => {
    const lcd = screens.compose;
    const label = $('.message');
    const box = $('#message');
    const mail = $('#send-mail');
    const wa = $('#send-wa');
    const copy = $('.copy');
    const status = $('.copy-status');
    let note = null;

    const draw = () => {
      if (note) { const r = wrap(note, 16); lcd.write([r[0], r[1] || '']); lcd.cursor(); return; }
      const text = box.value;
      if (!text.trim()) {
        if (document.activeElement === box) { lcd.write(['', '']); lcd.cursor(0, 0); }
        else { lcd.write(['Your message', 'shows up here']); lcd.cursor(); }
        return;
      }
      const rows = wrap(text, 16).slice(-2);
      lcd.write(rows);
      if (document.activeElement === box) lcd.cursor(rows.length - 1, Math.min(rows[rows.length - 1].length, 15));
      else lcd.cursor();
    };
    const links = () => {
      const text = box.value.trim();
      mail.href = `mailto:wvkavishka@gmail.com${text ? `?subject=${encodeURIComponent('Hello Kavishka')}&body=${encodeURIComponent(text)}` : ''}`;
      wa.href = `https://wa.me/94722816456${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    };
    box.addEventListener('input', () => { note = null; draw(); links(); });
    box.addEventListener('focus', () => { note = null; draw(); });
    box.addEventListener('blur', draw);

    $$('.contact [data-lcd]').forEach((el) => {
      const on = () => { note = el.dataset.lcd; draw(); };
      const gone = () => { note = null; draw(); };
      el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); });
      el.addEventListener('pointerleave', gone);
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) on(); });
      el.addEventListener('blur', gone);
    });

    copy.addEventListener('click', () => {
      const value = copy.dataset.copy;
      const face = copy.firstChild;
      const done = () => {
        face.textContent = 'Copied';
        status.textContent = 'Email address copied';
        note = 'Email copied to clipboard';
        draw();
        setTimeout(() => { face.textContent = 'Copy'; status.textContent = ''; note = null; draw(); }, 2200);
      };
      const fallback = () => {
        const area = document.createElement('textarea');
        area.value = value;
        area.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (ok) done();
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(value).then(done, fallback);
      else fallback();
    });

    draw();
    links();
    label.hidden = false;
    copy.hidden = false;
  });

  /* ---------------------------------------------------------------- footer: how far you came */
  feature(() => {
    const line = $('.travelled');
    if (!line) return;
    const figure = $('b', line);
    let queued = false;
    /* the length of the whole scroll from the first screen to here, in CSS centimetres */
    const measure = () => {
      queued = false;
      const cm = (Math.max(0, root.scrollHeight - window.innerHeight) / 96) * 2.54;
      figure.textContent = cm >= 100 ? `${(cm / 100).toFixed(1)} m` : `${Math.round(cm)} cm`;
    };
    const soon = () => { if (!queued) { queued = true; requestAnimationFrame(measure); } };
    window.addEventListener('resize', soon);
    window.addEventListener('load', soon);
    if (window.ResizeObserver) new ResizeObserver(soon).observe(document.body);
    line.hidden = false;
    measure();
  });

  /* run each part on its own, so one failure never takes the others down */
  features.forEach((fn) => {
    try { fn(); } catch (err) { root.classList.remove('cursor-on', 'boot'); console.warn('LCD Lab:', err); }
  });
})();
