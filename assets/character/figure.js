import * as T from "./three.js";
import { rig } from "./motion.js";
const cache = new Map();
async function load(level) {
  const file = "mini-fasal" + (level === "low" ? "-low" : "") + ".glb";
  if (!cache.has(file)) {
    const data = fetch(new URL(file, import.meta.url), {
      signal: AbortSignal.timeout(8500),
    }).then(async (r) => {
      if (!r.ok) throw Error("Model unavailable");
      const bytes = await r.arrayBuffer();
      if (
        bytes.byteLength > 4000000 ||
        new DataView(bytes).getUint32(0, true) !== 0x46546c67
      )
        throw Error("Invalid model");
      return bytes;
    });
    cache.set(file, data);
  }
  try {
    return await new T.GLTFLoader().parseAsync(await cache.get(file), "");
  } catch (e) {
    cache.delete(file);
    throw e;
  }
}
function disposeTree(obj) {
  obj.traverse((n) => {
    n.geometry?.dispose();
    n.material?.dispose();
    n.skeleton?.dispose();
  });
  obj.removeFromParent();
}
function accessories(bones) {
  let active = "",
    items = [];
  const addon = (parent, type, color, x, y, z, w, h, d, angle = 0) => {
    const geo =
      type === "box"
        ? new T.BoxGeometry()
        : type === "ring"
          ? new T.TorusGeometry(1, 0.1, 6, 22)
          : new T.SphereGeometry(1, 14, 8);
    const obj = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.47 }),
    );
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.x = angle;
    bones[parent].add(obj);
    items.push(obj);
  };
  return (action, outfit, accent) => {
    const prop = [
      "coffee",
      "hologram",
      "inspect",
      "laptop",
      "type",
      "read",
      "present",
      "shades",
    ].includes(action)
      ? action
      : "";
    const key = prop + outfit + accent;
    if (key === active) return;
    items.forEach(disposeTree);
    items = [];
    active = key;
    if (outfit === "developer") {
      for (const s of [-1, 1])
        addon("Head", "round", accent, s * 0.66, 0.42, 0, 0.095, 0.2, 0.2);
      addon("Head", "ring", 0x32384f, 0, 0.62, 0, 0.708, 0.72, 0.77);
    }
    if (outfit === "galaxy") {
      addon("Chest", "box", 0x7653e6, 0, 0.12, -0.25, 0.86, 0.85, 0.38);
      addon("Head", "ring", accent, 0, 0.63, 0, 0.85, 0.9, 0.39);
    }
    if (outfit === "cyber") {
      addon("Neck", "round", 0x373453, 0, -0.06, -0.21, 0.55, 0.28, 0.44);
      addon("Chest", "box", accent, 0, 0.04, 0.29, 0.23, 0.04, 0.05);
    }
    if (prop === "shades" || outfit === "cyber") {
      for (const s of [-1, 1])
        addon(
          "Head",
          "round",
          0x111327,
          s * 0.24,
          0.51,
          0.585,
          0.222,
          0.16,
          0.07,
        );
      addon("Head", "box", accent, 0, 0.53, 0.607, 0.14, 0.028, 0.022);
    }
    if (prop === "coffee") {
      addon("HandL", "box", 0xfff7dd, 0.04, 0.07, 0.11, 0.19, 0.22, 0.18);
      addon("HandL", "ring", accent, 0.126, 0.08, 0.127, 0.078, 0.07, 0.06);
    }
    if (prop === "inspect" || prop === "hologram") {
      addon("HandL", "ring", accent, 0.1, -0.07, 0.14, 0.22, 0.22, 0.22);
      if (prop === "hologram")
        addon("HandL", "round", 0x6f56eb, 0.1, -0.07, 0.14, 0.14, 0.14, 0.14);
    }
    if (prop === "present")
      addon("HandL", "box", 0xf1f8ff, 0, -0.11, 0.145, 0.37, 0.49, 0.027);
    if (["read", "laptop", "type"].includes(prop)) {
      addon("Chest", "box", 0x435574, 0, -0.33, 0.633, 0.97, 0.05, 0.48);
      addon(
        "Chest",
        "box",
        prop === "read" ? 0x4d428a : 0x283752,
        0,
        -0.16,
        0.84,
        0.97,
        0.44,
        0.045,
        0.29,
      );
      addon("Chest", "box", accent, 0, -0.15, 0.87, 0.19, 0.057, 0.04, 0.29);
    }
  };
}
export async function create(canvas, config, signal) {
  let level =
    config.quality === "auto"
      ? innerWidth <= 820 || navigator.connection?.saveData
        ? "low"
        : "high"
      : config.quality;
  const gltf = await load(level).catch((e) => {
    if (level === "low") throw e;
    level = "low";
    return load(level);
  });
  const model = gltf.scene;
  if (signal.aborted) {
    disposeTree(model);
    return;
  }
  const { pose, bones } = rig(model);
  const props = accessories(bones);
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: level !== "low",
    powerPreference: "low-power",
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2, 2, 5, -0.16, 0.01, 20);
  camera.position.z = 8;
  scene.add(model, new T.HemisphereLight(0xfffaff, 0xd2c3eb, 1.6));
  const lights = [];
  for (const [x, y, z, c, f] of [
    [-3, 5, 5, 0xffedd2, 2.1],
    [3, 4, -4, 0x9edaff, 3],
  ]) {
    const l = new T.DirectionalLight(c, f);
    l.position.set(x, y, z);
    scene.add(l);
    lights.push([l, f]);
  }
  const mixer = new T.AnimationMixer(model);
  let clip = null,
    ratio = level === "low" ? 1.3 : level === "medium" ? 1.55 : 2;
  function size() {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ratio));
    renderer.setSize(
      canvas.clientWidth || 160,
      canvas.clientHeight || 200,
      false,
    );
    renderer.render(scene, camera);
  }
  size();
  const observer = new ResizeObserver(size);
  observer.observe(canvas);
  return {
    level,
    clips: gltf.animations.map((a) => a.name),
    play(name) {
      const track = gltf.animations.find((c) => c.name === name);
      if (!track) return false;
      mixer.stopAllAction();
      clip = mixer.clipAction(track);
      clip.setLoop(T.LoopOnce, 1).reset().play();
      return true;
    },
    lower() {
      if (ratio > 1) {
        ratio = Math.max(1, ratio - 0.4);
        size();
      }
    },
    frame(state) {
      if (clip?.isRunning() && !state.still) mixer.update(state.dt);
      else pose(state);
      props(state.action, state.outfit, state.accent);
      for (const [l, i] of lights) l.intensity = i * state.lighting;
      model.rotation.y = state.yaw || 0;
      const zoom = state.zoom || 1;
      if (camera.zoom !== zoom) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
      return renderer.info.render;
    },
    destroy() {
      observer.disconnect();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      disposeTree(scene);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
