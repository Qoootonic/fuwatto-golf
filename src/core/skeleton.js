// 全キャラ共通の「標準の骨組み」。名前は VRM Humanoid と同じ。
// 座標: Y=上, Z=キャラの正面, +X=キャラの左手側（右打ちの飛球方向）。単位はメートル。
// 骨の位置は A ポーズ（腕を約50度下げた姿勢）で定義する。

const FINGERS = ['Index', 'Middle', 'Ring', 'Little'];
const SEG = ['Proximal', 'Intermediate', 'Distal'];

export const PARENT = { hips: null, spine: 'hips', chest: 'spine', upperChest: 'chest', neck: 'upperChest', head: 'neck' };
for (const s of ['left', 'right']) {
  Object.assign(PARENT, {
    [s + 'Shoulder']: 'upperChest', [s + 'UpperArm']: s + 'Shoulder', [s + 'LowerArm']: s + 'UpperArm', [s + 'Hand']: s + 'LowerArm',
    [s + 'UpperLeg']: 'hips', [s + 'LowerLeg']: s + 'UpperLeg', [s + 'Foot']: s + 'LowerLeg', [s + 'Toes']: s + 'Foot',
    [s + 'ThumbMetacarpal']: s + 'Hand', [s + 'ThumbProximal']: s + 'ThumbMetacarpal', [s + 'ThumbDistal']: s + 'ThumbProximal',
  });
  for (const f of FINGERS) SEG.forEach((g, i) => { PARENT[s + f + g] = i ? s + f + SEG[i - 1] : s + 'Hand'; });
}
export const BONES = Object.keys(PARENT);

// 任意の補助骨（ねじれをなめらかにする）。無いモデルでも動く。
export const HELPERS = {};
for (const s of ['left', 'right']) {
  HELPERS[s + 'UpperArmTwist0'] = s + 'UpperArm';
  HELPERS[s + 'UpperArmTwist1'] = s + 'UpperArm';
  HELPERS[s + 'LowerArmTwist1'] = s + 'LowerArm';
  HELPERS[s + 'LowerArmTwist2'] = s + 'LowerArm';
}

// 最低限必要な骨（これが無いモデルは読み込めない）
export const REQUIRED = ['hips', 'spine', 'head',
  ...['left', 'right'].flatMap((s) => ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map((b) => s + b))];

export const ARM_DOWN = (50 * Math.PI) / 180;

const SPEC = {
  female: {
    height: 1.64, headH: 0.252, chin: 1.392,
    hips: [0.925, 0], spine: [1.0, -0.002], chest: [1.105, -0.004], upperChest: [1.205, -0.008], neck: [1.325, -0.018], head: [1.412, -0.004],
    shoulder: [0.022, 1.29, -0.012], upperArm: [0.133, 1.283, -0.018], arm: [0.245, 0.222],
    leg: [0.079, 0.875, 0], knee: [0.076, 0.485, 0.006], ankle: [0.07, 0.082, -0.022], toe: [0.076, 0.022, 0.085],
    hand: 0.93, fingerR: 0.0072,
  },
  male: {
    height: 1.78, headH: 0.262, chin: 1.523,
    hips: [0.985, 0], spine: [1.065, -0.002], chest: [1.185, -0.004], upperChest: [1.3, -0.008], neck: [1.445, -0.02], head: [1.545, -0.004],
    shoulder: [0.026, 1.405, -0.012], upperArm: [0.175, 1.398, -0.018], arm: [0.272, 0.25],
    leg: [0.088, 0.935, 0], knee: [0.09, 0.52, 0.006], ankle: [0.088, 0.09, -0.025], toe: [0.096, 0.024, 0.1],
    hand: 1.08, fingerR: 0.0088,
  },
};

export function makeRig(gender) {
  const S = SPEC[gender];
  const J = {};
  for (const b of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head']) J[b] = [0, S[b][0], S[b][1]];
  for (const [s, k] of [['left', 1], ['right', -1]]) {
    const m = (p) => [p[0] * k, p[1], p[2]];
    J[s + 'Shoulder'] = m(S.shoulder);
    const ua = S.upperArm, ax = [Math.cos(ARM_DOWN), -Math.sin(ARM_DOWN), 0];
    const at = (d, up = 0, f = 0) => [ua[0] + ax[0] * d - ax[1] * up, ua[1] + ax[1] * d + ax[0] * up, ua[2] + f];
    const [L1, L2] = S.arm, w = L1 + L2, h = S.hand;
    J[s + 'UpperArm'] = m(at(0));
    J[s + 'LowerArm'] = m(at(L1));
    J[s + 'Hand'] = m(at(w));
    J[s + 'UpperArmTwist0'] = m(at(0.001)); J[s + 'UpperArmTwist1'] = m(at(L1 * 0.5));
    J[s + 'LowerArmTwist1'] = m(at(L1 + L2 * 0.5)); J[s + 'LowerArmTwist2'] = m(at(w - 0.001));
    // 指: [付け根までの距離, 前後位置, 3節の長さ, 開き角]
    const F = { Index: [0.082, 0.026, [0.036, 0.022, 0.019], 0.06], Middle: [0.085, 0.0075, [0.04, 0.025, 0.02], 0.01], Ring: [0.082, -0.011, [0.036, 0.023, 0.019], -0.045], Little: [0.075, -0.028, [0.028, 0.018, 0.017], -0.11] };
    for (const f of FINGERS) {
      const [d0, z0, len, sp] = F[f]; let d = d0, z = z0;
      SEG.forEach((g, i) => { J[s + f + g] = m(at(w + d * h, -0.001 * i * h, z * h)); d += len[i] * Math.cos(sp); z += len[i] * Math.sin(sp); });
      J['_' + s + f + 'Tip'] = m(at(w + d * h, -0.004 * h, z * h));
    }
    const T = [[0.018, -0.004, 0.02], [0.046, -0.01, 0.043], [0.071, -0.013, 0.058], [0.092, -0.015, 0.067]];
    ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'].forEach((b, i) => { J[s + b] = m(at(w + T[i][0] * h, T[i][1] * h, T[i][2] * h)); });
    J['_' + s + 'ThumbTip'] = m(at(w + T[3][0] * h, T[3][1] * h, T[3][2] * h));
    J[s + 'UpperLeg'] = m(S.leg); J[s + 'LowerLeg'] = m(S.knee); J[s + 'Foot'] = m(S.ankle); J[s + 'Toes'] = m(S.toe);
  }
  return { gender, S, J };
}
