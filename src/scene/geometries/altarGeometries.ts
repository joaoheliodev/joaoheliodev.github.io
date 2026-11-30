import {
  ExtrudeGeometry,
  LatheGeometry,
  Shape,
  Vector2,
  type BufferAttribute,
  type BufferGeometry,
} from 'three';

/* --------------------------------------------------------------------------
   Sculpted Procedural Altar & Hardware Geometry Builders
   -------------------------------------------------------------------------- */

export function createRoundedRectShape(width: number, height: number, radius: number): Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);
  const shape = new Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

export function normalizeBoxUVs(geom: BufferGeometry, w: number, d: number): void {
  const pos = geom.attributes.position as BufferAttribute;
  const uv = geom.attributes.uv as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / w + 0.5, pos.getZ(i) / d + 0.5);
  }
  uv.needsUpdate = true;
}

export function buildRoundedSlabGeometry(
  w: number,
  d: number,
  h: number,
  radius: number,
  bevel: number
): BufferGeometry {
  const innerW = Math.max(0.05, w - bevel * 2);
  const innerD = Math.max(0.05, d - bevel * 2);
  const innerH = Math.max(0.01, h - bevel * 2);
  const shape = createRoundedRectShape(innerW, innerD, Math.max(0.02, radius - bevel));

  const geom = new ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 12,
  });

  geom.rotateX(-Math.PI / 2);
  geom.center();
  normalizeBoxUVs(geom, w, d);
  geom.computeVertexNormals();
  return geom;
}

export function buildCounterHousingGeometry(): BufferGeometry {
  const w = 0.76;
  const h = 0.36;
  const d = 0.16;
  const bevel = 0.022;
  const shape = createRoundedRectShape(w - bevel * 2, h - bevel * 2, 0.055);
  const geom = new ExtrudeGeometry(shape, {
    depth: d - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function buildPillowyKeyGeometry(): BufferGeometry {
  const w = 0.84;
  const d = 0.74;
  const bevel = 0.056;
  const innerW = w - bevel * 2;
  const innerD = d - bevel * 2;
  const shape = createRoundedRectShape(innerW, innerD, 0.13);

  const geom = new ExtrudeGeometry(shape, {
    depth: 0.21,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 12,
  });

  geom.rotateX(-Math.PI / 2);
  geom.center();

  const pos = geom.attributes.position as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0) {
      const t = y / 0.16;
      const taper = 1 - t * 0.095;
      pos.setXYZ(i, x * taper, y, z * taper);
    }
  }
  pos.needsUpdate = true;
  normalizeBoxUVs(geom, w, d);
  geom.computeVertexNormals();
  return geom;
}

export function buildBrassFootGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.001, 0),
    new Vector2(0.16, 0),
    new Vector2(0.17, 0.025),
    new Vector2(0.11, 0.055),
    new Vector2(0.13, 0.08),
    new Vector2(0.1, 0.11),
    new Vector2(0.001, 0.11),
  ];
  const geom = new LatheGeometry(pts, 20);
  geom.computeVertexNormals();
  return geom;
}

export function buildCandlestickGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.001, 0),
    new Vector2(0.15, 0),
    new Vector2(0.155, 0.015),
    new Vector2(0.11, 0.03),
    new Vector2(0.058, 0.046),
    new Vector2(0.052, 0.064),
    new Vector2(0.125, 0.075),
    new Vector2(0.135, 0.092),
    new Vector2(0.112, 0.096),
    new Vector2(0.075, 0.078),
    new Vector2(0.001, 0.078),
  ];
  const geom = new LatheGeometry(pts, 24);
  geom.computeVertexNormals();
  return geom;
}

export function buildCandleWaxGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.001, 0.074),
    new Vector2(0.066, 0.074),
    new Vector2(0.065, 0.24),
    new Vector2(0.06, 0.345),
    new Vector2(0.056, 0.365),
    new Vector2(0.042, 0.362),
    new Vector2(0.018, 0.348),
    new Vector2(0.001, 0.346),
  ];
  const geom = new LatheGeometry(pts, 20);
  geom.computeVertexNormals();
  return geom;
}

export function buildFlameTeardropGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.001, 0),
    new Vector2(0.019, 0.007),
    new Vector2(0.027, 0.024),
    new Vector2(0.022, 0.05),
    new Vector2(0.01, 0.078),
    new Vector2(0.002, 0.099),
    new Vector2(0.001, 0.102),
  ];
  const geom = new LatheGeometry(pts, 16);
  geom.computeVertexNormals();
  return geom;
}

export function buildWaxSealGeometry(): BufferGeometry {
  const pts = [
    new Vector2(0.001, 0),
    new Vector2(0.184, 0),
    new Vector2(0.192, 0.012),
    new Vector2(0.176, 0.036),
    new Vector2(0.148, 0.052),
    new Vector2(0.122, 0.046),
    new Vector2(0.106, 0.034),
    new Vector2(0.001, 0.034),
  ];
  const geom = new LatheGeometry(pts, 32);
  const pos = geom.attributes.position as BufferAttribute;
  const uv = geom.attributes.uv as BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / 0.39 + 0.5, 0.5 - pos.getZ(i) / 0.39);
  }
  uv.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

export function buildRomanStylusGeometry(): BufferGeometry {
  // Classical Roman bronze graphium/stilus: fine writing point -> turned grip -> flat wax-erasing spatula
  const pts = [
    new Vector2(0.001, -0.36),
    new Vector2(0.006, -0.29),
    new Vector2(0.013, -0.18),
    new Vector2(0.016, -0.02),
    new Vector2(0.021, 0.02),
    new Vector2(0.014, 0.05),
    new Vector2(0.015, 0.24),
    new Vector2(0.026, 0.31),
    new Vector2(0.028, 0.35),
    new Vector2(0.001, 0.36),
  ];
  const geom = new LatheGeometry(pts, 16);
  geom.rotateZ(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

export function buildScrollKnobGeometry(): BufferGeometry {
  // Turned umbilical horn/bronze finial at each end of the rolled manuscript scroll
  const pts = [
    new Vector2(0.001, 0),
    new Vector2(0.034, 0),
    new Vector2(0.038, 0.025),
    new Vector2(0.022, 0.05),
    new Vector2(0.03, 0.08),
    new Vector2(0.016, 0.11),
    new Vector2(0.001, 0.115),
  ];
  const geom = new LatheGeometry(pts, 16);
  geom.computeVertexNormals();
  return geom;
}
