const storageKey = "barberia-noir-mode";
const root = document.documentElement;
const body = document.body;
const siteHeader = document.querySelector("#site-header");
const menuToggle = document.querySelector(".menu-toggle");
const navGroup = document.querySelector(".nav-group");
const modeToggle = document.querySelector("[data-mode-toggle]");
const modeLabel = document.querySelector("[data-mode-label]");
const modeHint = document.querySelector("[data-mode-hint]");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const mobileViewport = window.matchMedia("(max-width: 900px)");
const compactViewport = window.matchMedia("(max-width: 640px)");

const shouldReduceMotion = () => prefersReducedMotion.matches;
const isMobileViewport = () => mobileViewport.matches;

const addMediaChangeListener = (query, handler) => {
  if ("addEventListener" in query) {
    query.addEventListener("change", handler);
    return;
  }

  query.addListener(handler);
};

const readStoredMode = () => {
  try {
    return localStorage.getItem(storageKey);
  } catch (error) {
    return null;
  }
};

const writeStoredMode = (mode) => {
  try {
    localStorage.setItem(storageKey, mode);
  } catch (error) {
    // Ignore storage failures in local/static environments.
  }
};

const isPerformanceModeActive = () =>
  root.classList.contains("performance-mode") || body.classList.contains("performance-mode");

const setModeClasses = (performance) => {
  root.classList.toggle("performance-mode", performance);
  body.classList.toggle("performance-mode", performance);
};

setModeClasses(readStoredMode() === "performance" || root.classList.contains("performance-mode"));

const syncHeader = () => {
  if (!siteHeader) return;
  siteHeader.classList.toggle("is-compact", window.scrollY > 24);
};

const toggleMenu = () => {
  if (!menuToggle || !navGroup) return;

  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  navGroup.classList.toggle("is-open", !isExpanded);
};

const closeMenu = () => {
  if (!menuToggle || !navGroup) return;
  menuToggle.setAttribute("aria-expanded", "false");
  navGroup.classList.remove("is-open");
};

const getHeaderOffset = () => {
  if (!siteHeader) return 0;
  return siteHeader.getBoundingClientRect().height;
};

const syncModeToggle = (performance) => {
  if (!modeToggle || !modeLabel || !modeHint) return;

  modeToggle.setAttribute("aria-pressed", String(performance));
  modeLabel.textContent = compactViewport.matches
    ? performance
      ? "Ligero"
      : "Premium"
    : performance
      ? "Modo Rendimiento"
      : "Modo Premium";
  modeHint.textContent = performance ? "Vista optimizada" : "Vista completa";
};

// Smooth anchor scroll adjusted for the sticky header height.
const setupSmoothScroll = () => {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    const href = link.getAttribute("href");
    if (!href || href === "#") return;

    const target = document.querySelector(href);
    if (!target) return;

    link.addEventListener("click", (event) => {
      event.preventDefault();
      closeMenu();

      const top = Math.max(
        0,
        target.getBoundingClientRect().top + window.scrollY - getHeaderOffset() - 18
      );

      window.scrollTo({
        top,
        behavior: shouldReduceMotion() || isPerformanceModeActive() ? "auto" : "smooth",
      });

      if (window.location.hash !== href) {
        try {
          window.history.pushState(null, "", href);
        } catch (error) {
          window.location.hash = href;
        }
      }
    });
  });
};

// Reveal key sections once they enter the viewport.
const setupReveal = () => {
  const selectors = [
    ".section-heading",
    ".intro-card",
    ".service-card",
    ".impact-banner",
    ".gallery-card",
    ".contact-card",
    ".footer-top > *",
    ".footer-bottom",
  ];

  const targets = [...document.querySelectorAll(selectors.join(","))];
  if (!targets.length) {
    return { setPerformanceMode() {} };
  }

  targets.forEach((element, index) => {
    element.classList.add("reveal-on-scroll");
    element.style.setProperty("--reveal-delay", `${(index % 4) * 90}ms`);
  });

  let observer = null;

  const disconnect = () => {
    if (!observer) return;
    observer.disconnect();
    observer = null;
  };

  const showAll = () => {
    targets.forEach((target) => target.classList.add("is-visible"));
  };

  const observePending = () => {
    disconnect();

    if (
      shouldReduceMotion() ||
      isPerformanceModeActive() ||
      isMobileViewport() ||
      !("IntersectionObserver" in window)
    ) {
      showAll();
      return;
    }

    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          entry.target.dataset.revealed = "true";
          observer?.unobserve(entry.target);
        });
      },
      {
        threshold: 0.14,
        rootMargin: "0px 0px -12% 0px",
      }
    );

    targets.forEach((target) => {
      const alreadyRevealed = target.dataset.revealed === "true";
      const inView = target.getBoundingClientRect().top < window.innerHeight * 0.88;

      if (alreadyRevealed || inView) {
        target.classList.add("is-visible");
        if (inView) {
          target.dataset.revealed = "true";
        }
        return;
      }

      target.classList.remove("is-visible");
      observer.observe(target);
    });
  };

  observePending();

  return {
    setPerformanceMode() {
      observePending();
    },
  };
};

// Lightweight hero carousel with autoplay, manual controls and performance-mode support.
const setupHeroCarousel = () => {
  const carouselRoot = document.querySelector("[data-carousel]");
  if (!carouselRoot) {
    return { setPerformanceMode() {} };
  }

  const slides = [...carouselRoot.querySelectorAll("[data-carousel-slide]")];
  const dots = [...carouselRoot.querySelectorAll("[data-carousel-dot]")];
  const prevButton = carouselRoot.querySelector("[data-carousel-prev]");
  const nextButton = carouselRoot.querySelector("[data-carousel-next]");
  const currentLabel = carouselRoot.querySelector("[data-carousel-current]");
  const totalLabel = carouselRoot.querySelector("[data-carousel-total]");
  const totalSlides = slides.length;
  let activeIndex = Math.max(
    0,
    slides.findIndex((slide) => slide.classList.contains("is-active"))
  );
  let timerId = null;

  const updateCarousel = (nextIndex) => {
    activeIndex = (nextIndex + totalSlides) % totalSlides;

    slides.forEach((slide, index) => {
      const isActive = index === activeIndex;
      slide.classList.toggle("is-active", isActive);
      slide.setAttribute("aria-hidden", String(!isActive));
    });

    dots.forEach((dot, index) => {
      const isActive = index === activeIndex;
      dot.classList.toggle("is-active", isActive);
      dot.setAttribute("aria-pressed", String(isActive));
    });

    if (currentLabel) {
      currentLabel.textContent = String(activeIndex + 1).padStart(2, "0");
    }

    if (totalLabel) {
      totalLabel.textContent = String(totalSlides).padStart(2, "0");
    }

    carouselRoot.style.setProperty("--carousel-progress", `${(activeIndex + 1) / totalSlides}`);
  };

  const stopAutoplay = () => {
    if (!timerId) return;
    window.clearInterval(timerId);
    timerId = null;
  };

  const startAutoplay = () => {
    if (
      shouldReduceMotion() ||
      isPerformanceModeActive() ||
      isMobileViewport() ||
      totalSlides < 2
    ) {
      return;
    }
    stopAutoplay();
    timerId = window.setInterval(() => {
      updateCarousel(activeIndex + 1);
    }, 9800);
  };

  const refreshAutoplay = () => {
    stopAutoplay();
    startAutoplay();
  };

  prevButton?.addEventListener("click", () => {
    updateCarousel(activeIndex - 1);
    refreshAutoplay();
  });

  nextButton?.addEventListener("click", () => {
    updateCarousel(activeIndex + 1);
    refreshAutoplay();
  });

  dots.forEach((dot, index) => {
    dot.addEventListener("click", () => {
      updateCarousel(index);
      refreshAutoplay();
    });
  });

  carouselRoot.addEventListener("mouseenter", stopAutoplay);
  carouselRoot.addEventListener("mouseleave", startAutoplay);
  carouselRoot.addEventListener("focusin", stopAutoplay);
  carouselRoot.addEventListener("focusout", (event) => {
    if (carouselRoot.contains(event.relatedTarget)) return;
    startAutoplay();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAutoplay();
      return;
    }
    startAutoplay();
  });

  updateCarousel(activeIndex);
  startAutoplay();

  return {
    setPerformanceMode() {
      refreshAutoplay();
    },
  };
};

// Very subtle parallax for decorative glass layers only.
const setupParallax = () => {
  const nodes = [...document.querySelectorAll("[data-parallax]")];
  if (!nodes.length) {
    return { setPerformanceMode() {} };
  }

  let enabled = false;
  let ticking = false;

  const resetNodes = () => {
    nodes.forEach((node) => {
      node.style.setProperty("--parallax-x", "0px");
      node.style.setProperty("--parallax-y", "0px");
    });
  };

  const updateParallax = () => {
    const scrollY = window.scrollY;

    nodes.forEach((node) => {
      const factorY = Number(node.dataset.parallax || 0);
      const factorX = Number(node.dataset.parallaxX || 0);
      const offsetY = Math.max(-36, Math.min(36, scrollY * factorY * 0.35));
      const offsetX = Math.max(-18, Math.min(18, scrollY * factorX * 0.35));

      node.style.setProperty("--parallax-y", `${offsetY}px`);
      node.style.setProperty("--parallax-x", `${offsetX}px`);
    });

    ticking = false;
  };

  const requestTick = () => {
    if (ticking) return;
    window.requestAnimationFrame(updateParallax);
    ticking = true;
  };

  const enable = () => {
    if (enabled || shouldReduceMotion() || isPerformanceModeActive() || isMobileViewport()) {
      resetNodes();
      return;
    }

    updateParallax();
    window.addEventListener("scroll", requestTick, { passive: true });
    enabled = true;
  };

  const disable = () => {
    if (enabled) {
      window.removeEventListener("scroll", requestTick);
      enabled = false;
    }
    resetNodes();
  };

  enable();

  return {
    setPerformanceMode() {
      if (isPerformanceModeActive() || shouldReduceMotion() || isMobileViewport()) {
        disable();
        return;
      }
      enable();
    },
  };
};

const revealController = setupReveal();
const carouselController = setupHeroCarousel();
const parallaxController = setupParallax();
const featureControllers = [revealController, carouselController, parallaxController];

const applyModeState = (performance, persist = true) => {
  setModeClasses(performance);
  syncModeToggle(performance);

  if (persist) {
    writeStoredMode(performance ? "performance" : "premium");
  }

  featureControllers.forEach((controller) => {
    controller?.setPerformanceMode?.(performance);
  });
};

window.addEventListener("scroll", syncHeader, { passive: true });
window.addEventListener("load", syncHeader);

menuToggle?.addEventListener("click", toggleMenu);

modeToggle?.addEventListener("click", () => {
  applyModeState(!isPerformanceModeActive());
});

navGroup?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", closeMenu);
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 900) {
    closeMenu();
  }
});

const handleViewportChange = () => {
  syncModeToggle(isPerformanceModeActive());
  featureControllers.forEach((controller) => {
    controller?.setPerformanceMode?.(isPerformanceModeActive());
  });
};

addMediaChangeListener(mobileViewport, handleViewportChange);
addMediaChangeListener(compactViewport, handleViewportChange);
addMediaChangeListener(prefersReducedMotion, handleViewportChange);

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMenu();
  }
});

setupSmoothScroll();
applyModeState(isPerformanceModeActive(), false);
