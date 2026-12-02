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
