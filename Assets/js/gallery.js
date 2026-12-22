/* 理想之城 · 画面展示页：舆图底图切换 */
(function () {
  'use strict';
  var btns = document.querySelectorAll('.map-switch button');
  var img = document.getElementById('mapImg');
  if (!btns.length || !img) return;
  Array.prototype.forEach.call(btns, function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(btns, function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      var src = b.getAttribute('data-src');
      if (src) {
        img.src = src;
        img.alt = b.getAttribute('data-alt') || img.alt;
      }
    });
  });
})();
