export const outfits = ["professional", "cyber", "developer", "galaxy"];
export const qualities = ["auto", "low", "medium", "high"];
export const bounded = (n, a, b) => Math.max(a, Math.min(b, n));
export function preferences(config) {
  const allowed = {
    outfit: outfits,
    quality: qualities,
    size: [0.8, 1, 1.25, 1.5],
    volume: [0.25, 0.5, 0.75, 1],
  };
  const state = {
    size: config.size,
    outfit: config.outfit,
    quality: config.quality,
    thoughts: config.thoughts,
    volume: 0.5,
    sound: false,
    voice: false,
    mini: false,
    paused: false,
  };
  function set(key, value) {
    if (!Object.hasOwn(state, key)) return false;
    if (
      allowed[key] ? !allowed[key].includes(value) : typeof value !== "boolean"
    )
      return false;
    state[key] = value;
    return true;
  }
  try {
    for (const [key, value] of Object.entries(
      JSON.parse(localStorage.getItem("mf-preferences") || "{}"),
    ))
      set(key, value);
  } catch {}
  return {
    state,
    change(k, v) {
      if (!set(k, v)) return false;
      try {
        localStorage.setItem("mf-preferences", JSON.stringify(state));
      } catch {}
      return true;
    },
  };
}
export function audio(state) {
  let context,
    spoken,
    unlocked = false;
  function stop() {
    if (spoken) window.speechSynthesis?.cancel();
    spoken = null;
  }
  function unlock() {
    unlocked = true;
    if (state.sound && window.AudioContext) {
      try {
        context ??= new AudioContext();
        context.resume().catch(() => {});
      } catch {}
    }
  }
  function say(text, requested) {
    if (!unlocked) return;
    if (state.sound && context?.state === "running") {
      const t = context.currentTime,
        o = context.createOscillator(),
        g = context.createGain();
      o.frequency.setValueAtTime(620, t);
      o.frequency.exponentialRampToValueAtTime(280, t + 0.085);
      g.gain.setValueAtTime(0.045 * state.volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(context.destination);
      o.start();
      o.stop(t + 0.13);
    }
    if (requested && state.voice && window.speechSynthesis) {
      const local = speechSynthesis
        .getVoices()
        .find((v) => v.localService && v.lang.startsWith("en"));
      if (!local) return;
      stop();
      spoken = new SpeechSynthesisUtterance(text);
      spoken.voice = local;
      spoken.volume = state.volume;
      spoken.onend = () => {
        spoken = null;
      };
      speechSynthesis.speak(spoken);
    }
  }
  return {
    stop,
    unlock,
    say,
    destroy() {
      stop();
      context?.close();
    },
  };
}
