import { preferences, bounded as clamp, audio } from "./preferences.js";
import { guide, topics } from "./guide.js";
import { menu } from "./menu.js";
import { gestures, moods } from "./motion.js";
import { placement } from "./place.js";

const enabledMotion = matchMedia("(prefers-reduced-motion: reduce)");
const now = () => performance.now();
export function companion(dock, config, lines, hide) {
  const controller = new AbortController(),
    { signal } = controller;
  const on = (el, event, cb, opts = {}) =>
    el?.addEventListener(event, cb, { ...opts, signal });
  const { state: p, change } = preferences(config),
    sound = audio(p);
  const div = (parent, cls, tag = "div") => {
    const n = document.createElement(tag);
    n.className = cls;
    n.dataset.new = "";
    parent.append(n);
    return n;
  };
  const host = div(document.body, "mf-host"),
    slot = div(dock, "mf-slot");
  const actor = div(host, "mf-actor", "button"),
    note = div(host, "mf-note");
  note.hidden = true;
  note.ariaHidden = "true";
  actor.ariaLabel =
    config.name +
    " · Tap to react, hold or press Enter for controls. Drag or use arrow keys to move.";
  actor.title =
    "Tap to react · Hold or press Enter for controls · Drag to move";
  let hold;
  const cancelHold = () => clearTimeout(hold);
  on(actor, "pointerdown", (e) => {
    if (e.isPrimary && e.button === 0 && !p.mini && !p.paused) {
      cancelHold();
      hold = setTimeout(() => {
        drag = null;
        ignoreClick = true;
        open();
      }, 600);
    }
  });
  for (const evt of ["pointerup", "pointercancel", "lostpointercapture"])
    on(actor, evt, cancelHold);
  actor.ariaExpanded = "false";
  const fallback = div(actor, "mf-fallback", "img");
  fallback.alt = "";
  fallback.src = new URL("../experience/mini.svg", import.meta.url);
  const badge = div(actor, "mf-badge", "span");
  badge.textContent = "MF";
  badge.hidden = true;
  const panel = menu(host, config, p),
    output = panel.querySelector("output");
  const motionPreference = panel.querySelector('[name="limitMotion"]');
  motionPreference.checked =
    document.documentElement.classList.contains("quiet");
  const place = placement(host, actor, note),
    history = [],
    visited = new Set();
  const quiet = () =>
    enabledMotion.matches ||
    document.documentElement.classList.contains("quiet");
  const disabled = (a) =>
    config.disabledGestures.includes(a) ||
    (!config.hologram && a === "hologram");
  const humor =
    config.personality === "professional"
      ? 0
      : config.personality === "funny"
        ? 1
        : config.humor;
  const isSmall = () => innerWidth < 720;
  let engine,
    canvas,
    lost = false,
    frame = 0,
    loading = 0,
    last = 0,
    clock = 0,
    lastActive = now(),
    lastNote = -Infinity,
    until = 0,
    since = now(),
    priority = 0,
    action = "idle",
    emotion = "neutral";
  let preferred;
  try {
    const v = JSON.parse(localStorage.getItem("mf-character-position"));
    if (
      Array.isArray(v) &&
      v.length === 2 &&
      v.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
    )
      preferred = v;
  } catch {}
  function remember(reset = false) {
    preferred = reset
      ? null
      : place.position?.map((n, i) =>
          clamp(n / (i === 0 ? innerWidth : innerHeight), 0, 1),
        );
    try {
      if (preferred)
        localStorage.setItem(
          "mf-character-position",
          JSON.stringify(preferred),
        );
      else localStorage.removeItem("mf-character-position");
    } catch {}
  }
  let travel,
    drag,
    ignoreClick = false,
    presses = 0,
    lastPress = 0,
    lookX = 0,
    lookY = 0,
    yaw = 0,
    phase = 0,
    voiceUntil = 0,
    idleLevel = 0,
    anchor,
    gait,
    scrollY0 = Math.max(0, scrollY);
  let settle = 0,
    noteTimer = 0,
    layoutFrame = 0,
    mute = false,
    pausedTour = false,
    stalled = 0,
    rendered = 0;
  const metrics = {
    frames: 0,
    calls: 0,
    triangles: 0,
    quality: "fallback",
    loadMs: 0,
  };
  function pick(topic) {
    if (
      typeof topic !== "string" ||
      !Object.hasOwn(lines, topic) ||
      config.disabledTopics.includes(topic)
    )
      return "";
    const choices = lines[topic].filter((s) => !history.includes(s));
    if (!choices.length && lines[topic].length > 1)
      choices.push(...lines[topic].filter((t) => t !== history.at(-1)));
    if (!choices.length) return "";
    const msg = choices[Math.floor(Math.random() * choices.length)];
    history.push(msg);
    if (history.length > 7) history.shift();
    return msg;
  }
  function silence() {
    clearTimeout(noteTimer);
    note.hidden = true;
    voiceUntil = 0;
    sound.stop();
  }
  function say(text, request = false, thinking = false) {
    if (
      typeof text !== "string" ||
      !text.trim() ||
      (!request &&
        (!p.thoughts ||
          config.personality === "quiet" ||
          now() - lastNote < config.interval * 1000))
    )
      return false;
    text = text.slice(0, config.answerLength);
    silence();
    lastNote = now();
    place.bubble(text);
    if (note.hidden && request) {
      output.textContent = text;
      open(false);
    } else if (request) output.textContent = text;
    if (!note.hidden || request) {
      if (!request || panel.hidden) sound.say(text, request);
      if (!thinking)
        voiceUntil = now() + Math.min(3300, 100 + text.length * 44);
      noteTimer = setTimeout(silence, clamp(text.length * 65, 3300, 8500));
    }
    return true;
  }
  function act(next, mood = "neutral", rank = 4, duration = 1800) {
    if (
      typeof mood !== "string" ||
      !gestures.includes(next) ||
      disabled(next) ||
      !Object.hasOwn(moods, mood) ||
      (drag && next !== "drag") ||
      (rank < priority && now() < until)
    )
      return false;
    if (rank >= 3 && next !== "walk" && next !== "run") travel = null;
    action = next;
    emotion = mood;
    since = now();
    priority = rank;
    until = since + duration / config.speed;
    actor.dataset.state = p.mini ? "mini" : (gait?.action ?? action);
    actor.dataset.emotion = mood;
    request();
    return true;
  }
  function joke() {
    act("dance", "laughing");
    return pick("joke") || "I’m all out of jokes for a moment.";
  }
  const tour = guide(
    panel,
    config,
    (gesture, mood) => act(gesture, mood),
    joke,
    quiet,
    (v) => {
      pausedTour = v;
      actor.ariaExpanded = String(!panel.hidden);
      layout();
    },
  );
  function close(restore = true) {
    silence();
    tour.stop();
    panel.hidden = true;
    actor.ariaExpanded = "false";
    layout();
    if (restore) actor.focus({ preventScroll: true });
  }
  function open(focus = true) {
    panel.hidden = false;
    actor.ariaExpanded = "true";
    if (focus) panel.querySelector("button").focus({ preventScroll: true });
    layout();
  }
  function minimize(value = true) {
    if (typeof value !== "boolean") return false;
    stopGait();
    change("mini", value);
    travel = null;
    drag = null;
    silence();
    actor.dataset.state = value ? "mini" : "idle";
    badge.hidden = !value;
    if (value) close(false);
    layout();
    request();
  }
  function pause(value) {
    stopGait();
    change("paused", value);
    travel = null;
    silence();
    panel.querySelector("[data-do=pause]").textContent = value
      ? "Resume"
      : "Pause";
    if (!value) {
      last = 0;
      activity();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    request();
  }
  function set(k, v) {
    if (!change(k, v)) return false;
    const f = panel.querySelector('[name="' + k + '"]');
    if (f) {
      if (f.type === "checkbox") f.checked = v;
      else f.value = v;
    }
    if (k === "quality") load();
    if ((k === "thoughts" && !v) || (k === "voice" && !v)) silence();
    if (k === "sound" || k === "voice") sound.unlock();
    layout();
    request();
    return true;
  }
  on(panel, "change", (e) => {
    const f = e.target;
    if (!f.closest(".mf-fields")) return;
    if (f === motionPreference) {
      document.documentElement.classList.toggle("quiet", f.checked);
      try {
        localStorage.setItem("quiet", String(f.checked));
      } catch {}
      document.dispatchEvent(new Event("quiet"));
      return;
    }
    set(
      f.name,
      f.type === "checkbox"
        ? f.checked
        : typeof p[f.name] === "number"
          ? Number(f.value)
          : f.value,
    );
  });
  on(panel, "click", (e) => {
    const cmd = e.target.dataset.do;
    if (cmd === "close") close();
    if (cmd === "hide") {
      hide();
      dock.querySelector(".guide").focus();
    }
    if (cmd === "tour") tour.start();
    if (cmd === "pause") pause(!p.paused);
    if (cmd === "reset") {
      close(false);
      layout(true);
    }
    if (cmd === "min") minimize();
    if (cmd === "dance" || cmd === "wave") {
      close(false);
      act(cmd, "happy");
    }
  });
  on(panel, "keydown", (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    }
  });
  on(document, "keydown", (e) => {
    if (
      e.key === "Escape" &&
      !panel.hidden &&
      !document.querySelector("dialog[open]")
    )
      close();
  });
  function resized() {
    const height =
      innerWidth < 360
        ? 64
        : innerWidth < 600
          ? 84
          : innerWidth <= 1024
            ? 108
            : innerWidth < 1440
              ? 136
              : 161;
    for (const n of [host, slot]) {
      n.style.setProperty(
        "--size",
        Math.round(Math.min(innerHeight * 0.32, height * p.size)) + "px",
      );
      n.style.setProperty("--shadow", config.shadow);
      n.style.setProperty("--mint", config.accent);
    }
  }
  function move(to) {
    const parent = to ? host : slot;
    if (actor.parentNode !== parent) parent.prepend(actor);
    place.move(to);
  }
  function layout(reset = false) {
    if (signal.aborted) return;
    stopGait();
    if (reset) remember(true);
    // Measure the full-size actor again after riding in the compact header.
    if (actor.parentNode === slot) move([0, 0]);
    resized();
    place.rebuild();
    const pos = place.position;
    let dest =
      !reset && pos && place.clear(...pos)
        ? pos
        : preferred
          ? place.find(preferred[0] * innerWidth, preferred[1] * innerHeight)
          : place.home(config.position);
    move(dest);
    travel = null;
    if (!note.hidden) place.bubble(note.textContent);
    updateVisibility();
  }
  function onResize() {
    if (layoutFrame) return;
    layoutFrame = requestAnimationFrame(() => {
      layoutFrame = 0;
      layout();
    });
  }
  function updateVisibility() {
    const active = document.activeElement;
    mute =
      !config[
        isSmall() ? "mobile" : innerWidth <= 1024 ? "tablet" : "desktop"
      ] ||
      document.hidden ||
      !!document.querySelector("dialog[open],#site-menu.open") ||
      (!!active?.matches("input,textarea,select,[contenteditable=true]") &&
        !panel.contains(active));
    for (const n of [host, slot]) n.toggleAttribute("data-muted", mute);
    if (mute) {
      stopGait();
      cancelAnimationFrame(frame);
      frame = 0;
      silence();
      travel = null;
    } else request();
  }
  function activity() {
    if (idleLevel === 5) act("wake", "happy", 3, 1350) && say(pick("wake"));
    idleLevel = 0;
    lastActive = now();
  }
  function idle() {
    if (
      mute ||
      p.mini ||
      !config.idle ||
      pausedTour ||
      drag ||
      travel ||
      !panel.hidden ||
      p.paused ||
      quiet()
    )
      return;
    const seconds = (now() - lastActive) / 1000;
    const level =
      seconds >= config.sleep
        ? 5
        : seconds >= 60
          ? 4
          : seconds >= 40
            ? 3
            : seconds >= 20
              ? 2
              : seconds >= 10
                ? 1
                : 0;
    if (!level || idleLevel === level) return;
    idleLevel = level;
    const [gesture, mood, topic] = [
      [],
      ["watch", "focused", "idle"],
      ["stretch", "bored", "idle"],
      ["coffee", "relaxed", "coffee"],
      ["laptop", "thinking", "idle"],
      ["sleep", "sleepy", "sleep"],
    ][level];
    if (
      act(
        gesture,
        mood,
        1,
        level === 5 ? Infinity : level === 4 ? 14000 : 2600,
      ) &&
      Math.random() < humor
    )
      say(pick(topic));
  }
  const idleTimer = setInterval(idle, 2000);
  function look(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const r = actor.getBoundingClientRect();
    lookX = clamp((x - r.x - r.width * 0.5) / 180, -1, 1);
    lookY = clamp((y - r.y - r.height * 0.22) / 178, -1, 1);
    return true;
  }
  function go(x, y, run, explicit = false) {
    if (
      !look(x, y) ||
      drag ||
      mute ||
      p.paused ||
      p.mini ||
      !panel.hidden ||
      quiet()
    )
      return false;
    const origin = place.position;
    place.rebuild();
    const side = x < innerWidth * 0.5 ? 1 : -1;
    let goal = place.find(
      x + (side === 1 ? 18 : -place.width - 18),
      y - place.height * 0.6,
    );
    const here = goal || origin;
    let gesture =
      here && y < here[1] - 40
        ? "pointUp"
        : here && y > here[1] + place.height + 40
          ? "pointDown"
          : here && x < here[0] + place.width / 2
            ? "pointLeft"
            : "pointRight";
    if (!origin || !goal || !place.route(origin, goal)) {
      // Approach as far as the safe corridor allows, then point across the gap.
      if (origin && goal) {
        for (const near of [
          [origin[0], goal[1]],
          [goal[0], origin[1]],
        ]) {
          if (
            place.clear(...near) &&
            place.route(origin, near) &&
            Math.hypot(near[0] - origin[0], near[1] - origin[1]) > 24
          ) {
            goal = near;
            gesture =
              x < near[0] + place.width / 2 ? "pointLeft" : "pointRight";
            break;
          }
        }
      }
      if (!origin || !goal || !place.route(origin, goal)) {
        act(gesture, "curious", 3);
        return false;
      }
    }
    const d = Math.hypot(goal[0] - origin[0], goal[1] - origin[1]);
    if (d < 16) {
      act(gesture, "friendly", 3);
      return true;
    }
    const fast = run ?? d > 320;
    const duration =
      (1000 * d) / ((fast ? config.run : config.walk) * config.speed);
    if (
      !act(
        fast ? "run" : "walk",
        "determined",
        explicit ? 5 : 3,
        duration * config.speed + 40,
      )
    )
      return false;
    silence();
    travel = {
      origin,
      goal,
      gesture,
      duration,
      start: now(),
      direction: Math.sign(goal[0] - origin[0]),
    };
    return true;
  }
  function step(at) {
    if (!travel) return;
    const { goal, origin, duration, start, gesture, direction } = travel;
    const q = Math.min(1, (at - start) / duration),
      u = q * q * (3 - 2 * q);
    const dest = goal.map((n, i) => origin[i] + (n - origin[i]) * u);
    phase +=
      (Math.hypot(dest[0] - place.position[0], dest[1] - place.position[1]) *
        Math.PI) /
      (place.height * (action === "run" ? 0.38 : 0.26));
    move(dest);
    yaw = direction * 1.19 * Math.min(1, (1 - q) * 6, q * 10);
    if (q === 1) {
      travel = null;
      act(gesture, "friendly", 5, 1300);
    }
  }
  function request() {
    if (engine && p.paused && !p.mini && !mute && !lost && !signal.aborted) {
      engine.frame({
        time: clock,
        age: 0,
        dt: 1,
        still: true,
        action: "idle",
        mood: "friendly",
        voice: false,
        x: 0,
        y: 0,
        facing: 0,
        speed: 1,
        outfit: p.outfit,
        accent: config.accent,
        lighting: config.lighting,
      });
      return;
    }
    if (
      !lost &&
      !frame &&
      !signal.aborted &&
      !mute &&
      !p.mini &&
      !p.paused &&
      engine
    )
      frame = requestAnimationFrame(tick);
  }
  function tick(t) {
    frame = 0;
    if (lost || signal.aborted || !engine || p.mini || p.paused || mute) return;
    const still = quiet(),
      busy =
        gait ||
        travel ||
        drag ||
        (t < until && action !== "sleep") ||
        t < voiceUntil;
    const fps = Math.min(
      config.fps,
      isSmall() ? 30 : 60,
      busy ? 60 : action === "sleep" ? 7 : 18,
    );
    if (!still && t - last < 1000 / fps - 1) {
      request();
      return;
    }
    const dt = Math.min(0.084, (t - last) / 1000 || 0.017);
    if (busy && dt > 0.06 && ++stalled === 14 && p.quality === "auto")
      engine.lower();
    last = t;
    clock += dt;
    if (
      t >= until &&
      !travel &&
      !drag &&
      (action !== "idle" || emotion !== "neutral")
    ) {
      priority = 0;
      act("idle", "neutral", 0, 0);
    }
    step(t);
    if (!travel)
      yaw += ((gait?.direction ?? 0) * 1.12 - yaw) * (1 - Math.exp(-dt * 14));
    if (!place.position) {
      const rect = actor.getBoundingClientRect();
      if (!rect.width || rect.top > innerHeight || rect.bottom < 0) return;
    }
    const stats = engine.frame({
      time: clock,
      age: (t - since) / 1000,
      phase: gait ? sampleStride(t) : travel ? phase : undefined,
      dt: still ? 1 : dt,
      still,
      action: gait?.action ?? action,
      mood: gait ? "determined" : emotion,
      voice: t < voiceUntil,
      x: lookX,
      y: lookY,
      facing: yaw,
      speed: config.speed,
      outfit: p.outfit,
      accent: config.accent,
      lighting: config.lighting,
    });
    metrics.frames = ++rendered;
    metrics.calls = stats.calls;
    metrics.triangles = stats.triangles;
    if (!still) request();
  }
  function release() {
    cancelAnimationFrame(frame);
    frame = 0;
    const old = engine;
    engine = null;
    canvas?.remove();
    old?.destroy();
  }
  async function load() {
    const token = ++loading;
    release();
    lost = false;
    fallback.hidden = false;
    metrics.quality = "fallback";
    const start = now();
    const element = document.createElement("canvas");
    canvas = element;
    actor.append(canvas);
    if (
      !element.getContext("webgl2", {
        alpha: true,
        antialias: p.quality !== "low",
      })
    ) {
      element.remove();
      return;
    }
    let pending;
    try {
      const module = await import("./figure.js");
      if (signal.aborted || token !== loading) return;
      pending = await module.create(element, p, signal);
      if (signal.aborted || token !== loading) {
        pending?.destroy();
        return;
      }
      engine = pending;
      on(element, "webglcontextlost", (e) => {
        if (canvas !== element || signal.aborted) return;
        e.preventDefault();
        lost = true;
        fallback.hidden = false;
        metrics.quality = "fallback";
        cancelAnimationFrame(frame);
        frame = 0;
      });
      on(element, "webglcontextrestored", () => {
        if (canvas === element && !signal.aborted) load();
      });
      metrics.loadMs = Math.round(now() - start);
      metrics.quality = engine.level;
      fallback.hidden = true;
      request();
    } catch {
      if (token === loading) {
        release();
        fallback.hidden = false;
      }
    }
  }
  on(window, "resize", onResize);
  on(window.visualViewport, "resize", onResize);
  on(document, "visibilitychange", updateVisibility);
  on(window, "pageshow", onResize);
  on(document, "click", (e) => {
    if (
      e.target.closest(
        ".project-filters,details,#start-quiz-btn,#next-btn,#answer-buttons",
      )
    )
      onResize();
  });
  on(document, "focusin", updateVisibility);
  on(document, "focusout", () => queueMicrotask(updateVisibility));
  on(document, "quiet", () => {
    travel = null;
    layout();
  });
  on(enabledMotion, "change", () => {
    travel = null;
    layout();
  });
  const speechObserver = new MutationObserver(() => {
    if (panel.hidden || mute || p.paused || !output.textContent) return;
    if (p.voice || p.sound) {
      sound.unlock();
      sound.say(output.textContent, true);
      if (p.voice)
        voiceUntil = now() + Math.min(6000, output.textContent.length * 50);
    }
  });
  speechObserver.observe(output, { childList: true });
  const resizePanel = new ResizeObserver(onResize);
  resizePanel.observe(panel);
  const observer = new MutationObserver(updateVisibility);
  for (const el of document.querySelectorAll("dialog,#site-menu"))
    observer.observe(el, {
      attributes: true,
      attributeFilter: ["class", "open"],
    });
  const result = document.getElementById("result-section");
  if (result) {
    const finish = new MutationObserver(() => {
      if (
        !result.classList.contains("hidden") &&
        /^\d+\/[1-9]/.test(document.querySelector("#score").textContent)
      )
        act("celebrate", "celebrating") && say(pick("celebrate"));
    });
    finish.observe(result, { attributes: true, attributeFilter: ["class"] });
    on(signal, "abort", () => finish.disconnect());
  }
  let lastMove = 0;
  on(
    document,
    "pointermove",
    (e) => {
      if (
        mute ||
        p.paused ||
        p.mini ||
        drag ||
        quiet() ||
        e.pointerType !== "mouse" ||
        now() - lastMove < 40 ||
        e.target.closest("form,input,textarea,[contenteditable]")
      )
        return;
      lastMove = now();
      activity();
      look(e.clientX, e.clientY);
      if (
        Math.abs(lookX) < 0.37 &&
        Math.abs(lookY) < 0.42 &&
        lastMove - lastNote > 20000 &&
        priority < 2
      )
        act("nod", "curious", 2) && say(pick("curious"));
    },
    { passive: true },
  );
  on(actor, "pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (gait) stopGait();
    activity();
    sound.unlock();
    travel = null;
    ignoreClick = false;
    if (p.mini || p.paused || quiet()) return;
    actor.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, started: false };
    place.rebuild();
  });
  on(actor, "pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.started && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7)
      return;
    if (!drag.started) {
      cancelHold();
      drag.started = true;
      ignoreClick = true;
      silence();
      act("drag", "surprised", 6);
    }
    const dest = place.find(
      e.clientX - place.width / 2,
      e.clientY - place.height / 2,
    );
    if (dest && actor.parentNode === host) move(dest);
  });
  function drop(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.started;
    drag = null;
    if (moved) {
      priority = 0;
      act(
        config.eggs && (e.clientX < 32 || e.clientX > innerWidth - 32)
          ? "peek"
          : "land",
        "relieved",
        5,
        740,
      );
      layout();
      remember();
      say(pick("drag"));
    }
  }
  for (const evt of ["pointerup", "pointercancel", "lostpointercapture"])
    on(actor, evt, drop);
  on(actor, "keydown", (e) => {
    if (
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home"].includes(
        e.key,
      )
    )
      return;
    e.preventDefault();
    if (e.key === "Home") layout(true);
    else if (place.position) {
      const [x, y] = place.position;
      move(
        place.find(
          x + ({ ArrowLeft: -36, ArrowRight: 36 }[e.key] || 0),
          y + ({ ArrowUp: -36, ArrowDown: 36 }[e.key] || 0),
        ),
      );
      remember();
    }
  });
  on(actor, "click", (e) => {
    if (ignoreClick && e.detail) {
      ignoreClick = false;
      return;
    }
    if (p.mini) {
      minimize(false);
      return;
    }
    if (!e.detail || p.paused) {
      open();
      return;
    }
    const t = now();
    presses = t - lastPress > 3000 ? 1 : presses + 1;
    lastPress = t;
    const egg = config.eggs && [5, 10].includes(presses);
    if (egg) {
      act(presses === 5 ? "dance" : "celebrate", "celebrating", 6, 2400);
      if (p.thoughts && !config.disabledTopics.includes("eggs"))
        say(lines.eggs?.[presses === 5 ? 0 : 1]);
      return;
    }
    act(
      ["wave", "jump", "wink", "shrug"][presses % 4],
      presses === 1 ? "surprised" : "happy",
      5,
    );
    if (t - lastNote > 1200 && p.thoughts) say(pick("click"));
  });
  let project;
  on(document.getElementById("project-dialog"), "close", () => {
    if (project) {
      act("pointRight", "proud", 4);
      if (p.thoughts) say(project.title, false);
      project = null;
    }
  });
  on(document, "click", (e) => {
    if (
      host.contains(e.target) ||
      dock.contains(e.target) ||
      e.target.closest("input,form,textarea,select,dialog,[contenteditable]")
    )
      return;
    activity();
    const el = e.target.closest("button,a");
    if (el?.matches(".case-study"))
      project = window.PortfolioProjects?.find(
        (item) => item.id === el.dataset.projectId,
      );
    if (el?.matches(".theme-toggle,#theme-btn") && config.theme) {
      const dark = document.documentElement.dataset.theme === "dark";
      act(dark ? "shades" : "shield", dark ? "confident" : "surprised", 4);
      say(pick(dark ? "dark" : "light"));
      return;
    }
    if (!panel.hidden && !tour.active) close(false);
    if (
      e.detail &&
      !getSelection()?.toString() &&
      !el?.closest(".quick,header") &&
      !document.querySelector("dialog[open]")
    )
      go(e.clientX, e.clientY);
  });
  function settled() {
    layout();
    if (mute || p.mini || p.paused) return;
    if (tour.active) {
      const r = document.querySelector(".mf-lit")?.getBoundingClientRect();
      if (r) {
        look(r.left, r.top);
        const spot = place.find(r.left - place.width - 20, r.top + 24);
        if (spot) move(spot);
      }
      return;
    }
    const current =
      scrollY + innerHeight >= document.documentElement.scrollHeight - 8
        ? "footer"
        : [...document.querySelectorAll("main section[id]:not([hidden])")]
            .filter(
              (el) => el.getBoundingClientRect().top <= innerHeight * 0.43,
            )
            .at(-1)?.id;
    if (!current || !Object.hasOwn(topics, current) || current === anchor)
      return;
    anchor = current;
    visited.add(current);
    const [, gesture, mood] = topics[current];
    const heading = document
      .querySelector("#" + current + " h2")
      ?.getBoundingClientRect();
    if (heading) look(heading.left, heading.top);
    if (
      Math.random() < config.reactions &&
      act(config.sections?.[current] || gesture, mood, 2) &&
      Math.random() < humor
    )
      say(pick(current));
    if (config.eggs && visited.size === Object.keys(topics).length)
      act("celebrate", "celebrating", 3);
  }
  // Scroll is a temporary locomotion layer. It never overwrites a saved
  // position or starts another render loop. Resume section reactions at rest.
  function stopGait() {
    if (!gait) return;
    const origin = gait.origin;
    gait = undefined;
    actor.dataset.state = p.mini ? "mini" : action;
    actor.dataset.emotion = emotion;
    if (origin) move(origin);
  }
  // Spread a discrete wheel notch across a few frames. At a constant speed
  // this tracks the same cadence, and the last step reaches its exact target.
  function sampleStride(t) {
    const f = clamp((t - gait.at) / 64, 0, 1);
    return gait.from + (gait.phase - gait.from) * f;
  }
  function startGait(t) {
    const origin = place.position;
    const margin =
      document.querySelector(".nav.container")?.getBoundingClientRect().left ||
      0;
    // Only the outer gutter stays free of moving text for an entire scroll.
    // Where it can't fit, use the avatar space already reserved in the header.
    if (margin >= place.width + 14) {
      const y = origin?.[1] ?? innerHeight - place.height - 24;
      move([8, y]);
    } else move(undefined);
    gait = {
      origin,
      at: t,
      direction: 0,
      speed: 0,
      phase: 0,
      from: 0,
      action: null,
    };
  }
  on(
    window,
    "scroll",
    () => {
      const y = Math.max(0, scrollY),
        delta = y - scrollY0;
      scrollY0 = y;
      if (!delta) return;
      const t = now();
      if (!settle && !tour.active) silence();
      clearTimeout(settle);
      settle = setTimeout(() => {
        settle = 0;
        if (!drag) settled();
      }, 160);
      if (mute || drag || p.mini || p.paused || quiet() || !panel.hidden)
        return;
      activity();
      if (travel) {
        travel = null;
        priority = 0;
        act("idle", "neutral", 0, 0);
      }
      if (!gait) startGait(t);
      const direction = Math.sign(delta);
      const elapsed = gait.direction ? Math.max(1, t - gait.at) : 1000 / 60;
      const speed = (Math.abs(delta) * 1000) / elapsed;
      // Smooth only the walk/run switch. Every CSS pixel contributes to the
      // stride, including high-frequency touch and inertial scroll events.
      const blend =
        gait.direction === direction ? 1 - Math.exp(-elapsed / 50) : 1;
      gait.speed += (speed - gait.speed) * blend;
      gait.from = sampleStride(t);
      gait.at = t;
      gait.direction = direction;
      lookY = direction * 0.36;
      lookX = direction * 0.45;
      const fast = gait.speed > (gait.action === "run" ? 480 : 640);
      const next = fast ? "run" : "walk";
      const other = fast ? "walk" : "run";
      gait.action = !disabled(next) ? next : !disabled(other) ? other : "idle";
      gait.phase +=
        (Math.abs(delta) * Math.PI) / clamp(innerHeight * 0.1, 64, 108);
      if (actor.dataset.state !== gait.action) {
        actor.dataset.state = gait.action;
        actor.dataset.emotion = "determined";
      }
      request();
    },
    { passive: true },
  );
  resized();
  layout();
  if (p.mini) minimize(true);
  act("wave", "friendly", 2, 2300);
  load();
  if (!p.paused && !p.mini && p.thoughts) say(pick("home"));
  visited.add("home");
  return {
    minimize,
    pause,
    open,
    stats: () => ({
      ...metrics,
      state: gait?.action ?? action,
      emotion: gait ? "determined" : emotion,
      scrollPhase: gait?.phase ?? null,
      scrollDirection: gait?.direction ?? 0,
      paused: p.paused,
      position: place.position?.slice(),
    }),
    wave: () => act("wave", "friendly"),
    smile: () => act("idle", "happy"),
    setEmotion: (m) => act("idle", m),
    playAnimation: (a) => act(a, "happy"),
    walkTo: (x, y) => go(x, y, false, true),
    runTo: (x, y) => go(x, y, true, true),
    lookAt: look,
    pointAt: (el) => {
      if (!(el instanceof Element) || !el.isConnected) return false;
      const r = el.getBoundingClientRect();
      return go(r.left + r.width / 2, r.top + r.height / 2, undefined, true);
    },
    say: (s) => say(s, true),
    think: (s) => say(s, true, true),
    setOutfit: (v) => set("outfit", v),
    setQuality: (v) => set("quality", v),
    startTour: tour.start,
    stopTour: () => close(),
    resetPosition: () => layout(true),
    destroy() {
      cancelHold();
      controller.abort();
      loading++;
      silence();
      sound.destroy();
      tour.stop();
      clearInterval(idleTimer);
      clearTimeout(settle);
      cancelAnimationFrame(layoutFrame);
      observer.disconnect();
      speechObserver.disconnect();
      resizePanel.disconnect();
      release();
      host.remove();
      slot.remove();
    },
  };
}
