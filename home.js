(() => {
  const scene = document.querySelector('.scene');
  const canvas = scene.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const button = scene.querySelector('.motion');
  const compact = matchMedia('(max-width: 640px)').matches;
  const stars = Array.from({length: compact ? 48 : 110}, () => ({
    angle: Math.random() * Math.PI * 2,
    distance: .24 + Math.random() * .23,
    size: .4 + Math.random() * 1.15,
    phase: Math.random() * 6.28
  }));
  let visible = false, paused = false, frame, last = 0, time = 0;

  function draw() {
    ctx.clearRect(-350, -350, 700, 700);
    ctx.fillStyle = '#ff873b';
    for (const star of stars) {
      const t = star.angle + time * .026;
      const x = Math.cos(t) * star.distance * 700;
      const y = Math.sin(t) * star.distance * 595;
      if (Math.abs(x) < 201 && Math.abs(y) < 196) continue;
      ctx.globalAlpha = .45 + .4 * Math.sin(star.phase + time * 1.6);
      ctx.beginPath();
      ctx.arc(x, y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.rotate(-19 * Math.PI / 180);
    for (let i = 0; i < 2; i++) {
      const a = (time * .73 + .54 + i * Math.PI) % (2 * Math.PI);
      const x = 336 * Math.cos(a), y = 105 * Math.sin(a);
      if (y < 0 && Math.abs(x) < 222) continue;
      ctx.globalAlpha = y > 0 ? 1 : Math.min(1, (Math.abs(x) - 222) / 80);
      const trail = ctx.createLinearGradient(336 * Math.cos(a - .72),105 * Math.sin(a - .72), x, y);
      trail.addColorStop(0, '#ff750000');
      trail.addColorStop(.8, '#ff983b');
      trail.addColorStop(1, '#fff7c0');
      ctx.strokeStyle = trail;
      ctx.shadowBlur = 9;
      ctx.shadowColor = '#ff5a00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 336, 105, 0, a - .72, a);
      ctx.stroke();
      const flare = ctx.createRadialGradient(x, y, 0, x, y, 22);
      flare.addColorStop(0, '#fff');
      flare.addColorStop(.14, '#ffe493');
      flare.addColorStop(.26, '#ff6f00aa');
      flare.addColorStop(1, '#ff500000');
      ctx.fillStyle = flare;
      ctx.fillRect(x-22, y-22, 44, 44);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    if (now - last >= (compact ? 48 : 32)) {
      time += Math.min(now - last, 60) / 1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    button.hidden = motion.matches;
    const running = visible && !document.hidden && !paused && !motion.matches;
    scene.classList.toggle('paused', !running);
    if (running) frame = requestAnimationFrame(tick);
    else {
      scene.style.removeProperty('--rx');
      scene.style.removeProperty('--ry');
    }
  }

  button.addEventListener('click', () => {
    paused = !paused;
    button.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
    button.querySelector('path').setAttribute('d', paused ? 'M6 4v16l13-8Z' : 'M6 4h4v16H6zm8 0h4v16h-4z');
    sync();
  });
  scene.addEventListener('pointermove', e => {
    if (paused || motion.matches || e.pointerType !== 'mouse') return;
    const box = scene.getBoundingClientRect();
    scene.style.setProperty('--ry', ((e.clientX - box.left) / box.width * 28 - 18) + 'deg');
    scene.style.setProperty('--rx', (13 - (e.clientY - box.top) / box.height * 22) + 'deg');
  });
  scene.addEventListener('pointerleave', () => {
    scene.style.removeProperty('--rx');
    scene.style.removeProperty('--ry');
  });
  new ResizeObserver(() => {
    const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, compact ? 1.5 : 2));
    canvas.width = canvas.height = size;
    ctx.setTransform(size/700, 0, 0, size/700, size/2, size/2);
    draw();
  }).observe(scene);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(scene);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
})();

(() => {
  const picker = document.getElementById('exam-picker');
  const input = picker.querySelector('input');
  const list = picker.querySelector('.picker-list');
  const labels = new Map(JSON.parse(document.getElementById('lx-exams').textContent));
  const words = text => text.toLowerCase().replace(/\b(servicenow|certified|implementation specialist)\b/g, ' ')
    .replace(/\bmgmt\b/g, 'management').match(/[a-z0-9]+/g) || [];
  const exams = Array.from(labels, ([slug, code]) => {
    const course = courses.find(c => c.slug === slug);
    const codes = [code, course.code, slug].map(name => words(name).join(''));
    const terms = words([code, course.code, course.title, course.desc, slug, tracks[course.track]].join(' '));
    return { course, codes, terms };
  });
  function search(query) {
    const tokens = words(query);
    const exact = exams.find(e => e.codes.includes(tokens.join('')));
    if (exact) return [exact.course];
    return exams.filter(e => tokens.every(t => e.terms.some(word => word.startsWith(t))))
      .map(e => e.course);
  }
  catalogSearch.parentElement.hidden = false;
  catalogSearch.addEventListener('input', () => {
    const query = catalogSearch.value.trim();
    selectTrack(currentTrack, query ? search(query) : null);
  });
  catalogSearch.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) grid.querySelector('.card-free-quiz')?.focus();
  });

  function progress(slug) {
    try {
      const saved = JSON.parse(localStorage.getItem('luckyx-answers:' + slug));
      let n = 0;
      while (n < 5 && saved?.[n]?.selected?.length && typeof saved[n].isCorrect === 'boolean') n++;
      return n < 5 ? n : 0;
    } catch { return 0; }
  }
  function filter() {
    const matches = new Set(search(input.value).map(c => c.slug));
    for (const row of list.children) {
      row.hidden = !matches.has(row.dataset.slug);
    }
    picker.querySelector('[role="status"]').textContent = matches.size + (matches.size === 1 ? ' exam' : ' exams');
    picker.querySelector('.picker-empty').hidden = matches.size > 0;
    list.scrollTop = 0;
  }
  function populate() {
    list.replaceChildren();
    const started = document.createDocumentFragment();
    for (const [slug, code] of labels) {
      const course = courses.find(c => c.slug === slug);
      const row = document.createElement('div');
      row.dataset.slug = slug;
      const answered = progress(slug);
      const info = document.createElement('strong');
      info.textContent = course.title;
      const note = document.createElement('small');
      note.textContent = code + ' · ' + course.q + ' questions';
      info.append(note);
      if (answered) {
        const resume = document.createElement('small');
        resume.className = 'picker-resume';
        resume.textContent = answered + ' of 5 answered on this device';
        info.append(resume);
      }
      const trial = document.createElement('a');
      trial.textContent = answered ? 'Continue' : 'Try 5 free';
      trial.href = '/courses/' + slug + '.html#free-quiz';
      trial.setAttribute('aria-label',answered ? 'Continue ' + code + ' practice' : 'Try 5 free ' + code + ' questions');
      trial.dataset.trackPlacement = 'exam-picker';
      const price = document.createElement('a');
      price.textContent = 'Udemy ↗';
      price.href = course.ref;
      price.target = '_blank';
      price.rel = 'sponsored noopener';
      price.dataset.trackPlacement = 'exam-picker';
      price.setAttribute('aria-label','See ' + code + ' price on Udemy');
      row.append(info,trial,price);
      (answered ? started : list).append(row);
    }
    list.prepend(started);
  }
  for (const trigger of document.querySelectorAll('[data-picker]')) {
    trigger.addEventListener('click', event => {
      if (!picker.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
      populate();
      event.preventDefault();
      input.value = '';
      input.autofocus = !matchMedia('(pointer: coarse)').matches;
      picker.showModal();
      filter();
      window.gtag?.('event','exam_picker_open',{placement:trigger.closest('.hero')?'hero':'footer'});
    });
  }
  input.addEventListener('input', filter);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      picker.close();
    }
    if (event.isComposing || !['Enter','ArrowDown','ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const links = list.querySelectorAll(':scope > div:not([hidden]) a:first-of-type');
    if (event.key === 'Enter' && links.length === 1) links[0].click();
    else links[event.key === 'ArrowUp' ? links.length - 1 : 0]?.focus();
  });
  list.addEventListener('keydown', event => {
    if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
    const column = event.target.matches('a:last-of-type') ? 'last' : 'first';
    const links = [...list.querySelectorAll(':scope > div:not([hidden]) a:' + column + '-of-type')];
    const index = links.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    (links[index + (event.key === 'ArrowUp' ? -1 : 1)] || input).focus();
  });
  picker.querySelector('button').onclick = () => picker.close();
  picker.addEventListener('click', e => {
    if (e.target !== picker) return;
    const box = picker.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) picker.close();
  });
})();

(() => {
  const film = document.querySelector('.cinema');
  const video = film.querySelector('video');
  const controls = film.querySelector('.film-controls');
  const play = controls.querySelector('.play');
  const center = film.querySelector('.play-center');
  const sound = controls.querySelector('.sound');
  const full = controls.querySelector('.full');
  const seek = controls.querySelector('input');
  const clock = controls.querySelector('.time');
  const chapters = document.querySelector('.chapters');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const still = () => motion.matches || root.classList.contains('still');
  const format = t => Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2,'0');
  let started = false, auto = false, inFrame = false;
  function refresh() {
    const paused = video.paused;
    play.setAttribute('aria-label', paused ? 'Play video' : 'Pause video');
    play.querySelector('path').setAttribute('d', paused ? 'M6 4v16l13-8Z' : 'M6 4h4v16H6zm8 0h4v16h-4z');
    center.hidden = !paused || (video.currentTime > 0 && !video.ended);
    sound.classList.toggle('muted', video.muted);
    sound.setAttribute('aria-label',video.muted ? 'Turn sound on' : 'Mute video');
  }
  function updateTime() {
    const time = video.currentTime;
    seek.value = time;
    seek.style.setProperty('--played', (100*time/seek.max) + '%');
    clock.textContent = format(time);
    seek.setAttribute('aria-valuetext',format(time));
    for (const chapter of chapters.children) {
      const next = chapter.nextElementSibling;
      if (time >= +chapter.dataset.start && (!next || time < +next.dataset.start)) chapter.setAttribute('aria-current','true');
      else chapter.removeAttribute('aria-current');
    }
  }
  function start(ambient = false) {
    started = true;
    auto = ambient;
    video.play().catch(refresh);
  }
  function toggle() {
    if (video.paused) start();
    else video.pause();
  }
  video.muted = true;
  video.controls = false;
  controls.hidden = chapters.hidden = false;
  film.classList.add('enhanced');
  for (const name of ['play','pause','volumechange','ended']) video.addEventListener(name,refresh);
  video.addEventListener('timeupdate',updateTime);
  video.addEventListener('loadedmetadata',() => {
    seek.max = video.duration;
    updateTime();
  });
  for (const el of [play,center,video]) el.addEventListener('click',toggle);
  sound.onclick = () => { auto = false; video.muted = !video.muted; };
  seek.oninput = () => { auto = false; video.currentTime = +seek.value; updateTime(); };
  full.hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen;
  full.onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.fullscreenEnabled) film.requestFullscreen();
    else video.webkitEnterFullscreen();
  };
  document.addEventListener('fullscreenchange', () => full.setAttribute('aria-label',document.fullscreenElement ? 'Exit full screen' : 'Full screen'));
  for (const chapter of chapters.children) {
    chapter.onclick = () => {
      video.currentTime = +chapter.dataset.start;
      start();
    };
  }
  document.querySelector('.watch').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!started) video.muted = false;
    inFrame = true;
    start();
  });
  function visibility() {
    if (document.fullscreenElement || video.webkitDisplayingFullscreen) return;
    if (document.hidden || !inFrame || (still() && auto)) video.pause();
    else if (!started && !still() && !navigator.connection?.saveData) start(true);
  }
  new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio > 0 && entry.intersectionRatio < .16 && !inFrame) return;
    inFrame = entry.intersectionRatio >= (inFrame ? .16 : .6);
    visibility();
  },{threshold:[0,.16,.6]}).observe(video);
  document.addEventListener('visibilitychange',visibility);
  refresh();
  updateTime();

  const scene = document.querySelector('.scene');
  const stage = document.querySelector('.screening');
  const lesson = document.querySelector('.lesson');
  const diagram = lesson.querySelector('.diagram');
  const lastClue = lesson.querySelector('.clue:last-child');
  const end = document.querySelector('.cta-inner');
  const line = document.querySelector('.story-line');
  const spark = line.querySelector('i');
  const path = line.querySelector('path');
  const fade = line.querySelector('linearGradient');
  const stats = document.querySelector('.hero .stats-row');
  const target = end.querySelector('.cta-btn');
  const markers = document.querySelectorAll('main .sec-label');
  const clamp = n => Math.min(1, Math.max(0,n));
  let pending = false;
  const launch = performance.now() + 580;
  let length, arc, railY, bend, tail, landing;
  let refreshRoute = true;

  // Measure the resting layout, independent of the entrance animations.
  function centerY(el) {
    let y = el.offsetHeight / 2;
    for (; el && el.offsetParent && el !== line.parentElement; el = el.offsetParent) y += el.offsetTop + el.offsetParent.clientTop;
    return y;
  }

  function route(hero, top, small) {
    const radius = hero.width * 1.18;
    const cx = hero.left + hero.width / 2;
    const cy = hero.top + hero.height / 2 - top;
    const rail = Math.max(innerWidth * .024, innerWidth / 2 - 680);
    const button = target.getBoundingClientRect();
    const y = centerY(target);
    const turn = Math.min(115, button.left - rail);
    const gap = small ? cy + radius * .32 : centerY(stats) - stats.offsetHeight / 2 - 24;
    railY = gap + (small ? 48 : 65);
    const bendY = y - turn;
    tail = small ? 138 : 228;
    // Leave the lower half of the same tilted ellipse as the orbiting lights.
    const orbit = angle => {
      const x = .48 * radius * Math.cos(angle), y = .15 * radius * Math.sin(angle);
      return [cx + x * .9455 + y * .3256, cy - x * .3256 + y * .9455];
    };
    const [x0,y0] = orbit(-.64);
    const [x1,y1] = orbit(2.26);
    const sweep = small
      ? ['C',x1-radius*.15,y1+radius*.03,rail,gap-26,rail,railY]
      : ['C',x1-radius*.18,y1+radius*.027,cx*.64,gap,cx*.39,gap,'S',rail,gap-12,rail,railY];
    const start = ['M',x0,y0,'A',.48*radius,.15*radius,-19,0,1,x1,y1,...sweep];
    path.setAttribute('d',start.join(' '));
    arc = path.getTotalLength();
    bend = arc + bendY - railY;
    path.setAttribute('d',[...start,'V',bendY,'C',rail,y-turn*.35,rail+turn*.35,y,button.left,y].join(' '));
    length = path.getTotalLength();
    path.setAttribute('stroke-dasharray', tail + ' ' + (length+tail));
    refreshRoute = false;
  }

  function fly(hero, top, small, h) {
    if (refreshRoute) route(hero,top,small);
    const now = performance.now();
    const t = clamp(Math.max((now-launch)/1750, scrollY / (h*.42)));
    const lead = Math.max(0, railY + top - h*.48 + scrollY);
    const travel = Math.max(0, h*.48 - top + lead * clamp(1-scrollY/(lead+h*.6)) - railY);
    let distance = arc * t*t*(3-2*t) + travel*t;
    if (distance >= bend) {
      landing ??= now;
      const u = clamp((now-landing)/580);
      distance = length - (length - bend) * (1-u)*(1-u);
      if (u < 1) schedule();
    } else landing = undefined;
    if (t < 1) schedule();
    const arrived = distance >= length;
    const head = path.getPointAtLength(distance);
    const back = path.getPointAtLength(Math.max(0,distance-tail));
    line.classList.toggle('landed',arrived);
    line.style.opacity = arrived ? '' : clamp(t*5);
    path.setAttribute('stroke-dashoffset',tail-distance);
    fade.setAttribute('x1',back.x);
    fade.setAttribute('y1',back.y);
    fade.setAttribute('x2',head.x);
    fade.setAttribute('y2',head.y);
    spark.style.transform = 'translate('+head.x+'px,'+head.y+'px)';
  }

  document.addEventListener('lx-answer',event => {
    if (still()) return;
    const rect = event.detail.getBoundingClientRect();
    const start = spark.getBoundingClientRect();
    const top = line.getBoundingClientRect().top;
    const y = rect.top + rect.height/2;
    if (y < 0 || y > innerHeight || !spark.animate) return;
    const width = rect.left - start.left;
    const clock = document.querySelector('.clock-art').getBoundingClientRect();
    const via = clock.bottom - top - 8;
    const curve = clock.width
      ? ['C',start.left+45,start.top-top,clock.left-18,via,clock.left+clock.width*.4,via,
         'S',rect.left-width*.27,y-top,rect.left,y-top]
      : ['C',start.left+width*.32,start.top-top,rect.left-width*.34,y-top,rect.left,y-top];
    const d = ['M',start.left,start.top-top,...curve].join(' ');
    const trace = document.createElementNS('http://www.w3.org/2000/svg','path');
    trace.setAttribute('d',d);
    trace.setAttribute('pathLength','100');
    trace.setAttribute('class','answer-trace');
    path.after(trace);
    const dot = document.createElement('i');
    dot.style.offsetPath = 'path("' + d + '")';
    line.append(dot);
    const timing = {duration:510,easing:'cubic-bezier(.36,.03,.35,1)',fill:'both'};
    trace.animate([{strokeDashoffset:40},{strokeDashoffset:-60}],timing).onfinish = () => trace.remove();
    dot.animate([{offsetDistance:'0%'},{offsetDistance:'100%'}],timing).onfinish = () => dot.remove();
    spark.animate([{opacity:1},{opacity:0,offset:.12},{opacity:0,offset:.72},{opacity:1}],{duration:880});
  });

  function paint() {
    pending = false;
    const h = innerHeight;
    const hero = scene.getBoundingClientRect();
    const screen = stage.getBoundingClientRect();
    const map = diagram.getBoundingClientRect();
    const last = lastClue.getBoundingClientRect();
    const footer = end.getBoundingClientRect();
    const top = line.getBoundingClientRect().top;
    const points = Array.from(markers, m => m.getBoundingClientRect().top);
    const stop = still();
    const p = stop ? 0 : clamp(-hero.top/hero.height + .14);
    const f = stop ? 0 : clamp((screen.top - h*.18)/(h*.8));
    const r = stop ? 0 : clamp((footer.top - h*.36)/(h*.65));
    const small = innerWidth <= 800;
    const second = small ? map.top < h*.27 : last.top < h*.62;
    const flow = stop ? 0 : clamp((map.top - h*.35)/(h*.5));
    scene.style.setProperty('--drift',p*90+'px');
    scene.style.setProperty('--zoom',1-p*.31);
    stage.style.setProperty('--shift',f*120+'px');
    film.style.setProperty('--size',1-f*.22);
    film.style.setProperty('--angle',-f*16+'deg');
    lesson.classList.toggle('second',second);
    diagram.style.setProperty('--flow',flow);
    end.style.setProperty('--return',r*80+'%');
    end.style.setProperty('--turn',r*50+'deg');
    if (!stop) fly(hero,top,small,h);
    markers.forEach((m,i) => m.classList.toggle('lit',points[i] < h*.75));
  }
  function schedule() {
    if (!pending) requestAnimationFrame(paint);
    pending = true;
  }
  document.querySelector('.motion').addEventListener('click',() => {
    root.classList.toggle('still');
    visibility();
    schedule();
  });
  function layout() {
    refreshRoute = true;
    schedule();
  }
  motion.addEventListener('change',() => {visibility();layout();});
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',layout);
  const sizes = new ResizeObserver(layout);
  for (const el of [document.querySelector('main'),scene,end,target]) sizes.observe(el);
  paint();
})();

(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => reduced.matches || root.classList.contains('still');
  const grid = document.getElementById('grid');
  grid.addEventListener('pointermove', event => {
    const card = event.target.closest('.course-card');
    if (!card || event.pointerType !== 'mouse' || still()) return;
    const rect = card.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const medal = card.querySelector('.lx-medal');
    medal.style.setProperty('--pitch',(0.5-y)*38+'deg');
    medal.style.setProperty('--yaw',(x-0.5)*50+'deg');
    medal.style.setProperty('--shine',x*100+'%');
  });

  // Let the browser carry the selected cover or badge to the next page.
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || link.target || link.origin !== location.origin || !link.pathname.startsWith('/courses/')) return;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || still()) return;
    const card = link.closest('.course-card');
    const quiz = link.hash === '#free-quiz';
    let source = card?.querySelector(quiz ? '.lx-medal' : '.card-top') || link;
    if (source.getBoundingClientRect().bottom < 0) source = link;
    source.style.viewTransitionName = quiz ? 'exam-medal' : 'exam-cover';
    const reset = () => {
      source.style.removeProperty('view-transition-name');
      window.removeEventListener('pageshow',reset);
    };
    window.addEventListener('pageshow',reset,{once:true});
    setTimeout(reset,3500);
  });

  const track = document.getElementById('tqTrack');
  const [toggle,prev,next] = document.querySelectorAll('.testimonials button');
  const cards = Array.from(track.children);
  for (const card of cards) {
    const slot = document.createElement('div');
    slot.className = 'review-slot';
    card.replaceWith(slot);
    slot.append(card);
  }
  let timer, visible = false, paused = false, direction = 1, hovering = false;
  function sync() {
    const left = track.scrollLeft;
    const width = track.clientWidth;
    const step = track.children[1].offsetLeft - track.children[0].offsetLeft;
    const cardWidth = track.firstElementChild.offsetWidth;
    prev.disabled = left <= 1;
    next.disabled = left + width >= track.scrollWidth - 1;
    cards.forEach((card,i) => {
      const offset = (i*step + cardWidth/2 - left - width/2) / step;
      const side = Math.max(-1,Math.min(1,offset));
      card.style.setProperty('--angle',-side*8+'deg');
      card.style.setProperty('--depth',Math.abs(side));
    });
  }
  function advance(dir) {
    const step = track.children[1].offsetLeft - track.children[0].offsetLeft;
    track.scrollBy({left:step*dir,behavior:still() ? 'instant' : 'smooth'});
  }
  function queue() {
    clearTimeout(timer);
    toggle.hidden = still();
    if (still() || !visible || document.hidden || paused || hovering) return;
    timer = setTimeout(() => {
      if (next.disabled) direction = -1;
      if (prev.disabled) direction = 1;
      advance(direction);
      queue();
    },7200);
  }
  function pause(value) {
    paused = value;
    toggle.setAttribute('aria-label',paused ? 'Play reviews' : 'Pause reviews');
    toggle.querySelector('path').setAttribute('d',paused ? 'M6 4v16l13-8Z' : 'M6 4h4v16H6zm8 0h4v16h-4z');
    queue();
  }
  toggle.onclick = () => pause(!paused);
  prev.onclick = () => { pause(true); advance(-1); };
  next.onclick = () => { pause(true); advance(1); };
  track.addEventListener('pointerenter',e => {hovering = e.pointerType === 'mouse'; queue();});
  track.addEventListener('pointerleave',() => {hovering = false; queue();});
  track.addEventListener('pointerdown',() => pause(true));
  track.addEventListener('focusin',() => pause(true));
  track.addEventListener('scroll',sync,{passive:true});
  new ResizeObserver(sync).observe(track);
  new IntersectionObserver(([entry]) => {visible = entry.intersectionRatio >= .45; queue();},{threshold:.45}).observe(track);
  document.addEventListener('visibilitychange',queue);
  reduced.addEventListener('change',queue);
  new MutationObserver(queue).observe(root,{attributes:true,attributeFilter:['class']});
})();
