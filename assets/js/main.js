(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* hero entrance, once on load */
  $$("[data-hero]").forEach((el, i) => el.style.setProperty("--n", i));
  requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("loaded")));

  /* split headings into words for the rise-in */
  $$("[data-split]").forEach(h => {
    let i = 0;
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(part); return; }
            const w = document.createElement("span"); w.className = "w";
            const s = document.createElement("span"); s.textContent = part; s.style.setProperty("--i", i++);
            w.append(s); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
      });
    };
    walk(h);
  });

  /* smooth scroll (Lenis) */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, easing: t => 1 - Math.pow(1 - t, 4), smoothWheel: true });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
    const id = a.getAttribute("href");
    const target = id === "#" ? null : $(id);
    if (!target) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { offset: -70 });
    else target.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    history.replaceState(null, "", id);
  }));

  /* reveals: stagger siblings */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const sibs = $$(":scope > [data-rv]", el.parentElement);
      const idx = sibs.indexOf(el);
      if (idx > 0) el.style.setProperty("--rd", Math.min(idx, 6) * 0.08 + "s");
      el.classList.add("in");
      io.unobserve(el);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
  let pending = $$("[data-rv],[data-split],[data-wipe]");
  pending.forEach(el => io.observe(el));
  /* safety net for fast flings: anything already passed gets revealed too */
  const sweep = () => {
    if (!pending.length) return;
    const limit = innerHeight * 0.92;
    pending = pending.filter(el => {
      if (el.classList.contains("in")) return false;
      if (el.getBoundingClientRect().top < limit) { el.classList.add("in"); io.unobserve(el); return false; }
      return true;
    });
  };

  /* counters */
  const cio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, to = parseFloat(el.dataset.count), dec = +el.dataset.dec || 0;
      cio.unobserve(el);
      if (reduce) return;
      const t0 = performance.now(), dur = 1800, fmt = v => el.hasAttribute("data-sep") ? Math.round(v).toLocaleString("en-US") : v.toFixed(dec);
      const tick = t => {
        const p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 4);
        el.textContent = fmt(to * k);
        if (p < 1) requestAnimationFrame(tick);
      };
      el.textContent = fmt(0);
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach(el => cio.observe(el));

  /* header: hide on the way down, show on the way up; progress; active link */
  const hdr = $("#hdr"), progress = $("#progress"), steps = $("#steps");
  const links = $$(".nav a"), pill = $("#navPill");
  const sections = links.map(a => $(a.getAttribute("href"))).filter(Boolean);
  let lastY = scrollY, active = null;
  const movePill = a => {
    if (!pill) return;
    if (!a) { pill.style.opacity = 0; return; }
    pill.style.opacity = 1;
    pill.style.width = a.offsetWidth + "px";
    pill.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  const onScroll = () => {
    sweep();
    const y = scrollY, max = root.scrollHeight - innerHeight;
    progress.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : 0);
    hdr.classList.toggle("scrolled", y > 20);
    if (!$("#nav").classList.contains("open")) hdr.classList.toggle("hide", y > lastY && y > 400);
    lastY = y;
    let cur = null;
    sections.forEach(s => { if (s.offsetTop <= y + innerHeight * 0.4) cur = s; });
    const a = cur ? links.find(l => l.getAttribute("href") === "#" + cur.id) : null;
    if (a !== active) {
      links.forEach(l => l.classList.toggle("on", l === a));
      active = a;
      movePill(a);
    }
    if (steps) {
      const r = steps.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.7 - r.top) / r.height));
      steps.style.setProperty("--p", p.toFixed(3));
    }
  };
  if (lenis) lenis.on("scroll", onScroll); else addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => movePill(active));
  onScroll();
  links.forEach(a => {
    a.addEventListener("mouseenter", () => movePill(a));
    a.addEventListener("mouseleave", () => movePill(active));
  });

  /* mobile menu */
  const burger = $("#burger"), nav = $("#nav");
  const scrim = document.createElement("div");
  scrim.className = "scrim";
  document.body.appendChild(scrim);
  scrim.addEventListener("click", () => setMenu(false));
  const setMenu = open => {
    nav.classList.toggle("open", open);
    scrim.classList.toggle("on", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  burger.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
  links.forEach(a => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });

  if (fine && !reduce) {
    /* hero art follows the pointer a little */
    const art = $("#heroArt");
    $(".hero").addEventListener("pointermove", e => {
      art.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
      art.style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3));
    });

    /* custom cursor */
    const cur = $("#cursor");
    let x = -100, y = -100, cx = -100, cy = -100;
    addEventListener("pointermove", e => { x = e.clientX; y = e.clientY; cur.classList.add("on"); });
    document.addEventListener("pointerleave", () => cur.classList.remove("on"));
    const loop = () => {
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      cur.style.transform = `translate(${cx}px,${cy}px)`;
      requestAnimationFrame(loop);
    };
    loop();
    $$("[data-cursor]").forEach(el => {
      el.addEventListener("mouseenter", () => cur.classList.add("view"));
      el.addEventListener("mouseleave", () => cur.classList.remove("view"));
    });
    $$("a:not([data-cursor]),button").forEach(el => {
      el.addEventListener("mouseenter", () => cur.classList.add("link"));
      el.addEventListener("mouseleave", () => cur.classList.remove("link"));
    });

    /* magnetic buttons */
    $$(".magnetic").forEach(el => {
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${dx * 0.18}px,${dy * 0.25}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transition = "transform .6s cubic-bezier(.16,1,.3,1)";
        el.style.transform = "";
        setTimeout(() => (el.style.transition = ""), 600);
      });
    });

    /* service spotlight */
    $$(".svc").forEach(c => c.addEventListener("pointermove", e => {
      const r = c.getBoundingClientRect();
      c.style.setProperty("--x", e.clientX - r.left + "px");
      c.style.setProperty("--y", e.clientY - r.top + "px");
    }));
  }

  /* quiet starfield in the hero */
  const cv = $("#stars");
  if (cv && !reduce) {
    const ctx = cv.getContext("2d");
    let w, h, pts = [], running = true;
    const resize = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pts = Array.from({ length: Math.round((w * h) / 14000) }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.1 + 0.3, s: Math.random() * 0.15 + 0.03, a: Math.random() * 0.5 + 0.15
      }));
    };
    const draw = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#cfe6ff";
      for (const p of pts) {
        p.y -= p.s;
        if (p.y < -2) { p.y = h + 2; p.x = Math.random() * w; }
        ctx.globalAlpha = p.a;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame(draw);
    };
    resize(); draw();
    addEventListener("resize", resize);
    new IntersectionObserver(([e]) => {
      const was = running; running = e.isIntersecting;
      if (running && !was) draw();
    }).observe(cv);
  }

  /* testimonial marquee pause */
  const tqBtn = $("#tqPause"), tqRows = $(".tq-rows");
  if (tqBtn && tqRows) tqBtn.addEventListener("click", () => {
    const p = tqRows.classList.toggle("paused");
    tqBtn.setAttribute("aria-pressed", p);
    tqBtn.setAttribute("aria-label", p ? "Play testimonials" : "Pause testimonials");
  });

  /* testimonial slider (manual + slow auto, pauses on hover) */
  const slides = $$("#tSlides .t-slide");
  if (slides.length) {
    let i = 0, timer;
    const show = n => { slides[i].classList.remove("on"); i = (n + slides.length) % slides.length; slides[i].classList.add("on"); };
    const auto = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => show(i + 1), 7000); };
    $("#tPrev").addEventListener("click", () => { show(i - 1); auto(); });
    $("#tNext").addEventListener("click", () => { show(i + 1); auto(); });
    const card = $(".t-card");
    card.addEventListener("mouseenter", () => clearInterval(timer));
    card.addEventListener("mouseleave", auto);
    auto();
  }

  /* light ribbons behind the bands */
  $$("[data-ribbons]").forEach(cv => {
    const ctx = cv.getContext("2d"), thin = cv.dataset.ribbons === "thin";
    let w, h, t = 0, run = false;
    const size = () => { const d = Math.min(devicePixelRatio, 2); w = cv.offsetWidth; h = cv.offsetHeight; cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    const lines = thin ? 14 : 22;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let k = 0; k < lines; k++) {
        const f = k / lines, warm = k % 7 === 0;
        ctx.strokeStyle = warm ? "rgba(255,255,255," + (0.18 - f * 0.08) + ")" : "rgba(" + (40 + f * 30 | 0) + "," + (150 + f * 60 | 0) + ",255," + (0.32 - f * 0.22) + ")";
        ctx.lineWidth = warm ? 1.4 : 1;
        ctx.beginPath();
        for (let x = -20; x <= w + 20; x += 16) {
          const y = h * (0.92 - x / w * 0.62) + Math.sin(x * 0.004 + t + k * 0.32) * (30 + k * 3) + (k - lines / 2) * 6;
          x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      if (!reduce) t += 0.004;
      if (run && !reduce) requestAnimationFrame(draw);
    };
    size(); draw();
    addEventListener("resize", () => { size(); draw(); });
    new IntersectionObserver(([e]) => { const was = run; run = e.isIntersecting; if (run && !was) draw(); }).observe(cv);
  });

  $("#yr").textContent = new Date().getFullYear();
})();
