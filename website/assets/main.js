/* ==========================================================================
   김진우 포트폴리오 — 공통 스크립트
   0) 이메일 조립 (소스에 평문 주소를 남기지 않음)
   1) scroll spy (홈 앵커)
   2) 이미지 라이트박스
   3) 이미지 미배치 시 자리 표시 (파일을 넣으면 자동으로 사라짐)
   4) 탭 갤러리 (JS 미동작 시 세로 나열)
   5) 데모 영상 파사드 (클릭 전까지 유튜브 미요청)
   ========================================================================== */

(function () {
  'use strict';

  /* --- 0. 이메일 조립 ------------------------------------------------------ */
  // 소스에 평문 주소를 남기지 않는다(SITE-SPEC §4.1). 사용자/사용자 이름과 도메인을
  // 따로 두고 여기서 합친다. JS가 없으면 <noscript>의 "[at]" 표기가 그대로 보인다.

  Array.prototype.forEach.call(document.querySelectorAll('[data-mail]'), function (el) {
    var addr = el.getAttribute('data-u') + String.fromCharCode(64) + el.getAttribute('data-d');
    var a = document.createElement('a');
    a.href = 'mailto:' + addr;
    a.textContent = addr;
    el.textContent = '';
    el.appendChild(a);
  });


  /* --- 1. scroll spy ------------------------------------------------------ */
  // 홈 상단 탭과 프로젝트 우측 목차가 함께 쓴다([data-spy]).
  //
  // IntersectionObserver 로 "보이는 것 중 가장 위"를 고르면 한 칸 밀린다.
  // 다음 섹션이 화면 아래로 들어와도 이전 섹션이 여전히 더 위에 걸쳐 있어
  // 계속 이전 것이 뽑히기 때문이다.
  // 그래서 화면 높이 32% 지점에 기준선을 두고, 그 선을 지나간 마지막 섹션을
  // 현재 위치로 본다. 판정이 한 곳에서만 이뤄져 밀릴 여지가 없다.

  var spyLinks = Array.prototype.slice.call(
    document.querySelectorAll('[data-spy] a[href^="#"]')
  );

  if (spyLinks.length) {
    var pairs = spyLinks
      .map(function (a) {
        var el = document.querySelector(a.getAttribute('href'));
        return el ? { link: a, el: el } : null;
      })
      .filter(Boolean);

    if (pairs.length) {
      var TRIGGER = 0.32;
      var lastId = null;

      var setActive = function (id) {
        if (id === lastId) return;
        lastId = id;
        spyLinks.forEach(function (a) {
          a.classList.toggle('is-active', a.getAttribute('href') === '#' + id);
        });
      };

      var updateSpy = function () {
        var line = window.innerHeight * TRIGGER;
        var current = pairs[0];

        for (var i = 0; i < pairs.length; i++) {
          if (pairs[i].el.getBoundingClientRect().top <= line) current = pairs[i];
          else break;
        }

        // 페이지 바닥에 닿으면 마지막 섹션. 짧은 마지막 섹션이 기준선까지
        // 못 올라와 영영 활성화되지 않는 경우를 막는다.
        var atBottom =
          window.innerHeight + window.pageYOffset >=
          document.documentElement.scrollHeight - 2;
        if (atBottom) current = pairs[pairs.length - 1];

        setActive(current.el.id);
      };

      var ticking = false;
      var onScroll = function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          ticking = false;
          updateSpy();
        });
      };

      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      window.addEventListener('load', updateSpy);
      updateSpy();

      /* 1-1. 앵커 착지 보정
         첫 방문에서 목차를 누르면 한두 섹션 위에 멈추는 일이 있었다.
         브라우저는 "누른 순간의" 문서 높이로 목표 위치를 계산하는데,
         아직 안 불러온 이미지가 자리를 덜 차지하고 있으면 목표가 위쪽으로
         잡히고, 그 뒤 이미지가 들어오면서 섹션이 아래로 밀린다.

         근본 대책은 모든 <img>에 width/height를 박아 로드 전에도 자리를
         잡게 하는 것이고(그렇게 해 두었다), 여기서는 그래도 남는 오차를
         턴다. 누른 뒤 잠깐 목표 위치를 다시 재서 어긋나 있으면 맞춘다. */
      var guardTimer = null;

      var anchorGuard = function (id) {
        var target = document.getElementById(id);
        if (!target) return;

        var offset =
          (parseFloat(
            getComputedStyle(document.documentElement).getPropertyValue('--nav-h')
          ) || 0) + 16;

        var last = -1;
        var still = 0;
        var good = 0;
        var tries = 0;
        var cancelled = false;

        // 사용자가 직접 스크롤을 잡으면 보정을 그만둔다. 안 그러면 서로 잡아당긴다.
        var cancel = function () { cancelled = true; };
        var events = ['wheel', 'touchstart', 'keydown', 'mousedown'];
        events.forEach(function (t) {
          window.addEventListener(t, cancel, { passive: true, once: true });
        });
        var cleanup = function () {
          clearInterval(guardTimer);
          guardTimer = null;
          events.forEach(function (t) { window.removeEventListener(t, cancel); });
        };

        clearInterval(guardTimer);
        guardTimer = setInterval(function () {
          if (cancelled || ++tries > 20) return cleanup();

          var y = window.pageYOffset;
          // scroll-behavior:smooth 로 아직 움직이는 중이면 기다린다.
          if (y !== last) { last = y; still = 0; return; }
          if (++still < 2) return;

          var gap = target.getBoundingClientRect().top - offset;
          if (Math.abs(gap) > 4) {
            window.scrollTo({ top: y + gap, behavior: 'auto' });
            last = -1; still = 0; good = 0;   // 다시 멈출 때까지 한 번 더 본다
            return;
          }
          updateSpy();
          // 한 번 맞았다고 바로 끝내지 않는다. 늦게 들어온 이미지나
          // 웹폰트 교체로 목표가 또 밀릴 수 있어 몇 번 더 확인한다.
          if (++good < 3) return;
          cleanup();
        }, 70);
      };

      document.addEventListener('click', function (e) {
        var a = e.target.closest('[data-spy] a[href^="#"]');
        if (!a) return;
        anchorGuard(a.getAttribute('href').slice(1));
      });

      // 주소창에 #section 을 달고 들어온 경우도 같은 보정을 건다.
      if (location.hash.length > 1) {
        window.addEventListener('load', function () {
          anchorGuard(location.hash.slice(1));
        });
      }
    }
  }

  /* --- 2. 라이트박스 ------------------------------------------------------- */

  var box = document.querySelector('.lightbox');

  if (box) {
    var boxImg = box.querySelector('img');
    var lastFocus = null;

    var open = function (src, alt) {
      lastFocus = document.activeElement;
      boxImg.src = src;
      boxImg.alt = alt || '';
      box.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      box.querySelector('.lightbox-close').focus();
    };

    var close = function () {
      box.classList.remove('is-open');
      boxImg.removeAttribute('src');
      document.body.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    };

    document.addEventListener('click', function (e) {
      var img = e.target.closest('figure:not(.is-missing) img');
      if (img) { open(img.currentSrc || img.src, img.alt); return; }
      if (e.target.closest('.lightbox')) close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && box.classList.contains('is-open')) close();
    });
  }

  /* --- 3. 이미지 자리 표시 ------------------------------------------------- */
  // 아직 파일이 없는 이미지는 경로와 설명이 적힌 점선 박스로 대체한다.
  // assets/img/에 파일을 넣으면 이 코드는 아무 일도 하지 않는다.

  var mark = function (img) {
    var fig = img.closest('figure, .profile-photo');
    if (!fig || fig.classList.contains('is-missing')) return;
    fig.classList.add('is-missing');

    // 프로필 사진은 캡션 없이 경로만
    if (fig.classList.contains('profile-photo')) {
      var l = document.createElement('span');
      l.className = 'ph-label';
      l.textContent = 'PHOTO';
      var p = document.createElement('span');
      p.className = 'ph-path';
      p.textContent = img.getAttribute('src') || '';
      fig.appendChild(l);
      fig.appendChild(p);
      return;
    }

    var ph = document.createElement('div');
    ph.className = 'ph';

    var label = document.createElement('span');
    label.className = 'ph-label';
    label.textContent = 'IMAGE PENDING';

    var path = document.createElement('span');
    path.className = 'ph-path';
    path.textContent = img.getAttribute('src') || '';

    var alt = document.createElement('span');
    alt.className = 'ph-alt';
    alt.textContent = img.getAttribute('alt') || '';

    ph.appendChild(label);
    ph.appendChild(path);
    if (alt.textContent) ph.appendChild(alt);
    img.insertAdjacentElement('afterend', ph);
  };

  Array.prototype.forEach.call(document.images, function (img) {
    if (!img.closest('figure, .profile-photo')) return;
    if (img.complete) { if (!img.naturalWidth) mark(img); }
    else img.addEventListener('error', function () { mark(img); });
  });

  /* --- 4. 탭 갤러리 ------------------------------------------------------- */
  // 마크업은 전부 펼쳐진 상태로 오고, 여기서 탭 UI로 승격한다.
  // 이 코드가 안 돌면 화면이 세로로 나열될 뿐 정보는 그대로 남는다.

  Array.prototype.forEach.call(document.querySelectorAll('[data-tabs]'), function (box) {
    var tabs = [].slice.call(box.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    if (!tabs.length) return;

    var select = function (i, focus) {
      tabs.forEach(function (t, n) {
        var on = n === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (panels[n]) panels[n].hidden = !on;
      });
      if (focus) tabs[i].focus();
    };

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, next = null;
        if (k === 'ArrowRight') next = (i + 1) % tabs.length;
        else if (k === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
        else if (k === 'Home') next = 0;
        else if (k === 'End') next = tabs.length - 1;
        if (next !== null) { e.preventDefault(); select(next, true); }
      });
    });

    box.classList.add('is-ready');
    select(0);
  });

  /* --- 5. 데모 영상 파사드 ------------------------------------------------- */
  // 재생을 누르기 전까지는 유튜브에 아무 요청도 보내지 않는다(쿠키 없음).
  // 눌렀을 때만 youtube-nocookie 아이프레임으로 교체한다.

  Array.prototype.forEach.call(document.querySelectorAll('[data-video]'), function (box) {
    var btn = box.querySelector('.video-play');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var id = box.getAttribute('data-video');
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = box.getAttribute('data-title') || '데모 영상';
      f.allow = 'accelerometer; autoplay; encrypted-media; picture-in-picture';
      f.setAttribute('allowfullscreen', '');
      box.innerHTML = '';
      box.appendChild(f);
    });
  });

  /* --- 6. 우측 목차 노출 제어 --------------------------------------------- */
  // 히어로(네이비)를 지나야 나타난다. 어두운 배경 위에 겹치면 글씨가 묻힌다.

  var toc = document.querySelector('.toc');
  var heroEl = document.querySelector('.hero');
  if (toc && heroEl && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      toc.classList.toggle('is-visible', !es[0].isIntersecting);
    }, { threshold: 0 }).observe(heroEl);
  } else if (toc) {
    toc.classList.add('is-visible');
  }


  /* --- 6. 상단바 배경 전환 (전 페이지 공용) ------------------------------- */
  // nav-solid: 맨 위에서는 투명, 조금만 내려가면 배경이 생긴다.
  var navEl = document.getElementById('nav');
  if (navEl) {
    var onNavScroll = function () {
      navEl.classList.toggle('solid', (window.scrollY || 0) > 40);
    };
    onNavScroll();
    window.addEventListener('scroll', onNavScroll, { passive: true });
  }


  /* --- 7. 진입 모션 (전 페이지 공용) ------------------------------------- */
  // reveal-shared: 상세 페이지에는 .rv 가 마크업에 없으므로 여기서 붙인다.
  // 히어로는 요소별로 시차를 주고, 본문은 섹션 단위로 한 번에 올린다.
  // (섹션 안 요소를 하나씩 올리면 읽는 흐름이 끊긴다)
  var isDetail = /\bp[123]\b/.test(document.body.className);
  if (isDetail) {
    var heroBits = document.querySelectorAll(
      '.hero-cat, .hero h1, .hero-lead, .hero-meta, .hero-links'
    );
    Array.prototype.forEach.call(heroBits, function (el, i) {
      el.classList.add('rv');
      if (i > 0 && i < 4) el.classList.add('s' + i);
    });
    // 메타 표는 칸 단위로 한 칸씩 — 덩어리로 뜨는 것보다 눈이 따라간다
    Array.prototype.forEach.call(
      document.querySelectorAll('.hero-meta > div'),
      function (el, i) { el.classList.add('rv', 's' + Math.min(3, i + 1)); }
    );
    Array.prototype.forEach.call(document.querySelectorAll('.section'), function (el) {
      el.classList.add('rv');
    });
  }

  var revealTargets = document.querySelectorAll('.rv');
  if (!('IntersectionObserver' in window)) {
    Array.prototype.forEach.call(revealTargets, function (el) { el.classList.add('in'); });
  } else {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    Array.prototype.forEach.call(revealTargets, function (el) { revealIO.observe(el); });
  }

  // 히어로는 화면 안에 이미 있으므로 즉시 올린다 (관찰 대기 없이)
  if (isDetail) {
    requestAnimationFrame(function () {
      Array.prototype.forEach.call(
        document.querySelectorAll('.hero .rv'),
        function (el) { el.classList.add('in'); }
      );
    });
  }


  /* --- 8. 읽기 진행 막대 (전 페이지) ------------------------------------- */
  // progress-bar: 스크롤 비율만큼 가로로 찬다. 긴 상세 문서에서 특히 쓸모가 있다.
  (function () {
    var bar = document.createElement('div');
    bar.className = 'progress';
    document.body.appendChild(bar);
    var ticking = false;
    function draw() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var r = h > 0 ? (window.scrollY || 0) / h : 0;
      bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, r)) + ')';
      ticking = false;
    }
    function onScroll() {
      if (!ticking) { ticking = true; requestAnimationFrame(draw); }
    }
    draw();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  })();

  /* --- 9. 도식·스크린샷 진입 --------------------------------------------- */
  // 섹션 전체가 한 번에 뜨면 큰 이미지가 밋밋하게 들어온다. 그림만 따로 한 박자 늦게.
  var figs = document.querySelectorAll('.section figure, .section .fig-row > figure');
  if (figs.length && 'IntersectionObserver' in window) {
    Array.prototype.forEach.call(figs, function (el) { el.classList.add('fx'); });
    var figIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); figIO.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    Array.prototype.forEach.call(figs, function (el) { figIO.observe(el); });
  }

  /* --- 10. 연도 자동 갱신 ------------------------------------------------- */
  // data-year 가 붙은 곳(히어로 키커·푸터 ©)은 매년 손대지 않아도 되게.
  var years = document.querySelectorAll('[data-year]');
  if (years.length) {
    var y = String(new Date().getFullYear());
    Array.prototype.forEach.call(years, function (el) { el.textContent = y; });
  }

  /* --- 11. 테마 토글 ------------------------------------------------------
     첫 방문은 라이트. 고른 값은 localStorage 에 남아 다음 방문·다른 페이지에도 이어진다.
     최초 적용은 각 페이지 head 의 인라인 스크립트가 한다 — 여기서 하면 한 번 번쩍인다. */
  (function () {
    var btn = document.getElementById('themeBtn');
    if (!btn) return;
    var root = document.documentElement;
    function sync() {
      var dark = root.getAttribute('data-theme') === 'dark';
      btn.setAttribute('aria-label', dark ? '밝은 테마로 전환' : '어두운 테마로 전환');
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }
    sync();
    btn.addEventListener('click', function () {
      var dark = root.getAttribute('data-theme') === 'dark';
      if (dark) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', 'dark');
      try { localStorage.setItem('theme', dark ? 'light' : 'dark'); } catch (e) {}
      sync();
    });
  })();

})();
