import { outfits, qualities } from "./preferences.js";
export function menu(host, config, prefs) {
  const panel = document.createElement("aside");
  panel.className = "mf-panel";
  panel.ariaLabel = "Companion controls";
  panel.hidden = true;
  panel.innerHTML = `<div class="mf-bar"><strong></strong><button data-do="close" aria-label="Close companion controls">×</button></div>
 <div class="mf-tour" hidden><button data-tour="previous">Previous</button><button data-tour="next">Next</button><button data-tour="pause">Pause</button><button data-tour="skip">Skip</button><button data-tour="exit">Exit</button></div>
 <div class="mf-actions"><button data-do="tour">Show me around</button><button data-do="wave">Wave</button><button data-do="dance">Dance</button></div>
 <form><input name="query" type="search" aria-label="Ask about this portfolio" autocomplete="off" maxlength="100" placeholder="Ask about Fasal"><button>Ask</button></form>
 <output aria-live="polite"></output><div class="mf-answers"></div><div class="mf-choices"></div>
 <details><summary>Appearance, motion &amp; sound</summary><div class="mf-fields"></div><small>Speech uses an English voice on this device when available. Questions stay on this page.</small></details>
 <div class="mf-actions"><button data-do="pause"></button><button data-do="reset">Reset position</button><button data-do="min">Minimize</button><button data-do="hide">Hide</button></div>`;
  host.append(panel);
  panel.querySelector("strong").textContent = config.name;
  panel.querySelector("form").hidden = panel.querySelector(
    ".mf-choices",
  ).hidden = !config.assistant;
  panel.querySelector("[data-do=tour]").hidden = !config.tour;
  panel.querySelector("[data-do=pause]").textContent = prefs.paused
    ? "Resume"
    : "Pause";
  for (const [key, label, values] of [
    ["size", "Size", [0.8, 1, 1.25, 1.5]],
    ["quality", "Quality", qualities],
    ["outfit", "Outfit", outfits],
    ["limitMotion", "Limit motion"],
    ["thoughts", "Thoughts"],
    ["sound", "Sound"],
    ["voice", "Local voice"],
    ["volume", "Volume", [0.25, 0.5, 0.75, 1]],
  ]) {
    const row = document.createElement("label"),
      field = document.createElement(values ? "select" : "input");
    field.name = key;
    row.textContent = label;
    if (values) {
      for (const v of values)
        field.add(
          new Option(typeof v === "number" ? Math.round(v * 100) + "%" : v, v),
        );
      field.value = prefs[key];
    } else {
      field.type = "checkbox";
      field.checked = prefs[key];
    }
    row.append(field);
    panel.querySelector(".mf-fields").append(row);
  }
  return panel;
}
