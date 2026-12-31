// Y up, +Z towards the visitor. One vertex-painted skin with joint-local pivots.
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { validateBytes } from "gltf-validator";
import { writeFileSync } from "node:fs";
import { clips } from "./clips.js";
global.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const pi = Math.PI,
  V = (...xyz) => new T.Vector3(...xyz);
const skin = 0xbc7047,
  warm = 0xcf8055,
  shadow = 0x8e402e,
  black = 0x16131e,
  hair = 0x211a24,
  beard = 0x301d1d,
  suit = 0x202436,
  lapel = 0x373c52,
  pant = 0x1b1e2a,
  shirt = 0x10111b,
  mint = 0x50f1c0,
  steel = 0xacb6cd;
for (const low of [false, true]) {
  const pos = [],
    colors = [],
    indices = [],
    weights = [],
    faces = [],
    uv = [],
    joints = [],
    pivots = {},
    bones = {};
  function bone(name, parent, x, y, z) {
    const b = (bones[name] = new T.Bone());
    b.name = name;
    joints.push(b);
    pivots[name] = V(x, y, z);
    b.position.copy(pivots[name]);
    if (parent) {
      b.position.sub(pivots[parent]);
      bones[parent].add(b);
    }
  }
  let nFace = false;
  function add(j, c, g, blend) {
    const off = pos.length / 3,
      rgb = new T.Color(c),
      id = joints.indexOf(bones[j]);
    if (id < 0) throw Error(j);
    for (let i = 0; i < g.attributes.position.count; i++) {
      let a = V().fromBufferAttribute(g.attributes.position, i);
      pos.push(...a.toArray());
      const tint = rgb.clone();
      if (
        j === "Head" &&
        c === warm &&
        a.z < 0.56 &&
        a.y < 3.59 &&
        a.z !== 0 &&
        nFace
      ) {
        const line = 3.107 + 0.33 * a.x * a.x + 0.22 * Math.max(0, 0.445 - a.z);
        tint.lerp(
          new T.Color(beard),
          1 - T.MathUtils.smoothstep(a.y, line - 0.025, line + 0.021),
        );
      }
      colors.push(...tint.toArray());
      uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
      const w = blend ? T.MathUtils.smoothstep(a.y, blend[1], blend[2]) : 0;
      indices.push(
        w === 1 ? 0 : id,
        w > 0 ? joints.indexOf(bones[blend[0]]) : 0,
        0,
        0,
      );
      weights.push(1 - w, w, 0, 0);
    }
    for (const i of g.index.array) faces.push(i + off);
  }
  function oval(j, c, x, y, z, w, h, d, tilt = 0, n = 12, yaw = 0) {
    n = Math.max(6, low ? Math.round(n * 0.63) : n);
    add(
      j,
      c,
      new T.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.66)))
        .scale(w, h, d)
        .rotateZ(tilt)
        .rotateY(yaw)
        .translate(x, y, z),
    );
  }
  function strip(j, c, r, pts, n = 10) {
    add(
      j,
      c,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((p) => V(...p))),
        low ? Math.max(3, n >> 1) : n,
        r,
        low ? 4 : 7,
      ),
    );
  }
  // Cross sections are [height,width,depth,centerZ,centerX]. Rounded tailoring and cheek contours.
  function form(j, c, rings, count = 20, blend, sculpt) {
    const n = low ? Math.ceil(count * 0.63) : count;
    const g = new T.PlaneGeometry(1, 1, n, rings.length - 1);
    const a = g.attributes.position;
    rings.forEach(([y, w, d, z = 0, x = 0], k) => {
      for (let i = 0; i <= n; i++) {
        const t = (0.5 - i / n) * 2 * pi;
        let p = V(x + w * Math.sin(t), y, z + d * Math.cos(t));
        if (sculpt) sculpt(p);
        a.setXYZ(k * (n + 1) + i, ...p.toArray());
      }
    });
    add(j, c, g, blend);
  }
  function panel(j, c, points) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points.flat(), 3));
    g.setAttribute(
      "uv",
      new T.Float32BufferAttribute(
        points.flatMap(([x, y]) => [x, y]),
        2,
      ),
    );
    const f = [];
    for (let i = 1; i < points.length - 1; i++) f.push(0, i, i + 1);
    g.setIndex(f);
    add(j, c, g);
  }
  bone("Root", null, 0, 0, 0);
  bone("Pelvis", "Root", 0, 1.64, 0);
  bone("Spine", "Pelvis", 0, 1.83, 0);
  bone("Chest", "Spine", 0, 2.33, 0);
  bone("Neck", "Chest", 0, 2.84, 0);
  bone("Head", "Neck", 0, 3.14, 0);
  bone("Hair", "Head", 0, 4, 0);
  bone("Jaw", "Head", 0, 3.27, 0.46);
  nFace = true;
  form(
    "Head",
    warm,
    [
      [2.979, 0.045, 0.04, 0.2],
      [3.009, 0.214, 0.245, 0.139],
      [3.09, 0.36, 0.372, 0.07],
      [3.145, 0.439, 0.41, 0.043],
      [3.195, 0.492, 0.437, 0.015],
      [3.269, 0.533, 0.476, 0.007],
      [3.36, 0.573, 0.501],
      [3.51, 0.609, 0.535],
      [3.64, 0.61, 0.54],
      [3.79, 0.608, 0.544],
      [3.98, 0.589, 0.51],
      [4.13, 0.53, 0.47],
      [4.27, 0.36, 0.34],
      [4.34, 0.015, 0.025],
    ],
    56,
    null,
    (p) => {
      if (p.z > 0)
        p.z +=
          0.027 *
          Math.exp(
            -(
              ((Math.abs(p.x) - 0.31) / 0.14) ** 2 +
              ((p.y - 3.47) / 0.12) ** 2
            ),
          );
    },
  );
  nFace = false;
  oval("Neck", skin, 0, 2.985, 0, 0.201, 0.245, 0.19);
  form(
    "Head",
    beard,
    [
      [2.956, 0.008, 0.012, 0.205],
      [2.965, 0.155, 0.182, 0.183],
      [3.005, 0.25, 0.26, 0.145],
      [3.081, 0.387, 0.381, 0.07],
      [3.18, 0.504, 0.448, 0.014],
      [3.31, 0.561, 0.47, 0],
      [3.43, 0.602, 0.445, -0.019],
    ],
    38,
    null,
    (p) => {
      if (p.z > 0.12) p.z -= Math.max(0, p.y - 3.13) * 0.7;
    },
  );
  oval("Jaw", beard, 0, 3.078, 0.449, 0.121, 0.058, 0.018);
  oval("Head", skin, 0, 3.526, 0.49, 0.081, 0.143, 0.078);
  oval("Head", 0xda8b5d, 0, 3.461, 0.547, 0.1, 0.073, 0.088, 0, 18);
  bone("Mouth", "Jaw", 0, 3.227, 0.488);
  for (const [color, y, h, d] of [
    [0x531c20, 3.219, 0.044, 0.489],
    [0xfff6dd, 3.228, 0.02, 0.504],
    [0xbe5753, 3.198, 0.012, 0.5],
  ]) {
    const g = new T.SphereGeometry(1, 20, 10).scale(
      color === 0x531c20 ? 0.17 : 0.128,
      h,
      0.021,
    );
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i);
      a.setY(i, a.getY(i) + 1.1 * x * x);
      a.setZ(i, a.getZ(i) - 0.73 * x * x);
    }
    add("Mouth", color, g.translate(0, y, d));
  }
  // Hair cap and overlapping tapered locks.
  oval("Hair", black, 0, 4.025, -0.041, 0.656, 0.463, 0.579, 0, 28);
  for (let i = 0; i < 13; i++) {
    const t = (i * 2 * pi) / 13;
    oval(
      "Hair",
      i % 2 ? hair : 0x1a1622,
      0.53 * Math.sin(t),
      4.114 + 0.069 * Math.sin(3 * t),
      0.462 * Math.cos(t),
      0.176,
      0.212,
      0.157,
      0.5 * Math.cos(t),
      14,
      t,
    );
  }
  for (let i = -3; i <= 3; i++) {
    let x = i * 0.144,
      y = 4.302 + 0.11 * Math.cos(i * 0.75),
      z = 0.18 + 0.036 * Math.cos(i);
    oval(
      "Hair",
      i % 2 ? 0x241d2a : hair,
      x,
      y,
      z,
      0.191,
      0.16,
      0.249,
      -0.62,
      16,
    );
  }
  for (let i = -3; i <= 3; i++) {
    let x = i * 0.152,
      y = 4.131 + 0.082 * Math.sin(i * 1.22 + 0.53),
      z = 0.55 - 0.55 * x * x;
    oval(
      "Hair",
      i % 2 ? 0x1a1520 : hair,
      x,
      y,
      z,
      0.159,
      0.186,
      0.136,
      -0.49 + 0.55 * Math.sin(i * 2),
      16,
    );
    strip(
      "Hair",
      0x35293a,
      0.011,
      [
        [x - 0.106, y - 0.063, z + 0.085],
        [x - 0.06, y + 0.07, z + 0.123],
        [x + 0.041, y + 0.131, z + 0.07],
      ],
      7,
    );
  }
  for (let i = 0; i < 14; i++) {
    const x = 0.49 * Math.sin(i * 3.78),
      y = 4.235 + 0.132 * Math.cos(i * 2.1),
      z = 0.492 - 0.48 * x * x;
    oval(
      "Hair",
      i % 3 === 0 ? 0x302634 : hair,
      x,
      y,
      z,
      0.112,
      0.13,
      0.155,
      i,
      13,
    );
  }
  // Torso, lapels and pocket details.
  form("Pelvis", pant, [
    [1.454, 0.1, 0.1],
    [1.495, 0.31, 0.18],
    [1.639, 0.382, 0.246],
    [1.89, 0.35, 0.222],
  ]);
  form(
    "Chest",
    suit,
    [
      [1.598, 0.371, 0.226],
      [1.625, 0.406, 0.25],
      [1.82, 0.391, 0.251],
      [2.04, 0.365, 0.231],
      [2.32, 0.411, 0.275],
      [2.59, 0.467, 0.28],
      [2.747, 0.473, 0.253],
      [2.836, 0.37, 0.195],
      [2.89, 0.165, 0.157],
    ],
    26,
    ["Spine", 1.82, 2.42],
  );
  panel("Chest", shirt, [
    [-0.223, 2.83, 0.225],
    [0, 2.075, 0.295],
    [0.223, 2.83, 0.225],
    [0, 2.92, 0.258],
  ]);
  for (const y of [2.58, 2.406, 2.22, 2.003, 1.8])
    oval(
      "Chest",
      y < 2.1 ? steel : lapel,
      0,
      y,
      y < 2.1 ? 0.253 : 0.291,
      0.019,
      0.019,
      0.012,
      0,
      8,
    );
  for (const s of [-1, 1]) {
    const side = s === 1 ? "L" : "R";
    const joint = (name, parent, x, y, z = 0) =>
      bone(name + side, bones[parent] ? parent : parent + side, s * x, y, z);
    oval(
      "Head",
      skin,
      s * 0.589,
      3.494,
      -0.003,
      0.115,
      0.169,
      0.092,
      -s * 0.16,
    );
    oval("Head", shadow, s * 0.627, 3.49, 0.061, 0.052, 0.103, 0.035, s * 0.25);
    oval("Head", warm, s * 0.6, 3.456, 0.084, 0.036, 0.064, 0.02);
    oval(
      "Hair",
      black,
      s * 0.545,
      3.854,
      0.011,
      0.099,
      0.273,
      0.238,
      s * 0.047,
    );
    oval("Head", shadow, s * 0.064, 3.429, 0.596, 0.026, 0.014, 0.012);
    oval(
      "Head",
      beard,
      s * 0.11,
      3.335,
      0.512,
      0.129,
      0.037,
      0.04,
      -s * 0.16,
      16,
    );
    strip("Head", beard, 0.014, [
      [s * 0.026, 3.352, 0.54],
      [s * 0.157, 3.329, 0.526],
      [s * 0.239, 3.313, 0.477],
    ]);
    joint("Eye", "Head", 0.233, 3.647, 0.492);
    joint("Iris", "Eye", 0.218, 3.65, 0.554);
    joint("Brow", "Head", 0.24, 3.841, 0.494);
    const eye = "Eye" + side,
      iris = "Iris" + side;
    oval(
      eye,
      0xfff5e7,
      s * 0.233,
      3.65,
      0.491,
      0.163,
      0.12,
      0.078,
      0,
      22,
      s * 0.33,
    );
    oval(
      iris,
      0x381d18,
      s * 0.221,
      3.645,
      0.546,
      0.097,
      0.104,
      0.046,
      0,
      18,
      s * 0.31,
    );
    oval(iris, 0x110d16, s * 0.216, 3.66, 0.571, 0.069, 0.081, 0.033, 0, 16);
    oval(
      iris,
      0xffffff,
      s * 0.219 - 0.035,
      3.704,
      0.605,
      0.026,
      0.026,
      0.012,
      0,
      10,
    );
    oval(
      iris,
      0xffdda6,
      s * 0.22 + 0.035,
      3.613,
      0.603,
      0.011,
      0.011,
      0.006,
      0,
      7,
    );
    strip(eye, black, 0.015, [
      [s * 0.083, 3.681, 0.555],
      [s * 0.157, 3.76, 0.549],
      [s * 0.278, 3.771, 0.491],
      [s * 0.382, 3.704, 0.448],
      [s * 0.4, 3.665, 0.429],
    ]);
    strip(eye, shadow, 0.008, [
      [s * 0.136, 3.564, 0.55],
      [s * 0.244, 3.52, 0.5],
      [s * 0.349, 3.566, 0.44],
    ]);
    strip("Brow" + side, black, 0.036, [
      [s * 0.087, 3.838, 0.554],
      [s * 0.213, 3.869, 0.525],
      [s * 0.31, 3.869, 0.473],
      [s * 0.399, 3.851, 0.408],
    ]);
    oval(
      "Brow" + side,
      black,
      s * 0.09,
      3.838,
      0.554,
      0.035,
      0.036,
      0.033,
      0,
      8,
    );
    // Tailoring
    const poly = (c, pts) =>
      panel(
        "Chest",
        c,
        pts.map(([x, y, z]) => [s * x, y, z]),
      );
    poly(lapel, [
      [0.168, 2.899, 0.191],
      [0.358, 2.732, 0.183],
      [0.273, 2.65, 0.254],
      [0, 2.048, 0.304],
    ]);
    poly(0x303449, [
      [0.273, 2.65, 0.254],
      [0.339, 2.595, 0.235],
      [0, 2.048, 0.304],
    ]);
    poly(0x252939, [
      [0.016, 2.777, 0.281],
      [0.112, 2.674, 0.263],
      [0.18, 2.876, 0.227],
    ]);
    strip("Chest", 0x52556c, 0.007, [
      [s * 0.312, 2.62, 0.265],
      [s * 0.154, 2.37, 0.294],
      [0, 2.051, 0.306],
    ]);
    strip(
      "Spine",
      lapel,
      0.013,
      [
        [s * 0.164, 1.94, 0.221],
        [s * 0.321, 1.92, 0.149],
      ],
      4,
    );
    // Arms and individually articulated digits.
    joint("Shoulder", "Chest", 0.354, 2.705);
    joint("Arm", "Shoulder", 0.445, 2.661);
    joint("Elbow", "Arm", 0.538, 2.209, 0.009);
    joint("Hand", "Elbow", 0.586, 1.761, 0.057);
    form(
      "Elbow" + side,
      suit,
      [
        [1.766, 0.116, 0.117, 0.06, s * 0.585],
        [1.8, 0.134, 0.128, 0.053, s * 0.579],
        [2.07, 0.137, 0.138, 0.028, s * 0.551],
        [2.14, 0.129, 0.144, 0, s * 0.541],
        [2.175, 0.15, 0.143, 0.01, s * 0.538],
        [2.21, 0.143, 0.149, 0.008, s * 0.537],
        [2.247, 0.158, 0.158, 0, s * 0.532],
        [2.48, 0.148, 0.168, 0, s * 0.496],
        [2.68, 0.146, 0.164, 0, s * 0.437],
        [2.76, 0.113, 0.125, 0, s * 0.417],
        [2.803, 0.04, 0.051, 0, s * 0.394],
      ],
      16,
      ["Arm" + side, 2.105, 2.29],
    );
    oval("Elbow" + side, lapel, s * 0.582, 1.788, 0.053, 0.136, 0.042, 0.134);
    if (s === 1) {
      oval("ElbowL", steel, 0.58, 1.742, 0.053, 0.122, 0.045, 0.118);
      oval("ElbowL", shirt, 0.6, 1.751, 0.158, 0.072, 0.074, 0.027);
      oval("ElbowL", mint, 0.6, 1.751, 0.18, 0.049, 0.052, 0.009);
    }
    oval("Hand" + side, warm, s * 0.592, 1.648, 0.069, 0.109, 0.127, 0.105);
    for (let i = 0; i < 4; i++) {
      let x = 0.525 + i * 0.045;
      joint("Finger" + i, "Hand", x, 1.623, 0.104);
      oval(
        "Finger" + i + side,
        warm,
        s * x,
        1.57 + (i === 3 ? 0.024 : 0),
        0.107,
        0.033,
        0.083,
        0.054,
        0,
        8,
      );
    }
    joint("Thumb", "Hand", 0.517, 1.684, 0.122);
    oval(
      "Thumb" + side,
      warm,
      s * 0.498,
      1.64,
      0.144,
      0.046,
      0.085,
      0.045,
      -s * 0.45,
    );
    // Hips and trouser folds, sneaker outsole, laces.
    joint("Thigh", "Pelvis", 0.194, 1.617);
    joint("Shin", "Thigh", 0.217, 0.964, 0.044);
    joint("Foot", "Shin", 0.229, 0.282);
    joint("Toe", "Foot", 0.229, 0.129, 0.213);
    form(
      "Shin" + side,
      pant,
      [
        [0.226, 0.135, 0.133, 0, s * 0.23],
        [0.267, 0.164, 0.153, 0, s * 0.227],
        [0.294, 0.151, 0.14, 0.018, s * 0.231],
        [0.351, 0.167, 0.148, 0, s * 0.233],
        [0.632, 0.154, 0.178, -0.01, s * 0.22],
        [0.883, 0.16, 0.17, 0.029, s * 0.216],
        [0.922, 0.168, 0.182, 0.042, s * 0.217],
        [0.97, 0.156, 0.165, 0.053, s * 0.218],
        [1.032, 0.173, 0.183, 0.045, s * 0.211],
        [1.393, 0.194, 0.211, 0.01, s * 0.2],
        [1.609, 0.193, 0.203, 0, s * 0.193],
        [1.692, 0.153, 0.172, 0, s * 0.193],
      ],
      18,
      ["Thigh" + side, 0.866, 1.047],
    );
    form("Foot" + side, shirt, [
      [0.07, 0.18, 0.301, 0.103, s * 0.233],
      [0.124, 0.188, 0.315, 0.1, s * 0.233],
      [0.192, 0.183, 0.296, 0.096, s * 0.233],
      [0.229, 0.173, 0.237, 0.056, s * 0.233],
      [0.305, 0.155, 0.167, -0.016, s * 0.233],
      [0.333, 0.132, 0.12, -0.023, s * 0.233],
    ]);
    form("Foot" + side, steel, [
      [0.006, 0.156, 0.271, 0.108, s * 0.233],
      [0.022, 0.187, 0.309, 0.109, s * 0.233],
      [0.065, 0.194, 0.319, 0.108, s * 0.233],
      [0.083, 0.188, 0.31, 0.108, s * 0.233],
    ]);
    for (const y of [0.166, 0.2, 0.234])
      strip(
        "Foot" + side,
        y === 0.166 ? mint : lapel,
        0.013,
        [
          [s * 0.14, y, 0.525 - y],
          [s * 0.228, y + 0.01, 0.605 - y * 1.12],
          [s * 0.313, y, 0.525 - y],
        ],
        6,
      );
  }
  // Mint shield and brass rim.
  panel("Chest", mint, [
    [0.239, 2.592, 0.285],
    [0.297, 2.558, 0.286],
    [0.297, 2.491, 0.286],
    [0.239, 2.444, 0.287],
    [0.181, 2.491, 0.289],
    [0.181, 2.558, 0.287],
  ]);
  oval("Chest", shirt, 0.239, 2.53, 0.29, 0.021, 0.022, 0.009, 0, 8);
  const g = new T.BufferGeometry();
  for (const [name, array, size] of [
    ["position", pos, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
    ["skinWeight", weights, 4],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(array, size));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  g.setIndex(faces);
  g.computeVertexNormals();
  // Relative lip-corner and vowel shapes. The jaw and lid bones remain independent.
  g.morphTargetsRelative = true;
  const mouth = joints.indexOf(bones.Mouth);
  g.morphAttributes.position = ["Frown", "Purse"].map((name) => {
    const delta = new T.Float32BufferAttribute(new Float32Array(pos.length), 3);
    delta.name = name;
    for (let i = 0; i < delta.count; i++) {
      if (indices[4 * i] !== mouth) continue;
      const x = pos[i * 3];
      if (name === "Frown") delta.setY(i, -2.25 * x * x);
      else delta.setXYZ(i, -0.25 * x, -1.1 * x * x, 0.024);
    }
    return delta;
  });
  const mesh = new T.SkinnedMesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.7,
      side: T.DoubleSide,
    }),
  );
  mesh.name = "MiniFasal";
  mesh.add(bones.Root);
  mesh.updateMatrixWorld();
  mesh.bind(new T.Skeleton(joints));
  const animations = clips(T);
  const buffer = new Uint8Array(
    await new GLTFExporter().parseAsync(mesh, { binary: true, animations }),
  );
  const file =
    "../../assets/character/mini-fasal" + (low ? "-low" : "") + ".glb";
  const { issues } = await validateBytes(buffer);
  console.log(
    file,
    buffer.length,
    faces.length / 3,
    "triangles",
    joints.length,
    "bones",
    issues.numErrors,
    "errors",
    issues.numWarnings,
    "warnings",
    issues.messages.slice(0, 2),
  );
  if (issues.numErrors || issues.numWarnings) throw Error("Invalid model");
  writeFileSync(file, buffer);
}
