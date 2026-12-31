export function clips(T) {
  const result = [];
  for (const [name, duration, curves] of [
    [
      "Wave",
      1.6,
      {
        ArmL: [0, 1.6, 2, 1.85, 2, 1.8, 0],
        ElbowL: [0, 0.7, 0.22, 0.94, 0.22, 0.6, 0],
        Head: [0, 0, 0.13, 0],
      },
    ],
    [
      "Walk",
      0.94,
      {
        ThighL: [0.52, 0, -0.52, 0, 0.52],
        ThighR: [-0.52, 0, 0.52, 0, -0.52],
        ShinL: [0.1, 0.72, 0.09, 0.13, 0.1],
        ShinR: [0.09, 0.13, 0.1, 0.72, 0.09],
        ArmL: [-0.41, 0, 0.41, 0, -0.41],
        ArmR: [0.41, 0, -0.41, 0, 0.41],
      },
    ],
    [
      "Run",
      0.65,
      {
        ThighL: [0.75, 0, -1, 0, 0.75],
        ThighR: [-1, 0, 0.75, 0, -1],
        ShinL: [0.3, 1.45, 0.3, 0.4, 0.3],
        ShinR: [0.3, 0.4, 0.3, 1.45, 0.3],
        ArmL: [-0.54, 0.1, 0.92, 0.1, -0.54],
        ArmR: [0.92, 0.1, -0.54, 0.1, 0.92],
        ElbowL: [-1, -1],
        ElbowR: [-1, -1],
      },
    ],
    ["Bow", 1.3, { Chest: [0, 0.45, 0.45, 0], Head: [0, 0.3, 0] }],
    ["Nod", 0.85, { Head: [0, 0.2, 0, 0.18, 0] }],
    [
      "Dance",
      1.2,
      {
        Chest: [0, 0.21, 0, -0.21, 0],
        ArmL: [0.4, 2, 0.4, 0.2, 0.4],
        ArmR: [-0.4, -0.2, -0.4, -2, -0.4],
      },
    ],
  ]) {
    const tracks = Object.entries(curves).map(([joint, values]) => {
      const axis = ["Wave", "Dance"].includes(name)
        ? new T.Vector3(0, 0, 1)
        : new T.Vector3(1, 0, 0);
      return new T.QuaternionKeyframeTrack(
        joint + ".quaternion",
        values.map((_, i) => (i * duration) / (values.length - 1)),
        values.flatMap((v) =>
          new T.Quaternion().setFromAxisAngle(axis, v).toArray(),
        ),
      );
    });
    result.push(new T.AnimationClip(name, duration, tracks));
  }
  return result;
}
