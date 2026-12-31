(() => {
  const $ = (s) => document.querySelector(s),
    root = document.documentElement;
  const get = (k) => {
    try {
      return localStorage.getItem(k) === "true";
    } catch {
      return false;
    }
  };
  const save = (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {}
  };
  const make = (where, cls, html) => {
    const box = document.createElement("div");
    box.dataset.new = "";
    box.className = cls;
    box.innerHTML = html;
    where.append(box);
    return box;
  };
  root.classList.toggle("quiet", get("quiet"));
  const home = $("#home");
  const dock = make(
    home ? $(".hero-image-wrap") : $("#quiz-intro").parentNode,
    "dock",
    '<button aria-pressed="false" class="guide">Mini Fasal</button><button class="effects">Reduce effects</button>',
  );
  const effects = $(".effects");
  effects.ariaPressed = String(get("quiet"));
  effects.onclick = () => {
    const v = root.classList.toggle("quiet");
    save("quiet", v);
    effects.ariaPressed = String(v);
    document.dispatchEvent(new Event("quiet"));
  };
  let guide,
    generation = 0;
  const button = $(".guide");
  function hide() {
    generation++;
    save("mini", false);
    button.ariaPressed = "false";
    guide?.destroy();
    guide = null;
    button.title = "Enable Mini Fasal";
  }
  async function show() {
    if (guide) {
      guide.minimize(false);
      return true;
    }
    const token = ++generation;
    button.ariaPressed = "true";
    try {
      const { prepare } = await import("./mini.js");
      const create = await prepare();
      if (generation !== token) return false;
      if (!create) {
        hide();
        button.hidden = true;
        return false;
      }
      guide = create(dock, hide);
      save("mini", true);
      button.title = "Hide Mini Fasal";
      return true;
    } catch {
      if (generation === token) {
        hide();
        button.title = "Mini Fasal unavailable · Retry";
      }
      return false;
    }
  }
  button.onclick = () => (button.ariaPressed === "true" ? hide() : show());
  window.MiniFasal = Object.freeze({
    show,
    hide,
    destroy: hide,
    pause: () => guide?.pause(true),
    resume: () => guide?.pause(false),
    ...Object.fromEntries(
      "stats open minimize wave smile walkTo runTo lookAt pointAt setEmotion playAnimation say think setOutfit setQuality startTour stopTour resetPosition"
        .split(" ")
        .map((k) => [k, (...args) => guide?.[k](...args) ?? false]),
    ),
  });
  if (get("mini")) {
    if (home)
      document.addEventListener("portfolio:content-ready", show, {
        once: true,
      });
    else show();
  }
  if (!home) return;
  root.classList.add("galaxy");
  make($(".nav"), "launch", '<a href="lab.html">✦ Security Lab</a>');
  make(
    document.body,
    "quick",
    '<a href="#projects">Projects</a><a href="lab.html">Lab</a><a href="#contact">Contact</a><button>More</button>',
  );
  $(".quick").setAttribute("role", "navigation");
  $(".quick").ariaLabel = "Quick access";
  const topLink = $(".back-to-top");
  const landmark = document.createElement("div");
  landmark.setAttribute("role", "navigation");
  landmark.ariaLabel = "Page controls";
  topLink.before(landmark);
  landmark.append(topLink);
  $(".quick button").onclick = () => {
    $(".menu-toggle").click();
    $("#site-menu a")?.focus();
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("#site-menu.open")) {
      $(".menu-toggle").click();
      $(".menu-toggle").focus();
    }
  });
  document.addEventListener(
    "portfolio:content-ready",
    () =>
      queueMicrotask(() => {
        if (!window.PortfolioProjects) window.PortfolioProjects = [];
        const arc = make(
          $(".image-frame"),
          "orbit",
          '<span aria-hidden="true"></span>',
        );
        const dialog = $("#project-dialog");
        const share = make(
          dialog.querySelector(".dialog-inner"),
          "share",
          "<a>Case link ↗</a>",
        );
        let opening = false,
          trigger;
        for (const item of window.PortfolioProjects.filter((i) => i.featured)) {
          const b = document.createElement("button");
          b.className = "case-study star";
          b.dataset.projectId = item.id;
          b.ariaLabel = item.title;
          b.textContent = "✦";
          const tip = document.createElement("span");
          tip.textContent = item.title;
          b.append(tip);
          arc.append(b);
        }
        function restore() {
          const id = new URL(location).searchParams.get("case");
          if (dialog.open) dialog.close();
          if (!id) return;
          const b = [
            ...document.querySelectorAll(".project-card .case-study"),
          ].find((b) => b.dataset.projectId === id);
          if (b) {
            opening = true;
            b.click();
            opening = false;
          }
        }
        document.addEventListener("click", (e) => {
          const b = e.target.closest(".case-study");
          if (!b || !dialog.open) return;
          trigger = b;
          const u = new URL(location);
          u.searchParams.set("case", b.dataset.projectId);
          share.firstChild.href = u;
          if (!opening) history.pushState({ caseOpen: true }, "", u);
        });
        dialog.addEventListener("close", () => {
          if (dialog.open) return;
          trigger?.focus({ preventScroll: true });
          if (history.state?.caseOpen) history.back();
          else {
            const u = new URL(location);
            u.searchParams.delete("case");
            history.replaceState(null, "", u);
          }
        });
        addEventListener("popstate", restore);
        restore();
        if ($("meta[name=station]")) import("./signals.js");
      }),
    { once: true },
  );
})();
