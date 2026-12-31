const config = document.querySelector("meta[name=station]");
const send = (kind, data) =>
  fetch(new URL("/receive/" + kind + "/", config.content), {
    method: "POST",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    body: new URLSearchParams(data),
    keepalive: true,
  });
const box = document.createElement("div");
box.dataset.new = "";
document.querySelector("#contact-content").append(box);
if (config.dataset.contact) {
  box.innerHTML =
    "<details><summary>Private inquiry</summary><form><label>Email <input type=email required name=email maxlength=254></label><label>Message <textarea required minlength=5 maxlength=3000 name=message></textarea></label><input hidden name=company><p>Stored privately for 90 days.</p><button class=button>Submit inquiry</button><p role=status></p></form></details>";
  const form = box.querySelector("form");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const msg = form.querySelector("[role=status]"),
      button = form.querySelector("button");
    button.disabled = true;
    msg.textContent = "Saving…";
    try {
      const res = await send("contact", new FormData(form));
      if (!res.ok || !(await res.json()).saved) throw Error();
      form.reset();
      msg.textContent = "Inquiry saved.";
    } catch {
      msg.textContent = "Unable to confirm receipt. Retry later or use email.";
    } finally {
      button.disabled = false;
    }
  };
}
if (config.dataset.analytics) {
  const ask = document.createElement("button");
  ask.className = "button button-outline";
  ask.textContent =
    "Share anonymous events & Web Vitals for this visit · 90 day retention";
  box.append(ask);
  let active = false,
    loaded = false;
  const report = (event, value = 0) => {
    if (active) send("events", { event, value }).catch(() => {});
  };
  ask.onclick = async () => {
    active = !active;
    ask.textContent = active ? "Stop sharing" : "Enable anonymous metrics";
    if (!active || loaded) return;
    try {
      const vitals = await import("./vitals.js");
      loaded = true;
      const size = innerWidth <= 768 ? "small" : "large";
      for (const k of ["LCP", "INP", "CLS"])
        vitals["on" + k]((m) =>
          report(
            k + "/" + size,
            Math.round(m.value * (k === "CLS" ? 1000 : 1)),
          ),
        );
    } catch {
      active = false;
      ask.textContent = "Metrics unavailable · Retry";
    }
  };
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a,.case-study");
    if (!a) return;
    if (a.dataset.projectId) report("project/" + a.dataset.projectId);
    else if (a.protocol === "mailto:") report("contact");
    else if (a.pathname?.endsWith(".pdf")) report("resume");
    else if (a.pathname?.endsWith("game.html")) report("quiz");
  });
}
