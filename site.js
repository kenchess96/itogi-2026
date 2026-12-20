(function () {
  "use strict";

  var SLIDE_W = 1280;
  var SLIDE_H = 720;
  var TOTAL = 15;

  var stage = document.getElementById("stage");
  var wrap = document.getElementById("slidesWrap");
  var slides = Array.prototype.slice.call(document.querySelectorAll(".slide"));
  var prevBtn = document.getElementById("prevBtn");
  var nextBtn = document.getElementById("nextBtn");
  var dotsWrap = document.getElementById("dots");
  var currentEl = document.getElementById("currentSlide");
  var live = document.getElementById("live");
  var fullscreenBtn = document.getElementById("fullscreenBtn");
  var brandLink = document.querySelector(".brand");

  if (!stage || !wrap || !slides.length) {
    return;
  }

  var count = slides.length || TOTAL;
  var current = 0;
  var dots = [];

  // ---------- helpers ----------
  function pad(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function parseHash() {
    var match = location.hash.match(/^#slide-(\d+)$/);
    if (!match) {
      return null;
    }
    var n = parseInt(match[1], 10);
    if (!isFinite(n) || n < 1 || n > count) {
      return null;
    }
    return n - 1;
  }

  function writeHash() {
    try {
      history.replaceState(null, "", "#slide-" + (current + 1));
    } catch (error) {
      // file:// in some browsers can reject history updates. Hash still works on navigation.
      location.hash = "#slide-" + (current + 1);
    }
  }

  function announce() {
    if (live) {
      live.textContent = "Слайд " + (current + 1) + " из " + count;
    }
  }

  // ---------- fit the fixed 1280x720 slide into the stage ----------
  var fitFrame = 0;

  function fitNow() {
    fitFrame = 0;
    var rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return;
    }
    var compact = rect.width < 640 || rect.height < 500;
    var padX = rect.width < 560 ? 10 : compact ? 16 : 28;
    var padY = rect.height < 430 ? 4 : compact ? 8 : 14;
    var availableW = Math.max(160, rect.width - padX * 2);
    var availableH = Math.max(90, rect.height - padY * 2);
    var scale = Math.min(availableW / SLIDE_W, availableH / SLIDE_H);
    wrap.style.transform = "translate(-50%, -50%) scale(" + scale.toFixed(5) + ")";
  }

  function fit() {
    if (fitFrame) {
      return;
    }
    fitFrame = requestAnimationFrame(fitNow);
  }

  // ---------- slide navigation ----------
  function show(index, options) {
    options = options || {};
    var next = Math.max(0, Math.min(count - 1, index));
    if (next === current && options.initial !== true) {
      // Still refresh UI state, e.g. when a hash link points at the same slide.
    }
    current = next;

    slides.forEach(function (slide, i) {
      var active = i === current;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      if ("inert" in slide) {
        slide.inert = !active;
      }
    });

    dots.forEach(function (dot, i) {
      var active = i === current;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-current", active ? "true" : "false");
    });

    if (currentEl) {
      currentEl.textContent = pad(current + 1);
    }
    if (prevBtn) {
      prevBtn.disabled = current === 0;
    }
    if (nextBtn) {
      nextBtn.disabled = current === count - 1;
    }

    if (options.updateHash !== false) {
      writeHash();
    }
    announce();
  }

  function go(delta) {
    if (current + delta < 0 || current + delta >= count) {
      return;
    }
    show(current + delta);
  }

  // Build the dot navigation from the actual slides.
  if (dotsWrap) {
    slides.forEach(function (_slide, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "dot";
      dot.setAttribute("aria-label", "Слайд " + (i + 1));
      dot.setAttribute("title", "Слайд " + (i + 1));
      dot.addEventListener("click", function () {
        show(i);
      });
      dotsWrap.appendChild(dot);
      dots.push(dot);
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      go(-1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      go(1);
    });
  }

  window.addEventListener("keydown", function (event) {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    var key = event.key;
    if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown" || key === " ") {
      if (key === " " && event.target && event.target.closest && event.target.closest("button, a, input, textarea, select")) {
        return;
      }
      event.preventDefault();
      go(1);
    } else if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") {
      event.preventDefault();
      go(-1);
    } else if (key === "Home") {
      event.preventDefault();
      show(0);
    } else if (key === "End") {
      event.preventDefault();
      show(count - 1);
    }
  });

  window.addEventListener("hashchange", function () {
    var index = parseHash();
    if (index !== null && index !== current) {
      show(index, { updateHash: false });
    }
  });

  // Brand/logo returns to the cover.
  if (brandLink) {
    brandLink.addEventListener("click", function (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      show(0);
    });
  }

  // ---------- touch swipe ----------
  var touchStartX = 0;
  var touchStartY = 0;
  var touchTracking = false;

  stage.addEventListener(
    "touchstart",
    function (event) {
      if (event.touches.length !== 1) {
        touchTracking = false;
        return;
      }
      touchTracking = true;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchend",
    function (event) {
      if (!touchTracking || !event.changedTouches.length) {
        return;
      }
      touchTracking = false;
      var dx = event.changedTouches[0].clientX - touchStartX;
      var dy = event.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        go(dx < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  // ---------- fullscreen ----------
  function syncFullscreenUi() {
    var active = Boolean(document.fullscreenElement);
    document.documentElement.classList.toggle("is-fullscreen", active);
    if (fullscreenBtn) {
      fullscreenBtn.setAttribute("aria-label", active ? "Выйти из полноэкранного режима" : "Открыть на весь экран");
      fullscreenBtn.setAttribute("title", active ? "Выйти из полноэкранного режима" : "На весь экран");
    }
    fit();
  }

  if (fullscreenBtn) {
    fullscreenBtn.addEventListener("click", function () {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      } else if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(function () {});
      }
    });
    document.addEventListener("fullscreenchange", syncFullscreenUi);
    syncFullscreenUi();
  }

  // ---------- layout ----------
  if ("ResizeObserver" in window) {
    new ResizeObserver(fit).observe(stage);
  }
  window.addEventListener("resize", fit);
  window.addEventListener("orientationchange", function () {
    window.setTimeout(fit, 180);
  });
  window.addEventListener("load", fit);

  // ---------- start ----------
  var initial = parseHash();
  show(initial === null ? 0 : initial, { initial: true, updateHash: false });
  fitNow();
})();
