/* =========================================================
   STEVE N — "Plugin" look, both pages (goes with css/plugin.css)
   1. LCD pixel lettering: any element with data-pix is redrawn as bitmap letters,
      the same way the Chordsy / Bassmate screens draw their names
      (condensed type on a coarse grid, then every cell is either on or off).
      The real text stays in the page for screen readers and search engines.
   2. Pixel disco ball (Bassmate's), dithered black and white, in the "Coming soon" card (fan page).
   ========================================================= */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. LCD pixel lettering ---------- */
  // Grid: about 32 cells per letter height (fewer cells made letters and numbers hard to read), and every cell
  // is a whole number of screen pixels (small text: 1px cells, like the plugins; big titles: bigger cells).
  // Redrawn when the text size changes.
  function font(cells) { return '600 condensed ' + cells + 'px Archivo'; }
  function setup(x) {
    x.font = font.cur;
    if ('letterSpacing' in x) x.letterSpacing = '1px';
    if ('textRendering' in x) x.textRendering = 'optimizeSpeed';   // no ligatures: "ff" stays two letters
  }

  function pix(el) {
    var fs = parseFloat(getComputedStyle(el).fontSize) || 16;
    var cell = Math.max(1, Math.round(fs / 32)), CELLS = Math.max(11, Math.round(fs / cell));
    var old = el.querySelector(':scope > .lcd');
    if (old && old.dataset.fs === String(fs)) return;            // already drawn at this size
    var text = (old ? el.querySelector(':scope > .vh').textContent : el.textContent).replace(/\s+/g, ' ').trim();
    if (!text) return;
    font.cur = font(CELLS);
    var a = document.createElement('canvas'), x = a.getContext('2d');
    setup(x);
    var w = Math.ceil(x.measureText(text).width) + 4, h = Math.ceil(CELLS * 1.22);
    a.width = w; a.height = h;
    x = a.getContext('2d', { willReadFrequently: true });
    setup(x);
    x.fillStyle = '#fff';
    x.textBaseline = 'alphabetic';
    var y = Math.round(CELLS * .96);
    x.fillText(text, 1, y);
    var d = x.getImageData(0, 0, w, h);
    for (var i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 128 ? 255 : 0;
    x.putImageData(d, 0, 0);
    var K = 10, b = document.createElement('canvas');            // scale up with hard edges
    b.width = w * K; b.height = h * K;
    var z = b.getContext('2d');
    z.imageSmoothingEnabled = false;
    z.drawImage(a, 0, 0, w * K, h * K);

    var lcd = document.createElement('span');
    lcd.className = 'lcd';
    lcd.setAttribute('aria-hidden', 'true');
    lcd.dataset.fs = String(fs);
    lcd.style.cssText = '--lcd:url(' + b.toDataURL() + ');width:' + w * cell + 'px;height:' + h * cell + 'px';
    var keep = document.createElement('span');                   // the real text, read aloud but not shown
    keep.className = 'vh';
    keep.textContent = text;
    el.replaceChildren(keep, lcd);
  }

  var lcds = [].slice.call(document.querySelectorAll('[data-pix]'));
  function drawAll() { lcds.forEach(pix); }
  // the language switcher replaces the text: draw it again
  if ('MutationObserver' in window) {
    var mo = new MutationObserver(function (ms) {
      ms.forEach(function (m) { if (lcds.indexOf(m.target) >= 0) pix(m.target); });
    });
    lcds.forEach(function (el) { mo.observe(el, { childList: true }); });
  }
  if (document.fonts && document.fonts.load) {
    document.fonts.load(font(15), 'Low Effort').then(drawAll, drawAll);
  } else drawAll();
  var rt = 0;
  addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(drawAll, 150); });

  /* ---------- 2. Pixel disco ball (from Bassmate) ---------- */
  var card = document.querySelector('.disc--next .disc__art');
  if (!card) return;
  var cv = document.createElement('canvas');
  var W = 78, H = 64;
  cv.width = W; cv.height = H;
  cv.className = 'ball';
  cv.setAttribute('aria-hidden', 'true');
  card.insertBefore(cv, card.firstChild);
  var bx = cv.getContext('2d'), im = bx.createImageData(W, H);
  var B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];     // 4×4 ordered dither
  var energy = 0, ph = 0, on = false, raf = 0;

  function ball() {
    energy *= .94;
    ph += .012 + energy * .05;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var X = (x - 39) / 27, Y = (y - 31) / 27, r = X * X + Y * Y, v;
      if (r < 1) {          // mirror tiles: rows of latitude, each split into tiles that turn with ph
        var zz = Math.sqrt(1 - r), la = Math.asin(Y) * 4.2 + 20, bb = Math.floor(la);
        var n = Math.max(1.2, Math.cos((bb + .5 - 20) / 4.2) * 4.6), lo = Math.atan2(X, zz) * n + ph * 1.6 + 40, aa = Math.floor(lo);
        var hh = Math.abs(Math.sin(aa * 12.9898 + bb * 78.233) * 43758.5) % 1;
        var edge = (lo - aa) * 27 / n / 1.1 < 1.2 || (la - bb) * 27 / 4.2 < 1.1;
        var lt = Math.max(0, -X * .5 - Y * .6 + zz * .65);
        v = edge ? 0 : lt * (.35 + .75 * hh) + (hh > .8 - energy * .4 ? .5 : 0);
      } else {              // light rays around it
        var ray = Math.pow(Math.max(0, Math.sin(Math.atan2(Y, X) * 7 + ph * 1.5)), 6);
        v = ray * (.12 + energy * .75) / (Math.sqrt(r) * .7);
      }
      var lit = v > (B[(y % 4) * 4 + x % 4] + .5) / 16, i = (y * W + x) * 4;
      im.data[i] = lit ? 243 : 0; im.data[i + 1] = lit ? 239 : 0; im.data[i + 2] = lit ? 230 : 0; im.data[i + 3] = 255;
    }
    bx.putImageData(im, 0, 0);
  }
  function loop() {
    ball();
    raf = on && !document.hidden ? requestAnimationFrame(loop) : 0;
  }
  ball();
  if (reduce) return;                                     // one still frame
  // hovering the card gives the ball a kick of light, like a note hitting it in Bassmate
  card.parentElement.addEventListener('mouseenter', function () { energy = 1; });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      on = es[0].isIntersecting;
      if (on && !raf) raf = requestAnimationFrame(loop);
    }).observe(cv);
  } else { on = true; loop(); }
  document.addEventListener('visibilitychange', function () { if (on && !raf && !document.hidden) raf = requestAnimationFrame(loop); });
})();
