(function () {
  // Mobile navigation toggle
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
  }

  // Lightbox for press clippings and blog images
  var box = document.getElementById('lightbox');
  if (!box || typeof box.showModal !== 'function') return;
  var img = box.querySelector('img');
  var cap = box.querySelector('.lightbox-caption');

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.tagName === 'IMG' && (t.classList.contains('zoom') || t.closest('.prose'))) {
      e.preventDefault();
      img.src = t.currentSrc || t.src;
      img.alt = t.alt || '';
      cap.textContent = t.alt || '';
      box.showModal();
    }
  });
  box.addEventListener('click', function (e) {
    if (e.target === box || e.target.classList.contains('lightbox-close')) box.close();
  });
})();

// Claps: one per reader (remembered in this browser)
(function () {
  var btn = document.querySelector('applause-button.clap');
  if (!btn) return;
  var key = 'clapped:' + btn.getAttribute('url');
  var note = document.querySelector('.clap-note');
  function markDone() {
    btn.classList.add('clapped');
    if (note) note.textContent = 'Thanks for the clap!';
  }
  try { if (localStorage.getItem(key)) markDone(); } catch (e) {}
  btn.addEventListener('clapped', function () {
    try { localStorage.setItem(key, '1'); } catch (e) {}
    markDone();
  });
})();

// Blog index: clap counts per post and in total
(function () {
  var items = document.querySelectorAll('[data-clap-url]');
  var total = document.getElementById('clap-total');
  if (!items.length || !total) return;
  var api = 'https://applause.chabouis.fr/get-claps?url=';
  Promise.all(Array.prototype.map.call(items, function (el) {
    return fetch(api + el.getAttribute('data-clap-url'))
      .then(function (r) { return r.text(); })
      .then(function (t) { var n = Number(t) || 0; el.querySelector('.clap-n').textContent = n; return n; })
      .catch(function () { return 0; });
  })).then(function (ns) {
    total.textContent = ns.reduce(function (a, b) { return a + b; }, 0).toLocaleString('en-IN');
  });
})();
