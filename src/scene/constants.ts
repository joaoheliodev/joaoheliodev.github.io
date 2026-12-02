export const MOTE_COUNT = 160;
export const WISP_COUNT = 16;

// R3F useFrame priorities MUST stay <= 0: in @react-three/fiber, any subscriber with
// priority > 0 increments state.internal.priority and disables automatic gl.render(scene, camera).
export const FRAME_PRIORITY_RESET = -20;
export const FRAME_PRIORITY_UPDATE = -10;
export const FRAME_PRIORITY_POST = 0;

// Camera screen-space basis for position = [-7.2, 7.6, 7.6] looking at [0, 0.15, 0]
export const ISO_RIGHT: [number, number, number] = [0.726, 0, 0.688];
export const ISO_UP: [number, number, number] = [-0.398, 0.815, 0.42];
export const ISO_FORWARD: [number, number, number] = [0.56, -0.579, -0.591];

export function screenOffset(right: number, up: number, depth = 0): [number, number, number] {
  return [
    right * ISO_RIGHT[0] + up * ISO_UP[0] + depth * ISO_FORWARD[0],
    right * ISO_RIGHT[1] + up * ISO_UP[1] + depth * ISO_FORWARD[1],
    right * ISO_RIGHT[2] + up * ISO_UP[2] + depth * ISO_FORWARD[2],
  ];
}

// Classical Roman Apse architectural constants
export const APSE_CENTER: [number, number] = [0.8, -0.8];
export const APSE_RADIUS = 7.6;
export const COL_ANGLES_DEG = [-77, -55, -33, -11, 11, 33, 55, 77] as const;
export const COL_COUNT = COL_ANGLES_DEG.length;
export const ROSETTE_COUNT = COL_COUNT - 2; // 6 interior spandrel medallions
export const ARCH_COUNT = COL_COUNT - 1; // 7 arches
// Uniform 22° spacing -> exact half-chord radius for all 7 semicircular Roman arches
export const ARCH_RADIUS = APSE_RADIUS * Math.sin((11 * Math.PI) / 180);
export const COL_Y_BASE = -7.7;
export const COL_SHAFT_H = 5.2;
export const COL_Y_CAP = COL_Y_BASE + COL_SHAFT_H;

// Sanctuary Monolith hardware counts & static coordinates
export const SPOKE_COUNT = 12;
export const LAUREL_COUNT = 12;
export const TRIGLYPH_COUNT = 12;
export const FOOT_POSITIONS: [number, number, number][] = [
  [-2.42, -0.37, -1.8],
  [2.42, -0.37, -1.8],
  [-2.42, -0.37, 1.8],
  [2.42, -0.37, 1.8],
];
export const FINIAL_POSITIONS: [number, number, number][] = [
  [-2.34, 0.185, -1.7],
  [2.34, 0.185, -1.7],
  [-2.34, 0.185, 1.7],
  [2.34, 0.185, 1.7],
];
export const FRONT_TRIGLYPHS = [-1.8, -1.2, -0.6, 0, 0.6, 1.2, 1.8] as const;
export const SIDE_TRIGLYPHS = [-1.2, -0.6, 0, 0.6, 1.2] as const;

// Static module-scope 3x4 tessera key coordinates (O2-06: prevents per-render array allocation)
export const KEY_POSITIONS: readonly [number, number, number][] = Array.from(
  { length: 12 },
  (_, idx): [number, number, number] => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    return [(col - 1.5) * 1.02, 0, -0.88 + row * 0.9];
  }
);
