import {
  BufferGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  MathUtils,
  PlaneGeometry,
  Vector2,
  type BufferAttribute,
} from 'three';

/* --------------------------------------------------------------------------
   Classical Roman Architectural & Atmospheric Particle Geometry Builders
   -------------------------------------------------------------------------- */

export function buildFlutedColumnGeometry(
  height: number,
  requestedRadialSegs = 60,
  heightSegs = 6
): BufferGeometry {
  // MUST remain an exact multiple of 20 so all 20 classical flutes sample symmetrically!
  const radialSegs = Math.max(20, Math.round(requestedRadialSegs / 20) * 20);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let row = 0; row <= heightSegs; row++) {
    const v = row / heightSegs;
    const y = (v - 0.5) * height;
    const entasis = 1 + 0.04 * Math.sin(v * Math.PI * 0.85) - 0.11 * v;
    const endFade =
      MathUtils.smoothstep(v, 0.015, 0.065) * (1 - MathUtils.smoothstep(v, 0.935, 0.985));
    const baseR = 0.345 * entasis;

    for (let col = 0; col <= radialSegs; col++) {
      const u = col / radialSegs;
      const theta = u * Math.PI * 2;
      const fluteDepth = 0.023 * Math.pow(Math.abs(Math.sin(theta * 10)), 0.78) * endFade;
      const r = baseR - fluteDepth;
      positions.push(Math.cos(theta) * r, y, Math.sin(theta) * r);
      uvs.push(u * 2, v * 3);
    }
  }

  const stride = radialSegs + 1;
  for (let row = 0; row < heightSegs; row++) {
    for (let col = 0; col < radialSegs; col++) {
      const a = row * stride + col;
      const b = a + 1;
      const c = (row + 1) * stride + col;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

export function buildAtticBaseGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.001, 0),
    new Vector2(0.46, 0),
    new Vector2(0.46, 0.08),
    new Vector2(0.43, 0.11),
    new Vector2(0.44, 0.16),
    new Vector2(0.39, 0.21),
    new Vector2(0.35, 0.26),
    new Vector2(0.39, 0.31),
    new Vector2(0.38, 0.37),
    new Vector2(0.34, 0.42),
    new Vector2(0.001, 0.44),
  ];
  const geom = new LatheGeometry(pts, 28);
  geom.computeVertexNormals();
  return geom;
}

export function buildCompositeCapitalGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.001, -0.14),
    new Vector2(0.32, -0.14),
    new Vector2(0.35, -0.11),
    new Vector2(0.31, -0.07),
    new Vector2(0.35, 0.02),
    new Vector2(0.44, 0.14),
    new Vector2(0.47, 0.19),
    new Vector2(0.47, 0.25),
    new Vector2(0.001, 0.26),
  ];
  const geom = new LatheGeometry(pts, 28);
  geom.computeVertexNormals();
  return geom;
}

export function buildMoteGeometry(): BufferGeometry {
  const geom = new PlaneGeometry(0.32, 0.22, 3, 2);
  const pos = geom.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 7) * 0.022 + x * y * 0.16);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}
