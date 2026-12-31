export function start(dock) {
  const abort = new AbortController(),
    on = (o, t, f) => o.addEventListener(t, f, { signal: abort.signal });
  const img = new Image(),
    size = innerWidth < 700 ? 44 : 62;
  img.alt = "";
  img.ariaHidden = "true";
  Object.assign(img.style, {
    width: size + "px",
    height: size + "px",
    pointerEvents: "none",
    position: "relative",
    zIndex: 3,
  });
  dock.prepend(img);
  const reaction = document.createElement("span");
  reaction.className = "reaction";
  reaction.ariaHidden = "true";
  dock.append(reaction);
  let selected;
  function beside(target, state) {
    const r = target.getBoundingClientRect();
    const direction = r.left - img.getBoundingClientRect().left;
    pose(state, direction);
    if (
      img.hidden ||
      still() ||
      !r.width ||
      innerWidth < 760 ||
      r.top < 96 ||
      r.bottom > innerHeight - 90
    )
      return;
    const top = r.top + (r.height - size) / 2;
    if (top < 96 || top + size > innerHeight - 90) return;
    for (const left of [r.left - size - 18, r.right + 18]) {
      if (left < 16 || left + size > innerWidth - 16) continue;
      const overlaps = (q) =>
        q.width &&
        q.height &&
        q.left < left + size + 10 &&
        q.right > left - 10 &&
        q.top < top + size + 10 &&
        q.bottom > top - 10;
      if (
        [
          ...document.querySelectorAll(
            "a,button,input,textarea,select,p,h1,h2,h3,li,img,header,nav,summary,figure,footer,:focus",
          ),
        ].some((n) => n !== img && overlaps(n.getBoundingClientRect()))
      )
        continue;
      if (
        document
          .elementsFromPoint(left + size / 2, top + size / 2)
          .some((n) => !n.matches("body,html,section,main,div,article"))
      )
        continue;
      animation?.cancel();
      Object.assign(img.style, {
        position: "fixed",
        left: left + "px",
        top: top + "px",
        transform: left > r.right ? "scaleX(-1)" : "",
      });
      return;
    }
  }
  let timer, animation;
  const still = () =>
    matchMedia("(prefers-reduced-motion:reduce)").matches ||
    document.documentElement.classList.contains("quiet");
  function pose(state = "idle", x = 0, y = 0) {
    clearTimeout(timer);
    animation?.cancel();
    reaction.textContent = "";
    Object.assign(img.style, { position: "relative", top: "", left: "" });
    img.hidden = document.hidden || !!document.querySelector("dialog[open]");
    img.src = new URL("mini.svg#" + state, import.meta.url);
    img.style.transform = x < 0 ? "scaleX(-1)" : "";
    if (state === "idle" || img.hidden) return;
    if (!still()) {
      if (state === "walk") {
        const r = img.getBoundingClientRect(),
          dx = x - r.x - size / 2,
          dy = y - r.y - size / 2;
        const path = {
          l: Math.min(r.x, x - size / 2) - 8,
          r: Math.max(r.right, x + size / 2) + 8,
          t: Math.min(r.y, y - size / 2) - 8,
          b: Math.max(r.bottom, y + size / 2) + 8,
        };
        const blocked = (q) =>
          q.width &&
          q.height &&
          q.right > path.l &&
          q.left < path.r &&
          q.top < path.b &&
          q.bottom > path.t;
        let safe =
          path.l > 0 &&
          path.r < innerWidth &&
          path.t > 90 &&
          path.b < innerHeight - 110;
        for (const n of document.querySelectorAll("body *")) {
          if (!safe || n === img || n.contains(img)) continue;
          if (
            n.matches(
              "a,button,input,select,textarea,img,video,header,nav,:focus",
            ) &&
            blocked(n.getBoundingClientRect())
          )
            safe = false;
          else if (blocked(n.getBoundingClientRect()))
            for (const t of n.childNodes)
              if (t.nodeType === 3 && t.textContent.trim()) {
                const range = new Range();
                range.selectNodeContents(t);
                if ([...range.getClientRects()].some(blocked)) safe = false;
              }
        }
        if (safe)
          animation = img.animate(
            [0, 0.2, 0.4, 0.6, 0.8, 1, 1, 0].map((v, i) => ({
              transform:
                "translate(" +
                dx * v +
                "px," +
                (dy * v - (i % 2 && v ? 5 : 0)) +
                "px)",
            })),
            1500,
          );
        else img.src = new URL("mini.svg#curious", import.meta.url);
      } else
        animation = img.animate(
          { rotate: ["0deg", "-7deg", "6deg", "0deg"] },
          500,
        );
    }
    timer = setTimeout(() => pose(), 1600);
  }
  const reset = () => pose();
  for (const t of [
    "resize",
    "scroll",
    "keydown",
    "dragstart",
    "submit",
    "quiet",
    "visibilitychange",
    "selectionchange",
  ])
    on(t === "resize" || t === "scroll" ? window : document, t, reset);
  for (const d of document.querySelectorAll("dialog")) {
    on(d, "close", () => {
      if (selected?.target.isConnected) {
        beside(selected.target, "point");
        if (img.style.position !== "fixed")
          reaction.textContent = selected.title;
        selected = null;
      } else reset();
    });
    on(d, "toggle", () => {
      if (d.open) reset();
    });
  }
  on(document, "click", (e) => {
    const target = e.target.closest(
      "button,a,input,select,textarea,form,dialog",
    );
    if (target) {
      if (target.matches(".case-study")) {
        const project = window.PortfolioProjects?.find(
          (item) => item.id === target.dataset.projectId,
        );
        if (project) selected = { target, title: project.title };
      }
      if (target.matches(".theme-toggle")) pose("blink");
      else if (target.matches('a[download],a[href$=".pdf"]'))
        beside(target, "point");
      else if (target.matches('.case-study,a[href^="#"]'))
        pose(
          "point",
          target.getBoundingClientRect().left -
            img.getBoundingClientRect().left,
        );
      return;
    }
    if (
      e.detail &&
      !getSelection().toString() &&
      e.target.matches("body,main,section,div,article,footer")
    )
      pose("walk", e.clientX, e.clientY);
  });
  let anchor;
  on(document, "click", (e) => {
    anchor = e.target.closest('a[href^="#"]')?.hash;
  });
  on(document, "scrollend", () => {
    if (anchor) {
      const node = document.getElementById(anchor.slice(1));
      anchor = null;
      if (node) beside(node.querySelector("h2,h1") || node, "point");
    }
  });
  const result = document.querySelector("#result-section");
  if (result) {
    const observer = new MutationObserver(() => {
      if (
        !result.classList.contains("hidden") &&
        /^\d+\/[1-9]/.test(document.querySelector("#score").textContent)
      )
        pose("celebrate");
    });
    observer.observe(result, { attributes: true, attributeFilter: ["class"] });
    on(abort.signal, "abort", () => observer.disconnect());
  }
  pose("wave");
  return () => {
    abort.abort();
    clearTimeout(timer);
    animation?.cancel();
    reaction.textContent = "";
    Object.assign(img.style, { position: "relative", top: "", left: "" });
    img.remove();
    reaction.remove();
  };
}
