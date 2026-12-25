(() => {
  'use strict';
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const emit = (event, data) => {
    if (typeof window.gtag === 'function') window.gtag('event', event, data);
  };
  const make = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const get = key => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  };
  const set = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* optional progress */ }
  };
  document.addEventListener('click', event => {
    const link = event.target.closest('a.lx-zoom');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || !window.HTMLDialogElement) return;
    event.preventDefault();
    const modal = make('dialog','','lx-image-dialog');
    const original = link.querySelector('img');
    modal.setAttribute('aria-label',original.alt);
    const close = make('button','Close ×');
    const image = original.cloneNode();
    image.loading = 'eager';
    const view = make('div','');
    view.append(image);
    modal.append(close,view);
    close.onclick = () => modal.close();
    modal.onclick = e => { if (e.target === modal) modal.close(); };
    image.onclick = () => image.classList.toggle('original-size');
    modal.addEventListener('close',() => modal.remove(),{once:true});
    document.body.append(modal);
    modal.showModal();
  });

  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('still');
  function answerGroup(question, options, count, submit) {
    const group = make('fieldset', '');
    group.append(make('legend', question));
    group.append(make('p', count === 1 ? 'Choose one answer' : 'Choose ' + count + ' answers', 'lx-hint'));
    submit.disabled = true;
    const selected = () => inputs.flatMap((o,i) => o.checked ? [i] : []);
    const inputs = options.map((text,i) => {
      const label = make('label', '');
      const input = document.createElement('input');
      input.type = count === 1 ? 'radio' : 'checkbox';
      input.name = 'lx-answer';
      input.onchange = () => { submit.disabled = selected().length !== count; };
      label.append(input, make('b', String.fromCharCode(65+i)), make('span', text));
      group.append(label);
      return input;
    });
    return {group, inputs, selected};
  }

  function practiceMissed(cards) {
    const dialog = make('dialog', '', 'lx-daily lx-retry');
    dialog.setAttribute('aria-label','Practice missed questions');
    const header = make('header','');
    const step = make('strong', '', 'lx-tag');
    const close = make('button','Close');
    close.onclick = () => dialog.close();
    header.append(step,close);
    const progress = make('progress', '');
    progress.setAttribute('aria-label', 'Questions checked this round');
    const action = make('button', 'Check answer', 'lx-action');
    const area = make('div','');
    dialog.append(header, progress, area, action);
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    document.body.append(dialog);
    dialog.showModal();
    let remaining = [];
    function ask(index) {
      const card = cards[index];
      step.textContent = 'Practice ' + (index + 1) + ' of ' + cards.length;
      progress.max = cards.length;
      progress.value = index;
      const options = all('.quiz-opt', card);
      const correct = options.flatMap((opt, i) => opt.classList.contains('correct') ? [i] : []);
      const {group, inputs, selected} = answerGroup(questionText(card), options.map(opt => opt.children[1].textContent), correct.length, action);
      area.replaceChildren(group);
      action.textContent = 'Check answer';
      inputs[0].focus({preventScroll:true});
      dialog.scrollTop = 0;
      action.onclick = () => {
        const picks = selected();
        const right = correct.every(i => picks.includes(i));
        if (!right) remaining.push(card);
        progress.value = index + 1;
        const feedback = make('div','', 'lx-feedback');
        const letters = correct.map(i => String.fromCharCode(65+i)).join(', ');
        feedback.append(make('strong', right ? 'Correct' : 'Correct answer' + (correct.length > 1 ? 's' : '') + ' · ' + letters));
        inputs.forEach((input,i) => {
          input.disabled = true;
          if (!input.checked && !correct.includes(i)) return;
          const good = correct.includes(i);
          input.parentElement.classList.add(good ? 'lx-good' : 'lx-bad');
          const reason = options[i].dataset.exp?.replace(/^(in)?correct\s*[:.-]?\s*/i,'');
          if (reason) {
            const line = make('p',reason);
            line.prepend(make('b',String.fromCharCode(65+i),good ? 'lx-good' : 'lx-bad'));
            feedback.append(line);
          }
        });
        area.append(feedback);
        const last = index + 1 === cards.length;
        action.textContent = last ? 'See practice results' : 'Next question';
        action.onclick = () => last ? finish() : ask(index + 1);
        feedback.tabIndex = -1;
        feedback.focus({preventScroll:true});
        feedback.scrollIntoView({block:'start',behavior:'instant'});
      };
    }
    function finish() {
      step.textContent = 'Practice results';
      const count = remaining.length;
      const heading = make('h2', (cards.length-count) + ' of ' + cards.length + ' correct this round');
      area.replaceChildren(heading, make('p', count ? 'You can try again. Only the questions you missed will appear.' : 'You corrected every mistake. Your original score stays the same.'));
      action.textContent = count ? retryLabel(count) : 'Back to results';
      action.onclick = () => {
        if (!count) return dialog.close();
        cards = remaining;
        remaining = [];
        ask(0);
      };
      heading.tabIndex = -1;
      heading.focus();
    }
    ask(0);
  }
  const retryLabel = count => 'Retry ' + count + ' missed question' + (count === 1 ? '' : 's');

  const score = one('.lx-result');
  if (score) {
    if (location.hash === '#free-quiz') {
      window.addEventListener('pagereveal',event => {
        if (event.viewTransition && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
          one('#free-quiz').scrollIntoView({behavior:'instant'});
        }
      },{once:true});
    }
    const dots = one('#quizProgress');
    const stage = one('#quizStage');
    const syncOptions = () => {
      all('.quiz-card.is-active .quiz-opt',stage).forEach(opt => {
        const disabled = opt.hasAttribute('disabled');
        opt.tabIndex = disabled ? -1 : 0;
        opt.setAttribute('role','button');
        opt.setAttribute('aria-disabled',String(disabled));
        if (!disabled) opt.setAttribute('aria-pressed',String(opt.classList.contains('selected')));
        else opt.removeAttribute('aria-pressed');
      });
    };
    stage.addEventListener('keydown', event => {
      if (!event.target.matches('.quiz-opt:not([disabled])') || ![' ', 'Enter'].includes(event.key)) return;
      event.preventDefault();
      if (!event.repeat) event.target.click();
    });
    one('#quizNextBtn').addEventListener('click', () => {
      syncOptions();
      one('.quiz-card.is-active .quiz-opt:not([disabled])', stage)?.focus({preventScroll:true});
    });

    function celebrate() {
      if (still()) return;
      const badge = one('.lx-ring',score);
      if (!badge) return;
      const value = parseInt(badge.textContent,10);
      score.classList.add('lx-counting');
      if (value >= 80) {
        const burst = make('span','','lx-burst');
        burst.setAttribute('aria-hidden','true');
        for (let i=0;i<20;i++) {
          const ray = make('i','');
          ray.style.setProperty('--a',i*18+'deg');
          ray.style.setProperty('--reach',i%2 ? '-68px' : '-59px');
          burst.append(ray);
        }
        badge.append(burst);
        burst.addEventListener('animationend',() => burst.remove(),{once:true});
      }
      const start = performance.now();
      function count(now) {
        if (!badge.isConnected) return;
        const t = still() ? 1 : Math.max(0,Math.min(1,(now-start-125)/740));
        const n = Math.round(value*(1-(1-t)**3)) + '%';
        badge.style.setProperty('--score',n);
        badge.firstChild.data = n;
        if (t<1) requestAnimationFrame(count);
      }
      count(start);
    }
    let last = '';
    function report() {
      syncOptions();
      const completed = all('.is-correct, .is-wrong', dots);
      const n = completed.length;
      const signature = completed.map(d => d.classList.contains('is-correct') ? '1' : '0').join('');
      if (last === signature) return;
      last = signature;
      score.hidden = n < 5;
      if (score.hidden) return;
      const missed = completed.filter(d => d.classList.contains('is-wrong'));
      const right = n - missed.length;
      const pct = Math.round(100 * right / n);
      score.classList.remove('lx-counting');
      score.classList.toggle('lx-win',pct>=80 && (n===5 || n===15));
      const badge = make('strong', pct + '%', 'lx-ring');
      badge.setAttribute('aria-hidden','true');
      badge.style.setProperty('--score', pct + '%');
      const body = make('div', '');
      body.append(make('h3', 'Exam readiness check'), make('strong', right + ' of ' + n + ' correct'));
      body.append(make('p', missed.length
        ? 'Try the questions you missed again, or read the explanations below. Practice leaves your original score unchanged.'
        : 'You got every answer right. Try a fresh set without notes and explain each choice.'));
      body.append(make('small', 'This score covers your preview only. It cannot predict an exam pass.'));
      const row = make('div', '', 'lx-summary');
      row.append(badge, body);
      score.replaceChildren(row);
      if (missed.length) {
        if (window.HTMLDialogElement) {
          const retry = make('button',retryLabel(missed.length),'lx-action lx-start-retry');
          retry.onclick = () => practiceMissed(missed.map(dot => one('#qcard' + dot.dataset.slot)));
          score.append(retry);
        }
        const review = make('details', '');
        review.append(make('summary', 'Review missed questions (' + missed.length + ')'));
        missed.forEach(dot => {
          const i = Number(dot.dataset.slot);
          const card = one('#qcard' + i);
          review.append(make('h4', (i + 1) + '. ' + questionText(card)));
          all('.quiz-opt.correct', card).forEach(opt => {
            review.append(make('p', 'Correct · ' + opt.children[1].textContent));
          });
          const explanation = one('.quiz-overall-content', card);
          if (explanation) {
            const more = make('details', '');
            more.append(make('summary', 'Read explanation'), explanation.cloneNode(true));
            review.append(more);
          }
        });
        score.append(review);
      }
      const guide = make('a', score.dataset.guide.startsWith('/blog/') ? 'Open study guide →' : 'Explore study resources →');
      guide.href = score.dataset.guide;
      const follow = make('div', '', 'lx-follow');
      follow.append(guide);
      const full = one('a[data-buy-stage="hero"]');
      if (full) {
        const link = make('a', 'See full test price on Udemy →');
        link.href = full.href;
        link.target = '_blank';
        link.rel = 'sponsored noopener';
        link.dataset.buyStage = 'readiness';
        follow.prepend(link);
      }
      score.append(follow);
    }
    document.addEventListener('click', event => {
      if (!event.target.closest('.quiz-submit-btn')) return;
      const n = all('.is-correct, .is-wrong', dots).length;
      if (n === 5 || n === 15) {
        requestAnimationFrame(() => {
          if (score.hidden) return;
          score.scrollIntoView({block:'start',behavior:still() ? 'instant' : 'smooth'});
          celebrate();
        });
      }
    });
    new MutationObserver(report).observe(dots, {subtree:true, attributes:true, attributeFilter:['class']});
    report();
  }

  const search = one('#lx-search');
  if (search) {
    const cards = all('[data-exam]');
    const filter = one('#lx-track');
    cards.forEach(card => {
      const results = get('luckyx-answers:' + card.id);
      if (!results) return;
      const done = Object.values(results).filter(item => typeof item?.isCorrect === 'boolean');
      if (!done.length) return;
      const footer = one('footer', card);
      footer.before(make('p', done.length + '/15 answered · ' + done.filter(item => item.isCorrect).length + ' correct on this device', 'lx-resume'));
      one('a', footer).textContent = done.length === 15 ? 'Review preview →' : 'Resume preview →';
    });
    function update() {
      const tokens = search.value.toLowerCase().replace(/[-/]/g, ' ').trim().split(/\s+/);
      let count = 0;
      cards.forEach(card => {
        const label = (card.dataset.exam + ' ' + card.textContent).replace(/[-/]/g, ' ').toLowerCase();
        card.hidden = (filter.value && card.dataset.track !== filter.value) || !tokens.every(t => label.includes(t));
        if (!card.hidden) count++;
      });
      one('#lx-count').textContent = count ? count + ' of ' + cards.length + ' practice tests' : 'No matches. Try a shorter name or clear the filters.';
    }
    search.addEventListener('input', update);
    filter.addEventListener('change', update);
    one('#lx-reset').onclick = () => { search.value = ''; filter.value = ''; update(); search.focus(); };
    one('#lx-mode').onclick = () => {
      const root = document.documentElement;
      root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
      try { localStorage.setItem('luckyx-theme', root.dataset.theme); } catch { /* optional */ }
    };
    update();
  }

  function questionText(card) {
    const question = one('.quiz-q', card).cloneNode(true);
    one('.quiz-q-num', question)?.remove();
    return question.textContent.trim();
  }
  const daily = one('#daily');
  if (!daily) return;
  const exams = JSON.parse(one('#lx-exams').textContent);
  const dayKey = () => {
    const now = new Date();
    return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  };
  let activeDay;
  async function loadDaily() {
    const day = dayKey();
    if (activeDay === day) return;
    activeDay = day;
    const slot = ((day - 20802) % (5 * exams.length) + 5 * exams.length) % (5 * exams.length);
    const [slug, code] = exams[slot % exams.length];
    const index = Math.floor(slot / exams.length);
    const path = '/courses/' + slug + '.html';
    const fallback = one('.lx-daily-main', daily);
    const next = one('.lx-next', daily);
    one('.lx-full', daily)?.remove();
    one('.lx-review', daily)?.remove();
    next.href = path + '#free-quiz';
    next.textContent = 'Open ' + code + ' preview →';
    one('.lx-date', daily).textContent = new Date().toLocaleDateString('en-US', {month:'short',day:'numeric'});
    one('.lx-cert', daily).textContent = code;
    fallback.textContent = 'Loading today’s question…';
    try {
      const response = await fetch('/data/daily/' + slug + '-' + index + '.json?v=20261222');
      if (!response.ok) throw Error();
      const {question, options, correct, source, image, explanation, tip, exam, example} = await response.json();
      if (day !== activeDay) return;
      if (!correct.length || !correct.every(i => Number.isInteger(i) && options[i])) throw Error();
      const key = 'lx-daily-v1';
      const saved = get(key);
      const submit = make('button', 'Check answer', 'lx-action');
      const {group, inputs, selected} = answerGroup(question, options.map(opt => opt[0]), correct.length, submit);
      const feedback = make('div', '', 'lx-feedback');
      feedback.setAttribute('aria-live', 'polite');
      function finish(picks, restored) {
        const right = picks.length === correct.length && picks.every(i => correct.includes(i));
        inputs.forEach((input,i) => {
          input.checked = picks.includes(i);
          input.disabled = true;
          if (correct.includes(i)) input.parentElement.classList.add('lx-good');
          else if (picks.includes(i)) input.parentElement.classList.add('lx-bad');
        });
        submit.hidden = true;
        const letters = correct.map(i => String.fromCharCode(65+i)).join(', ');
        const reason = i => options[i][1].replace(/^(in)?correct\s*[:.-]?\s*/i,'');
        feedback.append(make('strong', (right ? 'Correct' : 'Correct answer') + ' · ' + letters, 'lx-verdict'));
        const lesson = make('div','','lx-review');
        const copy = make('div','','lx-reason');
        copy.append(make('h3','Why ' + letters + (correct.length === 1 ? ' works' : ' work')));
        for (const i of picks.filter(i => !correct.includes(i))) {
          copy.append(make('p',String.fromCharCode(65+i) + '. ' + reason(i),'lx-missed'));
        }
        copy.append(make('p',explanation || correct.map(reason).join(' ')));
        const proof = make('div','','lx-proof');
        if (source && image) {
          const ref = make('a',source.label + '\u00a0↗','lx-doc');
          ref.href = source.url;
          ref.target = '_blank';
          ref.rel = 'noopener noreferrer';
          const zoom = make('a','','lx-zoom');
          zoom.href = image.src;
          zoom.target = '_blank';
          zoom.rel = 'noopener';
          const img = make('img','');
          Object.assign(img,{...image,alt:source.label + ' · course visual',decoding:'async'});
          zoom.append(img,make('span','Enlarge image'));
          proof.append(make('h4','Source · ServiceNow Docs'),ref,zoom);
        }
        const alternatives = make('details','','lx-others');
        alternatives.append(make('summary','Compare all answers'));
        options.forEach((opt,i) => {
          const row = make('p','');
          const line = make('strong',String.fromCharCode(65+i) + '. ' + opt[0]);
          if (correct.includes(i)) line.className = 'lx-right';
          row.append(line,document.createTextNode(reason(i)));
          alternatives.append(row);
        });
        const notes = make('div','','lx-notes');
        if (tip) {
          const memory = make('aside','','lx-memory');
          memory.append(make('h4','Memory tip'),make('p',tip));
          notes.append(memory);
        }
        notes.append(alternatives);
        for (const [label,body] of [['Real-world example',example],['Exam tip',exam]]) {
          if (!body) continue;
          const detail = make('details','');
          detail.append(make('summary',label),make('p',body));
          notes.append(detail);
        }
        lesson.append(copy,proof,notes);
        daily.append(lesson);
        if (!restored) {
          const animate = !still();
          const startY = scrollY;
          if (animate) {
            lesson.classList.add('fresh');
            document.dispatchEvent(new CustomEvent('lx-answer',{detail:inputs[correct[0]].parentElement}));
          }
          setTimeout(() => {
            if (Math.abs(scrollY-startY)>12 || !lesson.isConnected) return;
            if (lesson.getBoundingClientRect().top > innerHeight*.57) {
              feedback.scrollIntoView({block:'start',behavior:still() ? 'instant' : 'smooth'});
            }
          },animate ? 640 : 0);
        }
        const offer = typeof courses !== 'undefined' && courses.find(c => c.slug === slug);
        if (offer) {
          const buy = make('a', 'Full test on Udemy · ' + offer.q + ' questions →', 'lx-full');
          buy.href = offer.ref;
          buy.rel = 'sponsored noopener';
          buy.target = '_blank';
          buy.dataset.trackPlacement = 'daily-result';
          const actions = make('div','','lx-more');
          const preview = next.cloneNode(true);
          preview.textContent = 'Try 5 free ' + code + ' questions →';
          actions.append(preview,buy);
          lesson.append(actions);
        }
        if (!restored) {
          set(key, {day,slug,index,picks,question});
          emit('daily_answer', {cert:code, result:right ? 'correct' : 'incorrect'});
        }
      }
      submit.onclick = () => finish(selected(), false);
      fallback.replaceChildren(group,submit,feedback);
      if (saved?.day === day && saved.question === question && saved.slug === slug && saved.index === index && Array.isArray(saved.picks) && saved.picks.every(i => inputs[i])) finish(saved.picks,true);
    } catch {
      fallback.textContent = 'The question could not load. Try the free preview below.';
      activeDay = undefined;
    }
  }
  let started = false;
  const near = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) return;
    near.disconnect();
    started = true;
    loadDaily();
  }, {rootMargin:'320px'});
  near.observe(daily);
  document.addEventListener('visibilitychange', () => { if (started && !document.hidden) loadDaily(); });
  setInterval(() => { if (!document.hidden && activeDay !== undefined) loadDaily(); }, 60000);
})();
