import { Color, Matrix4, Object3D, Vector2, Vector3 } from 'three';
import { TESSERAE } from '../../data/tesseraeData';
import { LAYER_COLORS } from '../../textures/palette';

// Pre-allocated scratch Three.js instances outside render loop (zero per-frame GC).
// Note: IncenseSmokeField maintains its own isolated WISP_DUMMY so anisotropic wisp scaling
// never leaks into SCRATCH_OBJ across static InstancedMesh setup effects.
export const SCRATCH_OBJ = new Object3D();
export const SCRATCH_PARENT = new Object3D();
export const SCRATCH_CHILD = new Object3D();
export const SCRATCH_MAT4 = new Matrix4();
export const SCRATCH_COLOR = new Color();
export const SCRATCH_LOOKAT = new Vector3(0, 0.15, 0);
export const MARBLE_NORMAL_SCALE = new Vector2(0.45, 0.45);
export const ENGRAVED_NORMAL_SCALE = new Vector2(0.55, 0.55);

// Immutable pre-parsed Color map per tessera skill ID (O2-08: zero .find / Color.set in useFrame)
export const DEFAULT_GLOW_COLOR = new Color('#E4C774');
export const SKILL_GLOW_COLORS: ReadonlyMap<string, Color> = new Map(
  TESSERAE.map((item) => [item.id, new Color(LAYER_COLORS[item.layer])])
);
