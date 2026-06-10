const canvas = document.getElementById("particle-field");
const ctx = canvas.getContext("2d");

let width = 0;
let height = 0;
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
let particles = [];
let pointer = { x: 0, y: 0, active: false };

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * pixelRatio);
  canvas.height = Math.floor(height * pixelRatio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  createParticles();
}

function createParticles() {
  const count = Math.min(120, Math.max(54, Math.floor((width * height) / 18000)));
  particles = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.28,
    vy: (Math.random() - 0.5) * 0.28,
    size: Math.random() * 1.8 + 0.4,
    pulse: Math.random() * Math.PI * 2
  }));
}

function drawFrame(time) {
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = "lighter";

  for (const particle of particles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.pulse += 0.018;

    if (particle.x < -20) particle.x = width + 20;
    if (particle.x > width + 20) particle.x = -20;
    if (particle.y < -20) particle.y = height + 20;
    if (particle.y > height + 20) particle.y = -20;

    const alpha = 0.22 + Math.sin(particle.pulse + time * 0.0008) * 0.16;
    const glow = ctx.createRadialGradient(
      particle.x,
      particle.y,
      0,
      particle.x,
      particle.y,
      particle.size * 8
    );
    glow.addColorStop(0, `rgba(101, 233, 255, ${alpha})`);
    glow.addColorStop(0.45, `rgba(29, 141, 255, ${alpha * 0.36})`);
    glow.addColorStop(1, "rgba(101, 233, 255, 0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * 8, 0, Math.PI * 2);
    ctx.fill();
  }

  drawConnections();
  requestAnimationFrame(drawFrame);
}

function drawConnections() {
  const maxDistance = width < 700 ? 94 : 128;
  ctx.lineWidth = 0.7;

  for (let i = 0; i < particles.length; i += 1) {
    for (let j = i + 1; j < particles.length; j += 1) {
      const first = particles[i];
      const second = particles[j];
      const dx = first.x - second.x;
      const dy = first.y - second.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < maxDistance) {
        const alpha = (1 - distance / maxDistance) * 0.11;
        ctx.strokeStyle = `rgba(101, 233, 255, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(first.x, first.y);
        ctx.lineTo(second.x, second.y);
        ctx.stroke();
      }
    }

    if (pointer.active) {
      const particle = particles[i];
      const dx = particle.x - pointer.x;
      const dy = particle.y - pointer.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < 160) {
        ctx.strokeStyle = `rgba(255, 79, 216, ${(1 - distance / 160) * 0.18})`;
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(pointer.x, pointer.y);
        ctx.stroke();
      }
    }
  }
}

window.addEventListener("resize", resizeCanvas);
window.addEventListener("pointermove", (event) => {
  pointer = { x: event.clientX, y: event.clientY, active: true };
});
window.addEventListener("pointerleave", () => {
  pointer.active = false;
});

resizeCanvas();
requestAnimationFrame(drawFrame);

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function createDynamicChrome() {
  const progress = document.createElement("div");
  progress.className = "scroll-progress";
  document.body.appendChild(progress);

  const glow = document.createElement("div");
  glow.className = "cursor-glow";
  document.body.appendChild(glow);

  const sections = Array.from(document.querySelectorAll("section[id]"));
  const hud = document.createElement("div");
  hud.className = "section-hud";
  hud.setAttribute("aria-label", "Section navigation");

  for (const section of sections) {
    const title = section.querySelector("h2")?.textContent?.trim() || section.id;
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", title);
    button.dataset.target = section.id;
    button.addEventListener("click", () => section.scrollIntoView({ behavior: "smooth", block: "start" }));
    hud.appendChild(button);
  }

  document.body.appendChild(hud);

  const updateProgress = () => {
    const scrollMax = document.documentElement.scrollHeight - window.innerHeight;
    const amount = scrollMax > 0 ? window.scrollY / scrollMax : 0;
    progress.style.transform = `scaleX(${Math.min(1, Math.max(0, amount))})`;
  };

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  if (!prefersReducedMotion) {
    window.addEventListener(
      "pointermove",
      (event) => {
        glow.style.opacity = "1";
        glow.style.left = `${event.clientX}px`;
        glow.style.top = `${event.clientY}px`;
      },
      { passive: true }
    );

    window.addEventListener("pointerleave", () => {
      glow.style.opacity = "0";
    });
  }

  return { sections, hud };
}

function setupRevealAnimation() {
  const targets = [
    ...document.querySelectorAll(".section-heading"),
    ...document.querySelectorAll(".project-card"),
    ...document.querySelectorAll(".media-card"),
    ...document.querySelectorAll(".contact-section")
  ];

  targets.forEach((target, index) => {
    target.classList.add("reveal");
    target.style.setProperty("--reveal-index", String(index % 6));
  });

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    targets.forEach((target) => target.classList.add("is-visible"));
    return;
  }

  let pendingTargets = [...targets];
  let revealTicking = false;

  const revealInView = () => {
    revealTicking = false;
    const viewportHeight = window.innerHeight;
    const nearBottom = window.scrollY + viewportHeight > document.documentElement.scrollHeight - 160;
    pendingTargets = pendingTargets.filter((target) => {
      const rect = target.getBoundingClientRect();
      const inView = nearBottom || (rect.top < viewportHeight * 0.92 && rect.bottom > viewportHeight * 0.05);
      if (inView) {
        target.classList.add("is-visible");
      }
      return !inView;
    });

    if (pendingTargets.length === 0) {
      window.removeEventListener("scroll", scheduleReveal);
      window.removeEventListener("resize", scheduleReveal);
    }
  };

  const scheduleReveal = () => {
    if (!revealTicking) {
      revealTicking = true;
      requestAnimationFrame(revealInView);
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px 14% 0px", threshold: 0.01 }
  );

  targets.forEach((target) => observer.observe(target));
  window.addEventListener("scroll", scheduleReveal, { passive: true });
  window.addEventListener("resize", scheduleReveal);
  scheduleReveal();

  window.setTimeout(() => {
    pendingTargets.forEach((target) => target.classList.add("is-visible"));
    pendingTargets = [];
    window.removeEventListener("scroll", scheduleReveal);
    window.removeEventListener("resize", scheduleReveal);
  }, 2600);
}

function setupActiveNavigation(sections, hud) {
  const navLinks = Array.from(document.querySelectorAll(".nav-links a"));
  const hudButtons = Array.from(hud.querySelectorAll("button"));

  if (sections.length === 0) {
    return;
  }

  const setActive = (id) => {
    navLinks.forEach((link) => link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`));
    hudButtons.forEach((button) => button.classList.toggle("is-active", button.dataset.target === id));
  };

  if (!("IntersectionObserver" in window)) {
    setActive(sections[0]?.id || "");
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (visible) {
        setActive(visible.target.id);
      }
    },
    { rootMargin: "-28% 0px -54% 0px", threshold: [0.12, 0.35, 0.6] }
  );

  sections.forEach((section) => observer.observe(section));
}

function setupTiltCards() {
  if (prefersReducedMotion || window.matchMedia("(pointer: coarse)").matches) {
    return;
  }

  const cards = document.querySelectorAll(".project-card, .media-card");

  cards.forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      card.style.setProperty("--tilt-x", `${(-y * 4).toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${(x * 5).toFixed(2)}deg`);
    });

    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
    });
  });
}

function setupVideoBehavior() {
  const videos = Array.from(document.querySelectorAll("video"));

  videos.forEach((video) => {
    video.addEventListener("play", () => {
      videos.forEach((other) => {
        if (other !== video) {
          other.pause();
        }
      });
    });
  });
}

function initDynamicPortfolio() {
  const { sections, hud } = createDynamicChrome();
  setupRevealAnimation();
  setupActiveNavigation(sections, hud);
  setupTiltCards();
  setupVideoBehavior();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initDynamicPortfolio);
} else {
  initDynamicPortfolio();
}
