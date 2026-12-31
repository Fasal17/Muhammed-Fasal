const clamp = (v, max, min) => Math.max(min, Math.min(max, v));
// Cache viewport obstacles between layout changes. Only geometry is retained.
export function placement(host, actor, note) {
  let boxes = [],
    w,
    h,
    maxX,
    maxY,
    top,
    bottom,
    position,
    unit;
  function rebuild() {
    const bounds = actor.getBoundingClientRect();
    w = bounds.width;
    h = bounds.height;
    top = Math.max(
      8,
      (document.querySelector(".site-header")?.getBoundingClientRect().bottom ||
        0) + 8,
    );
    bottom =
      innerHeight - (document.querySelector(".quick")?.offsetHeight || 0) - 10;
    maxX = innerWidth - w - 6;
    maxY = bottom - h;
    boxes = [];
    const add = (r) => {
      if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight)
        boxes.push([r.left - 5, r.top - 5, r.right + 5, r.bottom + 5]);
    };
    for (const el of document.querySelectorAll(
      "a,button,input,textarea,select,details,img,video,iframe,summary,.nav-links.open,dialog[open],.chat-window,.image-frame,.mf-panel:not([hidden])",
    )) {
      if (
        actor.contains(el) ||
        (host.contains(el) && !el.classList.contains("mf-panel"))
      )
        continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && getComputedStyle(el).visibility !== "hidden")
        add(r);
    }
    const range = new Range(),
      walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (
        host.contains(node) ||
        node.parentElement.closest(
          "script,style,input,form,textarea,a,button,[hidden]",
        ) ||
        !node.nodeValue.trim()
      )
        continue;
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) add(r);
    }
    unit = Math.max(24, h * 0.33);
  }
  function clear(x, y, a = w, b = h) {
    return (
      x >= 4 &&
      x + a <= innerWidth - 4 &&
      y >= top &&
      y + b <= bottom &&
      !boxes.some(([l, t, r, d]) => x + a > l && x < r && y + b > t && y < d)
    );
  }
  function find(x, y) {
    x = clamp(x, maxX, 6);
    y = clamp(y, maxY, top);
    if (clear(x, y)) return [x, y];
    const options = [];
    for (let v = top; v <= maxY + 1; v += unit) {
      for (const u of [
        6,
        maxX,
        x,
        ...Array.from(
          { length: Math.floor(maxX / unit) + 1 },
          (_, i) => i * unit + 6,
        ),
      ]) {
        const distance = Math.hypot(x - u, y - v);
        if (clear(u, v)) options.push([u, v, distance]);
      }
    }
    return options.sort((a, b) => a[2] - b[2])[0]?.slice(0, 2);
  }
  function route(from, to) {
    if (!from || !to) return false;
    const steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 12);
    for (let i = 0; i < steps; i++)
      if (
        !clear(
          from[0] + ((to[0] - from[0]) * i) / steps,
          from[1] + ((to[1] - from[1]) * i) / steps,
        )
      )
        return false;
    return true;
  }
  function move(p) {
    position = p;
    actor.classList.toggle("mf-stowed", !p);
    actor.style.transform = p
      ? "translate3d(" + p[0] + "px," + p[1] + "px,0)"
      : "";
  }
  function bubble(text) {
    note.hidden = true;
    if (!position || !text) return;
    note.textContent = text;
    note.hidden = false;
    const [x, y] = position,
      { width: a, height: b } = note.getBoundingClientRect();
    for (const [l, t] of [
      [x + w / 2 - a / 2, y - b - 12],
      [x + w + 9, y],
      [x - a - 9, y],
      [x + w / 2 - a / 2, y + h + 8],
    ]) {
      const u = clamp(l, innerWidth - a - 8, 8);
      if (
        !clear(u, t, a, b) ||
        !(u + a <= x || u >= x + w || t + b <= y || t >= y + h)
      )
        continue;
      note.style.left = u + "px";
      note.style.top = t + "px";
      return;
    }
    note.hidden = true;
  }
  return {
    move,
    find,
    route,
    rebuild,
    clear,
    bubble,
    get position() {
      return position;
    },
    get width() {
      return w;
    },
    get height() {
      return h;
    },
    home(side) {
      return find(side === "left" ? 8 : maxX, maxY - 10);
    },
  };
}
