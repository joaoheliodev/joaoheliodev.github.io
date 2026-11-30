import {
  BackSide,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { ThemeMode } from '../data/codexData';

/* --------------------------------------------------------------------------
   1. Procedural HDR Cathedral Softbox IBL Environment (PMREM)
   -------------------------------------------------------------------------- */

export function createCathedralEnvironmentMap(
  gl: WebGLRenderer,
  theme: ThemeMode
): { texture: Texture; dispose: () => void } {
  const pmrem = new PMREMGenerator(gl);
  const envScene = new Scene();

  const tempGeos: BufferGeometry[] = [];
  const tempMats: Material[] = [];

  const domeGeo = new SphereGeometry(24, 24, 16);
  const domeMat = new MeshBasicMaterial({
    color: theme === 'dark' ? '#12192D' : '#EDE4CF',
    side: BackSide,
  });
  envScene.add(new Mesh(domeGeo, domeMat));
  tempGeos.push(domeGeo);
  tempMats.push(domeMat);

  const panels: {
    pos: [number, number, number];
    size: [number, number];
    rgb: [number, number, number];
  }[] =
    theme === 'dark'
      ? [
          { pos: [-12, 11, -6], size: [10, 7], rgb: [2.6, 2.1, 1.45] },
          { pos: [12, 8, 9], size: [10, 8], rgb: [1.1, 1.35, 2.0] },
          { pos: [-11, 14, -4], size: [10, 3.2], rgb: [1.35, 1.25, 1.1] },
          { pos: [0, 16, 0], size: [12, 12], rgb: [1.15, 1.24, 1.45] },
          { pos: [0, -10, 2], size: [16, 16], rgb: [0.55, 0.48, 0.34] },
          { pos: [9, 3, -11], size: [8, 10], rgb: [2.2, 1.72, 0.92] },
        ]
      : [
          { pos: [-12, 11, -6], size: [10, 7], rgb: [1.75, 1.65, 1.42] },
          { pos: [12, 8, 9], size: [10, 8], rgb: [1.15, 1.22, 1.36] },
          { pos: [-11, 14, -4], size: [10, 3.2], rgb: [1.05, 1.0, 0.92] },
          { pos: [0, 16, 0], size: [12, 12], rgb: [1.3, 1.28, 1.24] },
          { pos: [0, -10, 2], size: [16, 16], rgb: [0.95, 0.88, 0.72] },
          { pos: [9, 3, -11], size: [8, 10], rgb: [1.55, 1.34, 0.94] },
        ];

  panels.forEach((p) => {
    const geo = new PlaneGeometry(p.size[0], p.size[1]);
    const mat = new MeshBasicMaterial({
      color: new Color(p.rgb[0], p.rgb[1], p.rgb[2]),
      side: DoubleSide,
    });
    const mesh = new Mesh(geo, mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    tempGeos.push(geo);
    tempMats.push(mat);
  });

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  tempGeos.forEach((g) => g.dispose());
  tempMats.forEach((m) => m.dispose());

  return {
    texture: rt.texture,
    dispose: () => rt.dispose(),
  };
}
