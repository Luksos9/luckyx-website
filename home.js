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
  const normal = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const labels = new Map(JSON.parse(document.getElementById('lx-exams').textContent));
  function filter() {
    const term = normal(input.value);
    let count = 0;
    for (const row of list.children) {
      row.hidden = !row.dataset.search.includes(term);
      if (!row.hidden) count++;
    }
    picker.querySelector('.picker-empty').hidden = count > 0;
    list.scrollTop = 0;
  }
  function populate() {
    for (const [slug, code] of labels) {
      const course = courses.find(c => c.slug === slug);
      const row = document.createElement('div');
      row.dataset.search = normal([code,course.title,slug,course.desc,course.code].join(' '));
      const info = document.createElement('strong');
      info.textContent = course.title;
      const note = document.createElement('small');
      note.textContent = code + ' · ' + course.q + ' questions';
      info.append(note);
      const trial = document.createElement('a');
      trial.textContent = 'Try 5 free';
      trial.href = '/courses/' + slug + '.html#free-quiz';
      trial.setAttribute('aria-label','Try 5 free ' + code + ' questions');
      trial.dataset.trackPlacement = 'exam-picker';
      const price = document.createElement('a');
      price.textContent = 'Udemy ↗';
      price.href = course.ref;
      price.target = '_blank';
      price.rel = 'sponsored noopener';
      price.dataset.trackPlacement = 'exam-picker';
      price.setAttribute('aria-label','See ' + code + ' price on Udemy');
      row.append(info,trial,price);
      list.append(row);
    }
  }
  for (const trigger of document.querySelectorAll('[data-picker]')) {
    trigger.addEventListener('click', event => {
      if (!picker.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!list.childElementCount) populate();
      event.preventDefault();
      input.value = '';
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
    if (event.key === 'Enter') list.querySelector('div:not([hidden]) a')?.click();
  });
  picker.querySelector('button').onclick = () => picker.close();
  picker.addEventListener('click', e => {
    if (e.target !== picker) return;
    const box = picker.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) picker.close();
  });
})();
