/* 理想之城 · 公共脚本：图标精灵 / 导航 / 滚动显现 / 灯箱 / 预约表单 */
(function () {
  'use strict';

  /* ---------- 内联 SVG 图标精灵 ---------- */
  var SPRITE = [
    '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true">',
    '<symbol id="i-compass" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1 5.1-2.1z"/></symbol>',
    '<symbol id="i-amphora" viewBox="0 0 24 24"><path d="M9 3h6"/><path d="M10 3c0 2-1 3-2.4 4.4C6.3 8.7 5.5 10.6 5.5 13c0 4.2 2.6 7.5 6.5 7.5s6.5-3.3 6.5-7.5c0-2.4-.8-4.3-2.1-5.6C15 6 14 5 14 3"/><path d="M8 12.5h8"/><path d="M9 20.5h6"/></symbol>',
    '<symbol id="i-scroll" viewBox="0 0 24 24"><path d="M7 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7"/><path d="M7 4a2 2 0 0 0-2 2v1h3"/><path d="M7 20a2 2 0 0 1-2-2v-1h3"/><path d="M10.5 9h6.5M10.5 13h6.5"/></symbol>',
    '<symbol id="i-temple" viewBox="0 0 24 24"><path d="M3 9l9-5 9 5"/><path d="M4.5 9h15"/><path d="M6.5 9v8M10 9v8M14 9v8M17.5 9v8"/><path d="M4 17h16"/><path d="M3 20h18"/></symbol>',
    '<symbol id="i-book" viewBox="0 0 24 24"><path d="M12 6.5C10 5 7.5 4.3 4 4.3v13.9c3.5 0 6 .7 8 2.2 2-1.5 4.5-2.2 8-2.2V4.3c-3.5 0-6 .7-8 2.2z"/><path d="M12 6.5v13.9"/></symbol>',
    '<symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2.1 2.1M16.9 16.9L19 19M19 5l-2.1 2.1M7.1 16.9L5 19"/></symbol>',
    '<symbol id="i-chat" viewBox="0 0 24 24"><path d="M4 5.5h16v10.5H9.5L4 20V5.5z"/><path d="M8 9.5h8M8 12.5h5"/></symbol>',
    '<symbol id="i-journal" viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12.5 8h3.5M12.5 12h3.5"/></symbol>',
    '<symbol id="i-map" viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/></symbol>',
    '<symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></symbol>',
    '<symbol id="i-sparkles" viewBox="0 0 24 24"><path d="M12 3l1.7 5.1L19 10l-5.3 1.9L12 17l-1.7-5.1L5 10l5.3-1.9L12 3z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z"/></symbol>',
    '<symbol id="i-cube" viewBox="0 0 24 24"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></symbol>',
    '<symbol id="i-chip" viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/></symbol>',
    '<symbol id="i-check" viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5"/></symbol>',
    '<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></symbol>',
    '<symbol id="i-layers" viewBox="0 0 24 24"><path d="M12 3l9 4.8-9 4.8-9-4.8L12 3z"/><path d="M3 12.2l9 4.8 9-4.8"/><path d="M3 16.6l9 4.8 9-4.8"/></symbol>',
    '<symbol id="i-key" viewBox="0 0 24 24"><circle cx="8" cy="15.5" r="4"/><path d="M11 12.5l9-9M16.5 7l3 3M14 9.5l2 2"/></symbol>',
    '<symbol id="i-feather" viewBox="0 0 24 24"><path d="M20 4c-6 0-11 4-13 10l-3 6 6-3c6-2 10-7 10-13z"/><path d="M20 4L8 16"/></symbol>',
    '<symbol id="i-crown" viewBox="0 0 24 24"><path d="M4 18h16l1-10-5 4-4-7-4 7-5-4 1 10z"/><path d="M5 21h14"/></symbol>',
    '<symbol id="i-sea" viewBox="0 0 24 24"><path d="M3 8.5c2 0 2-1.4 4-1.4s2 1.4 4 1.4 2-1.4 4-1.4 2 1.4 4 1.4 2-1.4 3-1.4"/><path d="M3 13.5c2 0 2-1.4 4-1.4s2 1.4 4 1.4 2-1.4 4-1.4 2 1.4 4 1.4 2-1.4 3-1.4"/><path d="M3 18.5c2 0 2-1.4 4-1.4s2 1.4 4 1.4 2-1.4 4-1.4 2 1.4 4 1.4 2-1.4 3-1.4"/></symbol>',
    '</svg>'
  ].join('');

  function injectSprite() {
    if (document.getElementById('svg-sprite')) return;
    var box = document.createElement('div');
    box.id = 'svg-sprite';
    box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    box.innerHTML = SPRITE;
    document.body.insertBefore(box, document.body.firstChild);
  }
  injectSprite();

  /* ---------- 导航：高亮当前页 ---------- */
  var cur = (location.pathname.split('/').pop() || 'index.html');
  var navLinks = document.querySelectorAll('.nav-links a');
  Array.prototype.forEach.call(navLinks, function (a) {
    var href = a.getAttribute('href').split('/').pop().split('#')[0];
    if (href === cur) {
      a.classList.add('active');
      a.setAttribute('aria-current', 'page');
    }
  });

  /* ---------- 移动端导航 ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      var open = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.textContent = open ? '✕' : '☰';
    });
    links.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = '☰';
      }
    });
  }

  /* ---------- 滚动显现 ---------- */
  var auto = document.querySelectorAll('.sec-head, .card, .stat, .topic, .relic, .shot, .person, .acc, .cta-band, .mini-card, .keyitem');
  Array.prototype.forEach.call(auto, function (el) {
    if (el.classList.contains('reveal') || (el.closest && el.closest('.hero'))) return;
    el.classList.add('reveal');
  });
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -3% 0px' });
    revealEls.forEach(function (el) {
      var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
      if (idx > 0) el.style.transitionDelay = Math.min(idx, 7) * 0.045 + 's';
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- 页内锚点子导航滚动高亮 ---------- */
  var subnav = document.querySelector('.subnav');
  if (subnav) {
    var subLinks = Array.prototype.slice.call(subnav.querySelectorAll('a[href^="#"]'));
    var targets = subLinks.map(function (a) {
      return document.getElementById(a.getAttribute('href').slice(1));
    }).filter(Boolean);
    var spy = function () {
      var y = window.scrollY + 150;
      var curId = targets.length ? targets[0].id : null;
      targets.forEach(function (t) { if (t.offsetTop <= y) curId = t.id; });
      subLinks.forEach(function (a) {
        a.classList.toggle('on', a.getAttribute('href') === '#' + curId);
      });
    };
    window.addEventListener('scroll', spy, { passive: true });
    spy();
  }

  /* ---------- 图片灯箱 ---------- */
  var lb = null;
  function ensureLightbox() {
    if (lb) return lb;
    lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.innerHTML = '<button class="lb-close" type="button" aria-label="关闭">✕</button><img alt=""><div class="lb-cap"></div>';
    document.body.appendChild(lb);
    lb.addEventListener('click', function (e) {
      if (e.target === lb || e.target.classList.contains('lb-close')) closeLb();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLb();
    });
    return lb;
  }
  function closeLb() {
    if (lb) lb.classList.remove('open');
    document.body.style.overflow = '';
  }
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest ? e.target.closest('[data-zoom]') : null;
    if (!trigger) return;
    var img = trigger.tagName === 'IMG' ? trigger : trigger.querySelector('img');
    if (!img) return;
    e.preventDefault();
    var box = ensureLightbox();
    var src = trigger.getAttribute('data-full') || img.getAttribute('src');
    box.querySelector('img').src = src;
    var cap = trigger.getAttribute('data-cap');
    if (!cap) {
      var capEl = trigger.querySelector('figcaption');
      cap = capEl ? capEl.textContent : (img.getAttribute('alt') || '');
    }
    box.querySelector('.lb-cap').textContent = cap;
    box.classList.add('open');
    document.body.style.overflow = 'hidden';
  });

  /* ---------- 预约表单（本地演示，仅存浏览器） ---------- */
  var form = document.getElementById('reserveForm');
  if (form) {
    var msg = document.getElementById('formMsg');
    var input = form.querySelector('input[type=email]');
    var KEY = 'politeia_reserve_email';
    try {
      var saved = localStorage.getItem(KEY);
      if (saved) {
        input.value = saved;
        if (msg) {
          msg.textContent = '已记录预约：' + saved + '（仅保存在本机浏览器）';
          msg.className = 'form-msg ok';
        }
      }
    } catch (err) { /* 隐私模式下忽略 */ }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = (input.value || '').trim();
      var ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      if (!ok) {
        if (msg) { msg.textContent = '请输入有效的邮箱地址。'; msg.className = 'form-msg err'; }
        input.focus();
        return;
      }
      try { localStorage.setItem(KEY, v); } catch (err) { /* 忽略 */ }
      if (msg) {
        msg.textContent = '预约成功：上线通知将发送至 ' + v + '（本地演示，邮箱仅保存在你的浏览器中，不会上传）。';
        msg.className = 'form-msg ok';
      }
    });
  }
})();
