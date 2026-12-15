(function () {
  'use strict';

  var campaignKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var current = new URLSearchParams(window.location.search);
  var campaign = {};

  campaignKeys.forEach(function (key) {
    var value = current.get(key);
    if (value) campaign[key] = value.slice(0, 100);
  });

  if (Object.keys(campaign).length) {
    try { sessionStorage.setItem('luckyx_campaign', JSON.stringify(campaign)); } catch (error) { /* storage disabled */ }
  } else {
    try {
      campaign = JSON.parse(sessionStorage.getItem('luckyx_campaign') || '{}');
    } catch (error) {
      campaign = {};
    }
  }

  var guide = '';
  try {
    if (window.location.pathname.indexOf('/blog/') === 0) {
      sessionStorage.setItem('luckyx_guide', window.location.pathname);
    }
    guide = sessionStorage.getItem('luckyx_guide') || '';
    if (current.has('utm_source') && window.location.pathname.indexOf('/blog/') !== 0) {
      sessionStorage.removeItem('luckyx_guide');
      guide = '';
    }
  } catch (error) { /* storage disabled */ }

  function pageType() {
    var path = window.location.pathname;
    if (path.indexOf('/courses/') === 0) return 'course';
    if (path.indexOf('/blog/') === 0) return 'blog';
    if (path === '/' || path === '/index.html') return 'home';
    if (path === '/certifications.html') return 'hub';
    if (path === '/quiz.html') return 'quiz';
    if (path === '/compare.html') return 'compare';
    if (path === '/roadmap.html') return 'roadmap';
    if (path === '/about.html') return 'about';
    return 'other';
  }

  /* An explicit data-track-placement wins. Otherwise the placement comes from where the link sits,
     so every Udemy click says which button sold. */
  function placementFor(link) {
    if (link.dataset.trackPlacement) return link.dataset.trackPlacement;
    if (link.dataset.buyStage) return 'course-' + link.dataset.buyStage;
    if (link.closest('.latest-list')) return 'latest';
    if (link.closest('.lx-library')) return 'hub';
    if (link.closest('.lx-daily')) return 'daily';
    if (link.closest('.course-card')) return 'card';
    if (link.closest('.cta-section')) return 'final-cta';
    if (link.closest('.site-footer, .cp-footer')) return 'footer';
    if (link.closest('.hero')) return 'hero';
    if (link.closest('.bp-cta-box, .bp-cta-row')) return 'blog-cta';
    if (link.closest('.bp-article')) return 'blog-inline';
    if (link.closest('.cp-wrap')) return 'course-page';
    return 'other';
  }

  function sendUdemyClick(link) {
    if (typeof window.gtag !== 'function') return;

    var destination;
    try {
      destination = new URL(link.href, window.location.href);
    } catch (error) {
      return;
    }

    if (destination.hostname !== 'udemy.com' && !destination.hostname.endsWith('.udemy.com')) return;

    var parameters = {
      page_path: window.location.pathname,
      last_guide: guide,
      page_type: pageType(),
      destination_path: destination.pathname,
      placement: placementFor(link).slice(0, 60),
      has_referral_code: destination.searchParams.has('referralCode') ? 'yes' : 'no'
    };

    /* Course pages describe the quiz state here: cert, answered, score, unlocked. */
    if (typeof window.luckyxClickContext === 'function') {
      try {
        var extra = window.luckyxClickContext() || {};
        Object.keys(extra).forEach(function (key) { parameters[key] = extra[key]; });
      } catch (error) { /* tracking must never break a click */ }
    }

    campaignKeys.forEach(function (key) {
      if (campaign[key]) parameters['session_' + key] = campaign[key];
    });

    window.gtag('event', 'udemy_click', parameters);
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href]');
    var share = event.target.closest && event.target.closest('[data-share-test]');
    if (share) {
      var url = new URL(window.location.pathname, window.location.origin);
      url.search = 'utm_source=student&utm_medium=share&utm_campaign=free_preview';
      url.hash = 'free-quiz';
      function fallback() { window.prompt('Copy this link to share the free test', url.href); }
      if (!navigator.clipboard || !navigator.clipboard.writeText) return fallback();
      navigator.clipboard.writeText(url.href).then(function () {
        share.textContent = 'Link copied';
        window.setTimeout(function () { share.textContent = 'Copy link to free test'; }, 2400);
        if (typeof window.gtag === 'function') window.gtag('event', 'share', {method: 'copy', content_type: 'practice_test', item_id: url.pathname});
      }, fallback);
      return;
    }
    if (!link) return;
    if (link.closest('.latest-list') && typeof window.gtag === 'function') {
      window.gtag('event', 'latest_click', {destination_path: link.pathname});
    }
    if (link.hash === '#free-quiz' && typeof window.gtag === 'function') {
      window.gtag('event', 'preview_click', {
        destination_path: link.pathname,
        placement: link.closest('.quick-tests') ? 'quick-tests' : link.closest('.exam-index') ? 'directory' : placementFor(link)
      });
    }
    sendUdemyClick(link);
  }, true);
})();
