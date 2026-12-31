import { companion } from "../character/companion.js";
const json = async (file) => {
  const result = await fetch(
    new URL("../character/" + file + ".json", import.meta.url),
    { signal: AbortSignal.timeout(6500) },
  );
  if (!result.ok) throw Error("Unavailable");
  return result.json();
};
export async function prepare() {
  const [config, lines] = await Promise.all([
    json("settings"),
    json("thoughts"),
  ]);
  if (
    !config.enabled ||
    !config[
      innerWidth < 720 ? "mobile" : innerWidth <= 1024 ? "tablet" : "desktop"
    ]
  )
    return null;
  if (
    !Number.isFinite(config.speed) ||
    config.speed <= 0 ||
    !Number.isFinite(config.fps) ||
    config.fps > 60 ||
    !Object.values(lines).every(
      (v) => Array.isArray(v) && v.every((t) => typeof t === "string"),
    )
  )
    throw Error("Invalid configuration");
  if (!document.getElementById("mf-style")) {
    const css = document.createElement("link");
    css.id = "mf-style";
    css.dataset.new = "";
    css.rel = "stylesheet";
    css.href = new URL("../character/companion.css", import.meta.url);
    await new Promise((resolve, reject) => {
      css.onload = resolve;
      css.onerror = () => {
        css.remove();
        reject();
      };
      document.head.append(css);
    });
  }
  return (dock, hide) => companion(dock, config, lines, hide);
}
