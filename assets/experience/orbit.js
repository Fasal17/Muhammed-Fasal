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
  let guide;
  async function enable(v) {
    save("mini", v);
    $(".guide").ariaPressed = String(v);
    if (!v) {
      guide?.();
      guide = null;
      return;
    }
    const { start } = await import("./mini.js");
    if (!guide && $(".guide").ariaPressed === "true") guide = start(dock);
  }
  $(".guide").onclick = () => enable($(".guide").ariaPressed !== "true");
  if (get("mini")) enable(true);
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
