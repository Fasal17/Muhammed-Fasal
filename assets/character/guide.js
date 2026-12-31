export const topics = {
  home: ["Welcome", "wave", "friendly"],
  about: ["About", "pointRight", "proud"],
  experience: ["Experience", "adjust", "confident"],
  skills: ["Skills", "hologram", "excited"],
  projects: ["Projects", "present", "proud"],
  research: ["Research", "inspect", "curious"],
  certifications: ["Certifications", "clap", "happy"],
  education: ["Education", "read", "thinking"],
  resume: ["Résumé", "present", "confident"],
  contact: ["Contact", "wave", "friendly"],
  footer: ["Finish", "bow", "happy"],
};
export function describe(key, selected) {
  const data = window.PortfolioContent || {},
    record = data[key],
    active = (a) => (a || []).filter((x) => x.published !== false);
  if (record?.published === false) return "";
  switch (key) {
    case "home":
      return data.profile?.heroSubtitle;
    case "footer":
      return "Thanks for exploring. You can revisit any section from the menu.";
    case "about":
    case "research":
      return record?.paragraphs?.join(" ");
    case "skills":
      return active(record?.categories)
        .map((c) => c.name + " · " + c.items.join(", "))
        .join(" • ");
    case "projects":
      return selected
        ? [
            selected.title,
            selected.shortDescription,
            selected.technologies.join(" · "),
          ].join(" — ")
        : window.PortfolioProjects?.map((x) => x.title).join(" • ");
    case "certifications":
      return active(record?.items)
        .map((c) => c.name)
        .join(" • ");
    case "experience":
      return active(record?.items)
        .map((c) => c.jobTitle + " — " + c.company)
        .join(" • ");
    case "education":
      return active(record?.items)
        .map((c) => c.qualification + " — " + c.institution)
        .join(" • ");
    case "resume":
      return record?.description;
    case "contact":
      return record?.email;
  }
}
export function guide(box, config, act, joke, quiet, onTour) {
  const keys = Object.keys(topics).filter(
    (k) =>
      document.getElementById(k === "footer" ? "footer-content" : k) &&
      config.sources.includes(k) &&
      describe(k),
  );
  config.assistant &&= keys.length > 0;
  const target = (k) =>
    document.getElementById(k === "footer" ? "footer-content" : k);
  const output = box.querySelector("output"),
    answers = box.querySelector(".mf-answers");
  const controls = box.querySelector(".mf-tour"),
    form = box.querySelector("form");
  const choices = box.querySelector(".mf-choices");
  form.hidden = choices.hidden = !config.assistant;
  box.querySelector("[data-do=tour]").hidden = !config.tour || !keys.length;
  let step = -1,
    paused = false,
    lit;
  const button = (text, parent, run) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    parent.append(b);
    b.onclick = run;
    return b;
  };
  function scroll(k) {
    lit?.classList.remove("mf-lit");
    lit = target(k);
    if (lit) {
      lit.classList.add("mf-lit");
      lit.scrollIntoView({
        behavior: quiet() ? "instant" : "smooth",
        block: "start",
      });
    }
  }
  function show(k, selected) {
    const [name, action, mood] = topics[k];
    act(config.sections?.[k] || action, mood);
    const text = describe(k, selected) || "";
    output.textContent =
      (step >= 0 ? step + 1 + " / " + keys.length + " · " + name + " — " : "") +
      (text.length > config.answerLength
        ? text.slice(0, config.answerLength - 1) + "…"
        : text);
    box.scrollTop = 0;
    answers.replaceChildren();
    if (step < 0) {
      button("Go to " + name, answers, () => {
        scroll(k);
        box.hidden = true;
        onTour(false);
        lit?.classList.remove("mf-lit");
        target(k)?.querySelector("a,button")?.focus({ preventScroll: true });
      });
      if (k === "projects") {
        for (const project of window.PortfolioProjects)
          button(project.title, answers, () => show("projects", project));
        if (
          selected &&
          [...document.querySelectorAll(".project-card .case-study")].some(
            (b) => b.dataset.projectId === selected.id,
          )
        )
          button("Open case study", answers, () => {
            const el = [
              ...document.querySelectorAll(".project-card .case-study"),
            ].find((b) => b.dataset.projectId === selected.id);
            if (el) {
              box.hidden = true;
              onTour(false);
              el.click();
            }
          });
      }
    }
  }
  function stop(done = false) {
    step = -1;
    paused = false;
    lit?.classList.remove("mf-lit");
    controls.hidden = true;
    form.hidden = choices.hidden = !config.assistant;
    answers.replaceChildren();
    output.textContent = done ? "Tour complete. Thanks for visiting!" : "";
    onTour(false);
    if (done) {
      act("celebrate", "celebrating");
      try {
        localStorage.setItem("mf-tour-completed", "true");
      } catch {}
    }
  }
  function visit(n) {
    if (n >= keys.length) return stop(true);
    paused = false;
    step = Math.max(n, 0);
    form.hidden = choices.hidden = true;
    controls.hidden = false;
    controls.querySelector("[data-tour=pause]").textContent = "Pause";
    const k = keys[step];
    scroll(k);
    show(k);
  }
  controls.onclick = (e) => {
    const key = e.target.dataset.tour;
    if (key === "exit") return stop();
    if (key === "pause") {
      paused = !paused;
      e.target.textContent = paused ? "Resume" : "Pause";
      if (paused) {
        lit?.classList.remove("mf-lit");
        act("idle", "relaxed");
      } else visit(step);
    } else if (!paused && key) visit(step + (key === "previous" ? -1 : 1));
  };
  for (const k of keys.filter((k) => config.suggestions.includes(k)))
    button(topics[k][0], choices, () => show(k));
  button("Tell me a joke", choices, () => {
    answers.replaceChildren();
    output.textContent = joke();
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    const q = form.elements.query.value.trim().toLowerCase();
    const words = q
      .split(/[^\p{L}\p{N}]+/u)
      .filter(
        (s) =>
          s.length > 2 &&
          ![
            "the",
            "what",
            "who",
            "fasal",
            "his",
            "does",
            "has",
            "for",
            "with",
            "and",
            "are",
            "show",
            "tell",
            "about",
            "cybersecurity",
          ].includes(s),
      );
    const k = keys.find(
      (k) =>
        q.includes(k.replace(/s$/, "")) ||
        q.includes(topics[k][0].toLowerCase()) ||
        (k === "resume" && /\bcv\b/.test(q)) ||
        (k === "contact" && /email|e-mail|reach/.test(q)),
    );
    const project =
      keys.includes("projects") &&
      window.PortfolioProjects?.find(
        (p) =>
          q.includes(p.id) ||
          q.includes(p.title.toLowerCase()) ||
          p.technologies.some((t) => q.includes(t.toLowerCase())),
      );
    const found =
      k ||
      (project
        ? "projects"
        : keys.find((k) =>
            words.some((w) => describe(k).toLowerCase().includes(w)),
          )) ||
      (/who|fasal/.test(q) ? "about" : "");
    if (/joke|funny/.test(q)) {
      answers.replaceChildren();
      output.textContent = joke();
    } else if (keys.includes(found))
      show(found, found === "projects" && project);
    else {
      output.textContent = config.unknown;
      answers.replaceChildren();
      act("think", "confused");
    }
  };
  return {
    start() {
      if (!config.tour || !keys.length) return false;
      box.hidden = false;
      onTour(true);
      visit(0);
      controls.querySelector("button").focus({ preventScroll: true });
      return true;
    },
    stop,

    get active() {
      return step >= 0;
    },
  };
}
