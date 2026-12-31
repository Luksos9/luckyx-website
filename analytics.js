(function () {
  'use strict';

  var campaignKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var campaign = {};
  var guide = '';

  function allowed() {
    return window.luckyxConsent?.granted?.() === true;
  }

  // The last tagged visit and article in this tab, scoped to the visitor's choice.
  function attribution() {
    campaign = {};
    guide = '';
    if (!allowed()) {
      try {
        sessionStorage.removeItem('luckyx_campaign');
        sessionStorage.removeItem('luckyx_guide');
      } catch (error) { /* storage disabled */ }
      return;
    }
    var current = new URLSearchParams(location.search);
    var tagged = campaignKeys.some(function (key) { return current.has(key); });
    var article = /^\/blog\/[a-z0-9-]+\.html$/;
    var saved = {};
    if (!tagged) {
      try {
        var previous = sessionStorage.getItem('luckyx_guide');
        if (article.test(previous)) guide = previous;
        saved = JSON.parse(sessionStorage.getItem('luckyx_campaign')) || {};
      } catch (error) { /* malformed or unavailable storage */ }
    }
    if (article.test(location.pathname)) guide = location.pathname;
    campaignKeys.forEach(function (key) {
      var value = tagged ? current.get(key) : saved[key];
      // Accept campaign labels only, not full URLs, email addresses or free text.
      if (typeof value === 'string' && /^[a-z0-9_.~-]{1,100}$/i.test(value)) campaign[key] = value;
    });
    try {
      if (tagged) {
        sessionStorage.removeItem('luckyx_guide');
        sessionStorage.removeItem('luckyx_campaign');
      }
      if (guide) sessionStorage.setItem('luckyx_guide', guide);
      if (tagged && Object.keys(campaign).length) sessionStorage.setItem('luckyx_campaign', JSON.stringify(campaign));
    } catch (error) { /* use only the current page if storage is unavailable */ }
  }
  window.addEventListener('luckyx-consent-change', attribution);
  attribution();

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

  // Match exact campaign destinations, including direct routes that bypass the course page.
  // test-funnel.cjs checks the paths and codes against data/courses.json.
  var targets = {
    '/courses/cad.html': 'CAD',
    '/course/pass-your-servicenow-cad-exam/': 'CAD',
    '/courses/cis-itsm.html': 'ITSM',
    '/course/pass-your-servicenow-cis-itsm-exam/': 'ITSM'
  };

  function track(name, parameters) {
    if (!allowed() || typeof window.gtag !== 'function') return;
    parameters.page_path = location.pathname;
    parameters.page_type = pageType();
    parameters.last_guide = guide;
    var target = targets[parameters.destination_path];
    if (target) parameters.cert = target;
    campaignKeys.forEach(function (key) {
      if (campaign[key]) parameters['session_' + key] = campaign[key];
    });
    try { window.gtag('event', name, parameters); } catch (error) { /* keep the original action working */ }
  }

  // Called only after a successful form response. No form fields or estimated monetary value.
  window.luckyxLead = function (source, cert) {
    var params = {source: source, lead_source: source};
    if (source === 'quiz-gate') {
      params.cert = cert;
      params.event_category = 'email_capture';
      params.event_label = source;
      track('quiz_email_submit', {cert: cert});
    }
    track('generate_lead', params);
  };

  // Prefer an explicit placement, then identify the button from its container.
  function placementFor(link) {
    if (link.dataset.trackPlacement) return link.dataset.trackPlacement;
    if (link.id === 'resultCta') return 'quiz-result';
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
    if (!destination.pathname.startsWith('/course/')) return;

    var parameters = {
      destination_path: destination.pathname,
      placement: placementFor(link).slice(0, 60),
      has_referral_code: destination.searchParams.has('referralCode') ? 'yes' : 'no'
    };

    /* Course pages describe the quiz state here: cert, answered, score, unlocked. */
    if (typeof window.luckyxClickContext === 'function') {
      try {
        var extra = window.luckyxClickContext() || {};
        var target = targets[destination.pathname];
        if (!target || target === extra.cert) {
          Object.keys(extra).forEach(function (key) { parameters[key] = extra[key]; });
        }
      } catch (error) { /* tracking must never break a click */ }
    }

    track('udemy_click', parameters);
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
        if (allowed() && typeof window.gtag === 'function') window.gtag('event', 'share', {method: 'copy', content_type: 'practice_test', item_id: url.pathname});
      }, fallback);
      return;
    }
    if (!link || !allowed()) return;
    if (link.hostname === 'lukaszszumilas.com' && link.pathname === '/build-agent/' &&
        ['cad_guide', 'lucky_home'].includes(link.dataset.buildAgent)) {
      track('build_agent_example', {placement: link.dataset.buildAgent, destination_path: link.pathname});
      return;
    }
    if (link.closest('.latest-list') && typeof window.gtag === 'function') {
      window.gtag('event', 'latest_click', {destination_path: link.pathname});
    }
    if (link.origin === location.origin && /^\/courses\/[a-z0-9-]+\.html$/.test(link.pathname) && link.hash === '#free-quiz') {
      track('preview_click', {
        destination_path: link.pathname,
        placement: link.closest('.quick-tests') ? 'quick-tests' : link.closest('.exam-index') ? 'directory' : placementFor(link)
      });
    }
    sendUdemyClick(link);
  }, true);
})();
