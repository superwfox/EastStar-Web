const projectionSources = new WeakMap();

function drawProjection(source, width, height, upwards) {
  const rowCanvas = document.createElement('canvas');
  rowCanvas.width = width;
  rowCanvas.height = 1;
  const rowContext = rowCanvas.getContext('2d', { willReadFrequently: true });
  if (!rowContext) return null;
  rowContext.imageSmoothingEnabled = false;
  rowContext.drawImage(source, 0, upwards ? 0 : height - 1, width, 1, 0, 0, width, 1);
  const row = rowContext.getImageData(0, 0, width, 1).data;
  if (!row.some((value, index) => index % 4 === 3 && value > 0)) return null;

  const minDepth = 40;
  const maxDepth = 140;
  const groupSize = 5;
  const overlap = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = maxDepth + overlap;
  canvas.style.setProperty('--banner-ratio', width / height);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const output = ctx.createImageData(width, canvas.height);
  const depths = Array.from({ length: Math.ceil(width / groupSize) }, () => minDepth + Math.random() * (maxDepth - minDepth));

  for (let x = 0; x < width; x++) {
    const origin = x * 4;
    const depth = depths[Math.floor(x / groupSize)];
    for (let y = 0; y < canvas.height; y++) {
      const rowIndex = upwards ? canvas.height - 1 - y : y;
      const pixel = (rowIndex * width + x) * 4;
      const fadeY = y - overlap;
      const alpha = fadeY < 0 ? 1 : Math.max(0, 1 - fadeY / (depth - 1));
      output.data[pixel] = row[origin];
      output.data[pixel + 1] = row[origin + 1];
      output.data[pixel + 2] = row[origin + 2];
      output.data[pixel + 3] = Math.round(row[origin + 3] * alpha);
    }
  }
  ctx.putImageData(output, 0, 0);
  return canvas;
}

export function projectBanner(target, source, motion) {
  const previousSource = projectionSources.get(target);
  if (previousSource === source) return;
  projectionSources.set(target, source);
  const video = source instanceof HTMLVideoElement;

  function update() {
    if (projectionSources.get(target) !== source) return;
    const width = source?.naturalWidth ?? source?.videoWidth;
    const height = source?.naturalHeight ?? source?.videoHeight;
    const canvas = width && height ? drawProjection(source, width, height, target.dataset.direction === 'up') : null;
    if (motion.matches) {
      target.replaceChildren(...(canvas ? [canvas] : []));
      target.hidden = !canvas;
      return;
    }
    const previous = target.lastElementChild;
    const fade = { duration: 180, easing: 'ease-in-out', fill: 'both' };
    if (canvas) {
      target.hidden = false;
      target.append(canvas);
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], fade);
    }
    if (previous) {
      const opacity = getComputedStyle(previous).opacity;
      previous.animate([{ opacity }, { opacity: 0 }], fade).onfinish = () => {
        previous.remove();
        if (!target.childElementCount) target.hidden = true;
      };
    } else if (!canvas) target.hidden = true;
  }

  if (video && source.readyState < 2) source.addEventListener('loadeddata', update, { once: true });
  else if (source instanceof HTMLImageElement && !source.complete) source.addEventListener('load', update, { once: true });
  else update();
}

export function startHomeEffects(motion) {
  const install = document.querySelector('.install-scene');
  const installProjection = document.getElementById('install-projection');
  const installTopProjection = document.getElementById('install-top-projection');
  const landscape = install.querySelector('.install-background');
  const canvas = document.getElementById('community-embers');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let installVisible = false;
  let embersVisible = false;
  let scrollFrame = 0;
  let particleFrame = 0;
  let width = 0;
  let height = 0;
  let previousTime = 0;
  let nextBurst = 0;
  let particles = [];
  const colors = ['#D4621A', '#F4AE52', '#AF421B', '#F8C978'];

  function updateParallax() {
    scrollFrame = 0;
    if (!installVisible || motion.matches) return;
    const box = install.getBoundingClientRect();
    const progress = Math.max(-1, Math.min(1, (box.top + box.height / 2 - innerHeight / 2) / ((innerHeight + box.height) / 2)));
    install.style.setProperty('--scene-depth', progress);
    install.style.setProperty('--scene-focus', 1 - Math.abs(progress));
  }

  function requestParallax() {
    if (installVisible && !motion.matches && !scrollFrame) scrollFrame = requestAnimationFrame(updateParallax);
  }

  function addParticle(x, y, vx, vy, size, kind) {
    particles.push({ x, y, vx, vy, size, kind, angle: Math.random(), spin: Math.random() * 5 - 2.5,
      color: colors[Math.floor(Math.random() * colors.length)] });
  }

  function drawParticles(time) {
    particleFrame = 0;
    if (!embersVisible || motion.matches || document.hidden) return;
    const elapsed = previousTime ? Math.min(.04, (time - previousTime) / 1000) : 0;
    previousTime = time;
    if (time >= nextBurst) {
      const x = width * (.06 + Math.random() * .88);
      const vx = Math.random() * 95 - 47.5;
      const vy = -(185 + Math.random() * 174) * Math.sqrt(height / 180);
      addParticle(x, height, vx, vy, 8 + Math.random() * 15, 'ember');
      for (let i = 0; i < 4; i++) {
        addParticle(x + i * 3 - 6, height, vx + (i - 1.5) * 23, vy + i * 21, 2 + Math.random() * 4, 'trail');
      }
      nextBurst = time + 320 + Math.random() * 560;
    }

    ctx.clearRect(0, 0, width, height);
    const impacts = [];
    particles = particles.filter((particle) => {
      particle.vy += elapsed * 480;
      particle.x += elapsed * particle.vx;
      particle.y += elapsed * particle.vy;
      particle.angle += elapsed * particle.spin;
      if (particle.y >= height && particle.vy > 0) {
        if (particle.kind === 'ember') impacts.push(particle.x);
        return false;
      }
      ctx.save();
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.angle);
      ctx.globalAlpha = particle.kind === 'ember' ? .86 : .66;
      ctx.fillStyle = particle.color;
      ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
      ctx.restore();
      return true;
    });
    for (const x of impacts) {
      for (let i = 0; i < 7; i++) {
        addParticle(x, height, (i - 3) * 39, -(31 + Math.random() * 130), 2 + Math.random() * 4, 'splash');
      }
    }
    particleFrame = requestAnimationFrame(drawParticles);
  }

  function updateParticleLoop() {
    if (embersVisible && !motion.matches && !document.hidden) {
      if (!particleFrame) particleFrame = requestAnimationFrame(drawParticles);
    } else {
      cancelAnimationFrame(particleFrame);
      particleFrame = previousTime = nextBurst = 0;
      particles = [];
      ctx.clearRect(0, 0, width, height);
    }
  }

  new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    requestParallax();
  }).observe(canvas);
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === install) installVisible = entry.isIntersecting;
      if (entry.target === canvas) embersVisible = entry.isIntersecting;
      if ((entry.target === installProjection || entry.target === installTopProjection) && entry.isIntersecting) {
        projectBanner(entry.target, landscape, motion);
        observer.unobserve(entry.target);
      }
    }
    requestParallax();
    updateParticleLoop();
  });
  observer.observe(install);
  observer.observe(installProjection);
  observer.observe(installTopProjection);
  observer.observe(canvas);
  addEventListener('scroll', requestParallax, { passive: true });
  document.addEventListener('visibilitychange', updateParticleLoop);
  motion.addEventListener('change', () => {
    if (motion.matches) {
      install.style.removeProperty('--scene-depth');
      install.style.removeProperty('--scene-focus');
    }
    requestParallax();
    updateParticleLoop();
  });
}
