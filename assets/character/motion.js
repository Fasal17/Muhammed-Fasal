// Lid, left/right brow slope, mouth width and aperture, tilt, spine, open hands, tempo.
export const moods = {
  neutral: [1, 0, 0, 0.9, 0.45, 0, 0, 0, 1],
  happy: [0.92, 0.08, -0.08, 1.12, 0.9, 0.08, -0.03, 0.1, 1.15],
  excited: [1.1, 0.15, -0.14, 1.16, 1.55, -0.1, -0.07, 0.24, 1.45],
  laughing: [0.23, 0.09, -0.1, 1.15, 1.7, -0.14, 0.15, 0.25, 1.5],
  curious: [1.02, 0.29, 0.08, 0.68, 0.74, 0.24, 0.09, 0.06, 1],
  thinking: [0.87, 0.19, 0.1, 0.65, 0.28, -0.17, 0.07, 0, 0.83],
  confused: [0.93, 0.32, 0.21, 0.72, 0.46, -0.27, 0.01, 0.38, 1],
  surprised: [1.16, 0.17, -0.17, 0.52, 1.56, 0.06, -0.12, 0.31, 1.35],
  shocked: [1.21, 0.24, -0.24, 0.63, 1.78, 0, -0.2, 0.53, 1.52],
  proud: [0.91, -0.05, 0.05, 1.04, 0.6, -0.06, -0.1, 0.08, 0.83],
  confident: [0.94, 0.09, 0.08, 1, 0.5, 0.08, -0.06, 0.04, 0.92],
  shy: [0.78, 0.09, -0.1, 0.8, 0.42, -0.2, 0.17, -0.04, 0.8],
  embarrassed: [0.65, -0.09, 0.07, 0.93, 0.75, 0.21, 0.14, 0.02, 0.88],
  sleepy: [0.16, 0, 0, 0.59, 0.55, 0.19, 0.18, -0.03, 0.6],
  bored: [0.58, -0.05, -0.05, 0.73, 0.23, -0.13, 0.13, 0.03, 0.7],
  suspicious: [0.62, -0.25, -0.13, 0.7, 0.21, 0.12, 0.06, -0.04, 0.95],
  focused: [0.83, -0.17, 0.17, 0.75, 0.32, 0, 0.08, 0.02, 0.89],
  nervous: [1.07, 0.16, 0.18, 0.87, 0.66, 0.09, 0.13, 0.14, 1.3],
  relieved: [0.76, 0.09, -0.07, 1.04, 0.73, -0.11, -0.08, 0.1, 0.78],
  celebrating: [0.95, 0.13, -0.18, 1.18, 1.35, 0.14, -0.12, 0.5, 1.48],
  friendly: [1, 0.12, -0.05, 1.08, 0.86, -0.07, 0.01, 0.09, 1.04],
  annoyed: [0.7, -0.23, 0.18, 0.76, 0.19, 0.14, -0.03, 0.13, 1.17],
  impressed: [1.12, 0.18, 0.03, 0.57, 1.21, -0.18, -0.04, 0.21, 1.1],
  determined: [0.86, -0.2, 0.2, 0.89, 0.49, 0.02, 0.115, 0.12, 1.25],
  relaxed: [0.85, 0.01, -0.03, 0.97, 0.57, 0.12, -0.03, 0.06, 0.73],
};
export const gestures =
  "idle breathe wave nod shake walk run sneak turn step backward jump land crouch balance drag celebrate dance bow stretch adjust watch think scratch pocket cross tap yawn sleep wake sit coffee type laptop clap salute facepalm highfive shrug thumbs wink pointLeft pointRight pointUp pointDown present read inspect hologram shades shield peek catch clean dizzy talk".split(
    " ",
  );
const { sin, cos, PI } = Math;
export function rig(model) {
  const bones = {},
    rest = {};
  let face;
  model.traverse((o) => {
    if (o.morphTargetDictionary?.Frown !== undefined) face = o;
    if (o.isBone) {
      bones[o.name] = o;
      rest[o.name] = o.position.clone();
    }
  });
  if (!bones.Head || !bones.Mouth || !bones.IrisL)
    throw Error("Rig unavailable");
  let blinkAt = 2 + Math.random() * 3,
    eyeX = 0,
    eyeY = 0,
    headX = 0,
    headY = 0;
  function pose({
    time,
    age,
    dt,
    action,
    mood,
    x,
    y,
    facing,
    still,
    speed,
    phase,
    voice,
  }) {
    const [lid, bl, br, width, open, tilt, lean, spread, rate] =
      moods[mood] || moods.neutral;
    const t = still ? 0 : time * rate * speed,
      a = still ? 0.45 : age * speed;
    const sway = sin(t * 2.6),
      bounce = sin(a * 10),
      breath = 0.012 * sway;
    const lerp = (v, w, f = 10) => v + (w - v) * (1 - Math.exp(-dt * f));
    eyeX = still ? 0 : lerp(eyeX, x, 21);
    eyeY = still ? 0 : lerp(eyeY, y, 21);
    headX = still ? 0 : lerp(headX, eyeX, 5);
    headY = still ? 0 : lerp(headY, eyeY, 5);
    if (time > blinkAt + 0.19) blinkAt = time + 2.3 + Math.random() * 3.1;
    const blink = still
      ? 0
      : Math.max(0, 1 - Math.abs(time - blinkAt - 0.085) / 0.085);
    const rot = {
      Head: [headY * 0.31 + breath, headX * 0.5, tilt],
      Chest: [lean + breath, headX * 0.09, 0],
      Hair: [breath * 0.4, 0, 0],
      Root: [0, facing, 0],
    };
    const scale = {},
      offset = {},
      stride = phase ?? a * 8;
    let height = 0;
    for (const [s, i] of [
      ["L", 1],
      ["R", -1],
    ]) {
      let closed =
        action === "sleep" || (action === "wink" && i === 1 && a < 0.95)
          ? 1
          : blink;
      scale["Eye" + s] = [1, Math.max(0.045, lid * (1 - closed)), 1];
      scale["Iris" + s] = [1, closed > 0.8 ? 0.01 : 1, closed > 0.8 ? 0.01 : 1];
      offset["Iris" + s] = [eyeX * 0.042, -eyeY * 0.027, -i * eyeX * 0.012];
      rot["Brow" + s] = [0, 0, i === 1 ? bl : br];
      offset["Brow" + s] = [0, 0.17 * (lid - 1) + 0.012 * sway, 0];
      rot["Arm" + s] = [0.045, 0, i * (0.075 + spread + breath)];
      rot["Elbow" + s] = [-0.22, 0, 0];
      rot["Hand" + s] = [0, 0, i * 0.06];
      for (let k = 0; k < 4; k++) rot["Finger" + k + s] = [-0.12, 0, -i * 0.09];
      rot["Thumb" + s] = [0.03, 0, -i * 0.13];
    }
    if (face) {
      const frown = [
        "confused",
        "nervous",
        "annoyed",
        "bored",
        "suspicious",
      ].includes(mood);
      const purse = ["shocked", "surprised", "sleepy"].includes(mood);
      const values = face.morphTargetInfluences;
      for (const [name, target] of [
        ["Frown", frown ? 1 : 0],
        ["Purse", voice ? 0.42 + 0.38 * sin(t * 16) : purse ? 1 : 0],
      ]) {
        const index = face.morphTargetDictionary[name];
        values[index] = lerp(values[index], target);
      }
    }
    const mouth = voice ? 0.78 + 0.5 * sin(t * 21) : open;
    scale.Mouth = [width, mouth, 1];
    rot.Jaw = [(mouth - 0.6) * 0.055, 0, 0];
    offset.Chest = [0, breath, 0];
    rot.Pelvis = [0, 0.022 * sway, 0.018 * sway];
    const arms = (pitch, z, elbow, curl = 0) => {
      for (const [s, i] of [
        ["L", 1],
        ["R", -1],
      ]) {
        rot["Arm" + s] = [pitch, 0, i * z];
        rot["Elbow" + s] = [elbow, 0, i * curl];
      }
    };
    switch (action) {
      case "walk":
      case "run":
      case "step":
      case "sneak":
      case "backward": {
        const fast = action === "run",
          span = fast ? 0.89 : action === "sneak" ? 0.35 : 0.5;
        const u = action === "backward" ? -stride : stride;
        rot.Chest = [fast ? 0.22 : 0.05, -0.15 * cos(u), 0.025 * sin(u)];
        rot.Pelvis = [0, 0.105 * cos(u), 0.055 * sin(u)];
        rot.Hair[0] = 0.045 * sin(2 * u - 0.3);
        height = (fast ? 0.11 : 0.053) * -cos(2 * u) - (fast ? 0.09 : 0.07);
        for (const [s, i] of [
          ["L", 1],
          ["R", -1],
        ]) {
          const lift = Math.max(0, sin(u) * i),
            knee = 0.14 + lift * (fast ? 1.27 : 0.72);
          const thigh = i * span * cos(u) - 0.48 * knee;
          rot["Thigh" + s] = [thigh, 0, 0];
          rot["Shin" + s] = [knee, 0, 0];
          rot["Foot" + s] = [-thigh - knee + lift * 0.64, 0, 0];
          rot["Arm" + s] = [-i * span * cos(u), 0, i * 0.1];
          rot["Elbow" + s] = [fast ? -1.14 : -0.4 + 0.18 * i * cos(u), 0, 0];
        }
        break;
      }
      case "wave":
        rot.ArmL = [-0.28, 0, 1.91];
        rot.ElbowL = [-0.32, 0, 1.02 + 0.46 * sin(a * 12)];
        rot.HandL = [0, 0, 0.24 * sin(a * 12)];
        break;
      case "turn":
        rot.Root[1] = sin(a * 3) * 1.08;
        break;
      case "highfive":
        rot.ArmL = [-1.06, 0, 2.24];
        rot.ElbowL = [-0.58, 0, 0.31];
        break;
      case "celebrate":
      case "stretch":
      case "catch":
        arms(0, 2.43, -0.33, 0.21);
        height = action === "celebrate" ? 0.18 * Math.abs(bounce) : 0;
        break;
      case "drag":
        arms(-0.2, 2.37, 0.1, 0.38);
        rot.ThighR = [0.35 * sin(t * 13), 0, -0.25];
        rot.ThighL = [-0.35 * sin(t * 13), 0, 0.25];
        rot.ShinL = [0.38, 0, 0];
        break;
      case "jump":
      case "land":
      case "crouch": {
        const f =
          action === "jump"
            ? Math.max(0, sin((Math.min(a, 1) - 0.16) * 3.74))
            : 0;
        const bend =
          action === "land"
            ? Math.max(0, 1 - a * 2)
            : action === "jump"
              ? 0.4 + 0.6 * f
              : 1;
        height = 0.47 * f - 0.24 * bend;
        arms(0.25, 1.2 * f + 0.24, -0.7);
        for (const s of ["L", "R"]) {
          rot["Thigh" + s] = [-0.68 * bend, 0, 0];
          rot["Shin" + s] = [1.23 * bend, 0, 0];
          rot["Foot" + s] = [-0.55 * bend, 0, 0];
        }
        break;
      }
      case "dance":
        rot.Chest[2] = 0.19 * bounce;
        rot.Pelvis[1] = 0.23 * bounce;
        rot.ArmL = [-0.42, 0, 1.35 + bounce];
        rot.ArmR = [-0.42, 0, -1.35 + bounce];
        rot.Head[2] = -0.15 * bounce;
        height = 0.09 * Math.abs(bounce);
        break;
      case "balance":
      case "dizzy":
        arms(0, 1.43, -0.12);
        rot.Chest[2] = 0.19 * sin(a * 7);
        rot.Head[2] = 0.18 * cos(a * 8);
        break;
      case "bow":
        rot.Spine = [0.5, 0, 0];
        rot.Head[0] = 0.25;
        break;
      case "nod":
      case "talk":
        rot.Head[0] += 0.16 * sin(a * 8);
        break;
      case "shake":
        rot.Head[1] = 0.4 * sin(a * 9);
        break;
      case "peek":
        rot.Spine = [0, 0, 0.24];
        rot.Head[2] = 0.18;
        break;
      case "clap":
        arms(-1.19, -0.26, -0.42, -0.61 + 0.17 * sin(a * 15));
        break;
      case "cross":
      case "adjust":
      case "watch":
        arms(-0.4, -0.18, -1.38, -0.95);
        rot.Head[0] = action === "cross" ? -0.1 : 0.32;
        break;
      case "pocket":
        arms(0.16, -0.13, -0.43, -0.24);
        break;
      case "tap":
        rot.FootL = [-0.28 * Math.max(0, bounce), 0, 0];
        rot.Head[0] = 0.38;
        break;
      case "shrug":
        arms(-0.48, 0.74, -1.7, 0.39);
        offset.Chest[1] += 0.055;
        break;
      case "salute":
      case "shield":
      case "scratch":
      case "facepalm":
      case "yawn":
      case "think":
      case "coffee":
        rot.ArmL = [-1.18, 0, 0.38];
        rot.ElbowL = [-1.49, 0, -1.14];
        rot.Head[0] = 0.16;
        if (["salute", "shield", "scratch"].includes(action)) {
          rot.ArmL = [-1.65, 0, 1.18];
          rot.ElbowL = [-0.9, 0, 1.41];
        }
        if (action === "yawn") scale.Mouth = [0.65, 1.55, 1];
        break;
      case "thumbs":
        rot.ArmL = [-0.99, 0, 0.41];
        rot.ElbowL = [-1, 0, 0.2];
        rot.ThumbL = [0, 0, -1.42];
        break;
      case "sleep":
      case "sit":
      case "laptop":
      case "type":
      case "read":
        height = -0.72;
        rot.Head[0] = action === "sleep" ? 0.44 : 0.21;
        for (const s of ["L", "R"]) {
          rot["Thigh" + s] = [-1.41, 0, 0];
          rot["Shin" + s] = [1.28, 0, 0];
        }
        arms(-0.66, 0.01, -0.78, -0.48);
        if (action === "type" || action === "laptop")
          rot.HandL[0] = 0.32 * sin(t * 22);
        break;
      case "wake":
        arms(0.1, 1.82, -0.87, 0.42);
        rot.Head[0] = 0.13 * bounce;
        break;
      case "pointUp":
      case "pointLeft":
      case "pointRight":
      case "pointDown":
      case "present":
      case "inspect":
      case "hologram":
      case "clean": {
        const i = action === "pointLeft" ? -1 : 1,
          s = i === 1 ? "L" : "R";
        rot["Arm" + s] = [
          -0.38,
          0,
          i *
            (action === "pointUp"
              ? 2.65
              : action === "pointDown"
                ? 0.55
                : action === "clean"
                  ? 1.5 + 0.42 * bounce
                  : 1.42),
        ];
        for (let k = 1; k < 4; k++) rot["Finger" + k + s] = [-1.32, 0, 0];
        rot["Elbow" + s] = [-0.28, 0, i * 0.12];
        rot.Head[1] = i * 0.38;
        break;
      }
    }
    offset.Root = [0, height, 0];
    for (const [name, b] of Object.entries(bones)) {
      const angles = rot[name] || [0, 0, 0],
        pos = offset[name] || [0, 0, 0],
        size = scale[name] || [1, 1, 1];
      for (let i = 0; i < 3; i++) {
        const axis = "xyz"[i],
          k = still ? 10000 : name.startsWith("Eye") ? 55 : 20;
        b.rotation[axis] = lerp(b.rotation[axis], angles[i], k);
        b.position[axis] = lerp(b.position[axis], rest[name][axis] + pos[i], k);
        b.scale[axis] = lerp(b.scale[axis], size[i], k);
      }
    }
  }
  return { bones, pose };
}
