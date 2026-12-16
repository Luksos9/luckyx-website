(() => {
  const one = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const menu = one('.sx-nav button');
  if (menu) {
    const set = value => menu.setAttribute('aria-expanded', value);
    menu.onclick = () => set(menu.getAttribute('aria-expanded') !== 'true');
    document.addEventListener('click', e => { if (!e.target.closest('.sx-nav')) set(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        set(false);
        menu.focus();
      }
    });
    for (const link of all('#sx-links a')) {
      if (link.pathname === location.pathname) link.setAttribute('aria-current','page');
    }
  }
  const search = one('.sx-search input');
  if (search) {
    const cards = all('.bl-card');
    const sections = all('.bl-section');
    function filter() {
      const terms = search.value.toLowerCase().trim().split(/\s+/);
      for (const card of cards) card.hidden = !terms.every(term => card.textContent.toLowerCase().includes(term));
      for (const section of sections) {
        const count = section.querySelectorAll('.bl-card:not([hidden])').length;
        section.hidden = !count;
        const label = section.querySelector('.bl-section-count');
        if (label) label.textContent = count + (count === 1 ? ' guide' : ' guides');
      }
      const n = cards.filter(c => !c.hidden).length;
      one('.sx-search span').textContent = n ? n + ' of ' + cards.length : 'No matches';
    }
    search.addEventListener('input', filter);
    filter();
  }
  for (const table of all('.bp-body table')) {
    const wrap = document.createElement('div');
    wrap.className = 'sx-table';
    table.before(wrap);
    wrap.append(table);
  }
  const meter = one('.sx-meter');
  if (meter) {
    const article = one('.bp-article') || one('.bp-body');
    if (article) {
      const update = () => {
        const box = article.getBoundingClientRect();
        meter.style.transform = 'scaleX(' + Math.min(1, Math.max(0, -box.top / Math.max(1,box.height-innerHeight))) + ')';
      };
      window.addEventListener('scroll', update, {passive:true});
      window.addEventListener('resize', update);
      update();
    }
  }
  const cover = one('.sx-book');
  if (cover) cover.dataset.label = one('.bp-tag')?.textContent.trim() || 'Study guide';
  if (one('.page.cover')) {
    const fit = () => document.documentElement.style.setProperty('--fit',Math.min(1,(document.documentElement.clientWidth-24)/795));
    window.addEventListener('resize',fit);
    fit();
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new IntersectionObserver(items => {
    for (const {target,isIntersecting} of items) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (!motion.matches) target.animate([{opacity:.25,translate:'0 16px'},{opacity:1,translate:'0 0'}],{duration:540,easing:'cubic-bezier(.16,1,.3,1)'});
    }
  });
  all('.bl-card,.bp-cta-box,.bp-week,.cp-feature-list li,.cp-bottom,.bp-feature,.lx-library article,.cmp-card,.page:not(.cover)').forEach(e=>observer.observe(e));
})();
