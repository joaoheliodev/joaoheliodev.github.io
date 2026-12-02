import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  MathUtils,
  NormalBlending,
  TorusGeometry,
  type Group,
  type InstancedMesh,
  type Texture,
} from 'three';
import type { ThemeMode } from '../../data/codexData';
import {
  createBasilicaFloorTexture,
  createLightShaftTexture,
  createSoftRoseWindowTexture,
  type BronzeTextureSet,
  type MarbleTextureSet,
} from '../../textures';
import {
  APSE_CENTER,
  APSE_RADIUS,
  ARCH_COUNT,
  ARCH_RADIUS,
  COL_ANGLES_DEG,
  COL_COUNT,
  COL_SHAFT_H,
  COL_Y_BASE,
  COL_Y_CAP,
  FRAME_PRIORITY_UPDATE,
  ROSETTE_COUNT,
} from '../constants';
import {
  buildAtticBaseGeometry,
  buildCompositeCapitalGeometry,
  buildFlutedColumnGeometry,
} from '../geometries/architectureGeometries';
import {
  MARBLE_NORMAL_SCALE,
  SCRATCH_CHILD,
  SCRATCH_MAT4,
  SCRATCH_OBJ,
  SCRATCH_PARENT,
} from '../lib/scratch';
import type { SanctuaryMetrics } from '../types';

/* --------------------------------------------------------------------------
   2. Instanced Classical Fluted Roman Apse, Opus Sectile Floor & Rosa Vitrea
      (O2-08: 7 Roman arches + 7 inner friezes instanced; frustum culling enabled)
   -------------------------------------------------------------------------- */
export function CathedralBackdrop3D({
  theme,
  textureVersion: _textureVersion,
  columnRadialSegs,
  columnHeightSegs,
  marbleTextures,
  bronzeTextures,
  candleHaloTex,
  metricsRef,
  reducedMotionRef,
}: {
  theme: ThemeMode;
  textureVersion: number;
  columnRadialSegs: 40 | 60;
  columnHeightSegs: 4 | 6;
  marbleTextures: MarbleTextureSet;
  bronzeTextures: BronzeTextureSet;
  candleHaloTex: Texture;
  metricsRef: RefObject<SanctuaryMetrics>;
  reducedMotionRef: RefObject<boolean>;
}) {
  const backdropRef = useRef<Group>(null);
  const roseGroupRef = useRef<Group>(null);
  const lanternLRef = useRef<Group>(null);
  const lanternRRef = useRef<Group>(null);

  // 12 static InstancedMesh refs (columns, ribs, rosettes, keystones + 2 arch sets)
  const plinthInstRef = useRef<InstancedMesh>(null);
  const baseInstRef = useRef<InstancedMesh>(null);
  const shaftInstRef = useRef<InstancedMesh>(null);
  const astragalInstRef = useRef<InstancedMesh>(null);
  const capitalInstRef = useRef<InstancedMesh>(null);
  const abacusInstRef = useRef<InstancedMesh>(null);
  const ribInstRef = useRef<InstancedMesh>(null);
  const rosetteStoneInstRef = useRef<InstancedMesh>(null);
  const rosetteBronzeInstRef = useRef<InstancedMesh>(null);
  const keystoneInstRef = useRef<InstancedMesh>(null);
  const archOuterInstRef = useRef<InstancedMesh>(null);
  const archInnerInstRef = useRef<InstancedMesh>(null);

  const roseTex = createSoftRoseWindowTexture(theme);
  const shaftTex = createLightShaftTexture(theme);
  const floorTex = createBasilicaFloorTexture(theme);

  const plinthGeo = useMemo(() => new BoxGeometry(0.96, 0.24, 0.96), []);
  const atticBaseGeo = useMemo(() => buildAtticBaseGeometry(), []);
  const flutedColGeo = useMemo(
    () => buildFlutedColumnGeometry(COL_SHAFT_H, columnRadialSegs, columnHeightSegs),
    [columnRadialSegs, columnHeightSegs]
  );
  const astragalGeo = useMemo(() => new TorusGeometry(0.34, 0.045, 8, 22), []);
  const capitalGeo = useMemo(() => buildCompositeCapitalGeometry(), []);
  const abacusGeo = useMemo(() => new BoxGeometry(0.94, 0.14, 0.94), []);
  const ribGeo = useMemo(() => new TorusGeometry(3.2, 0.075, 8, 24, Math.PI * 0.44), []);
  const rosetteStoneGeo = useMemo(() => new CylinderGeometry(0.24, 0.24, 0.14, 20), []);
  const rosetteBronzeGeo = useMemo(() => new CylinderGeometry(0.14, 0.15, 0.19, 16), []);
  const keystoneGeo = useMemo(() => new BoxGeometry(0.21, 0.34, 0.38), []);
  const archOuterGeo = useMemo(() => new TorusGeometry(ARCH_RADIUS, 0.17, 12, 26, Math.PI), []);
  const archInnerGeo = useMemo(
    () => new TorusGeometry(ARCH_RADIUS - 0.16, 0.06, 8, 22, Math.PI),
    []
  );

  useEffect(() => () => flutedColGeo.dispose(), [flutedColGeo]);

  useEffect(
    () => () => {
      plinthGeo.dispose();
      atticBaseGeo.dispose();
      astragalGeo.dispose();
      capitalGeo.dispose();
      abacusGeo.dispose();
      ribGeo.dispose();
      rosetteStoneGeo.dispose();
      rosetteBronzeGeo.dispose();
      keystoneGeo.dispose();
      archOuterGeo.dispose();
      archInnerGeo.dispose();
    },
    [
      plinthGeo,
      atticBaseGeo,
      astragalGeo,
      capitalGeo,
      abacusGeo,
      ribGeo,
      rosetteStoneGeo,
      rosetteBronzeGeo,
      keystoneGeo,
      archOuterGeo,
      archInnerGeo,
    ]
  );

  const columns = useMemo(
    () =>
      COL_ANGLES_DEG.map((deg) => {
        const theta = -Math.PI / 4 + (deg * Math.PI) / 180;
        return {
          theta,
          x: APSE_CENTER[0] + Math.cos(theta) * APSE_RADIUS,
          z: APSE_CENTER[1] + Math.sin(theta) * APSE_RADIUS,
        };
      }),
    []
  );

  const arches = useMemo(() => {
    const items: { mx: number; mz: number; rotY: number; radius: number }[] = [];
    for (let i = 0; i < columns.length - 1; i++) {
      const a = columns[i];
      const b = columns[i + 1];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      items.push({
        mx: (a.x + b.x) * 0.5,
        mz: (a.z + b.z) * 0.5,
        rotY: Math.atan2(-dz, dx),
        radius: Math.hypot(dx, dz) * 0.5,
      });
    }
    return items;
  }, [columns]);

  // Populate static column & arch InstancedMesh matrices + computeBoundingSphere()
  useEffect(() => {
    let rIdx = 0;
    columns.forEach((col, i) => {
      SCRATCH_OBJ.position.set(col.x, COL_Y_BASE + 0.12, col.z);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      plinthInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);

      SCRATCH_OBJ.position.set(col.x, COL_Y_BASE + 0.16, col.z);
      SCRATCH_OBJ.updateMatrix();
      baseInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);

      SCRATCH_OBJ.position.set(col.x, COL_Y_BASE + COL_SHAFT_H * 0.5, col.z);
      SCRATCH_OBJ.updateMatrix();
      shaftInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);

      SCRATCH_OBJ.position.set(col.x, COL_Y_CAP - 0.14, col.z);
      SCRATCH_OBJ.rotation.set(Math.PI / 2, 0, 0);
      SCRATCH_OBJ.updateMatrix();
      astragalInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);

      SCRATCH_OBJ.position.set(col.x, COL_Y_CAP, col.z);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.updateMatrix();
      capitalInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);

      SCRATCH_OBJ.position.set(col.x, COL_Y_CAP + 0.25, col.z);
      SCRATCH_OBJ.updateMatrix();
      abacusInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);

      SCRATCH_PARENT.position.set(col.x, COL_Y_CAP + 1.85, col.z);
      SCRATCH_PARENT.rotation.set(0, -col.theta, 0);
      SCRATCH_PARENT.scale.setScalar(1);
      SCRATCH_PARENT.updateMatrix();

      SCRATCH_CHILD.position.set(-3.2, 0, 0);
      SCRATCH_CHILD.rotation.set(0, 0, 0);
      SCRATCH_CHILD.scale.setScalar(1);
      SCRATCH_CHILD.updateMatrix();

      SCRATCH_MAT4.multiplyMatrices(SCRATCH_PARENT.matrix, SCRATCH_CHILD.matrix);
      ribInstRef.current?.setMatrixAt(i, SCRATCH_MAT4);

      if (i > 0 && i < columns.length - 1) {
        SCRATCH_OBJ.position.set(col.x, COL_Y_CAP + 1.08, col.z);
        SCRATCH_OBJ.rotation.set(0, -col.theta, Math.PI / 2);
        SCRATCH_OBJ.scale.setScalar(1);
        SCRATCH_OBJ.updateMatrix();
        rosetteStoneInstRef.current?.setMatrixAt(rIdx, SCRATCH_OBJ.matrix);
        rosetteBronzeInstRef.current?.setMatrixAt(rIdx, SCRATCH_OBJ.matrix);
        rIdx++;
      }
    });

    arches.forEach((arch, idx) => {
      SCRATCH_OBJ.position.set(arch.mx, COL_Y_CAP + 0.3, arch.mz);
      SCRATCH_OBJ.rotation.set(0, arch.rotY, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      archOuterInstRef.current?.setMatrixAt(idx, SCRATCH_OBJ.matrix);
      archInnerInstRef.current?.setMatrixAt(idx, SCRATCH_OBJ.matrix);

      SCRATCH_PARENT.position.set(arch.mx, COL_Y_CAP + 0.3, arch.mz);
      SCRATCH_PARENT.rotation.set(0, arch.rotY, 0);
      SCRATCH_PARENT.scale.setScalar(1);
      SCRATCH_PARENT.updateMatrix();

      SCRATCH_CHILD.position.set(0, arch.radius + 0.03, 0);
      SCRATCH_CHILD.rotation.set(0, 0, 0);
      SCRATCH_CHILD.scale.setScalar(1);
      SCRATCH_CHILD.updateMatrix();

      SCRATCH_MAT4.multiplyMatrices(SCRATCH_PARENT.matrix, SCRATCH_CHILD.matrix);
      keystoneInstRef.current?.setMatrixAt(idx, SCRATCH_MAT4);
    });

    [
      plinthInstRef,
      baseInstRef,
      shaftInstRef,
      astragalInstRef,
      capitalInstRef,
      abacusInstRef,
      ribInstRef,
      rosetteStoneInstRef,
      rosetteBronzeInstRef,
      keystoneInstRef,
      archOuterInstRef,
      archInnerInstRef,
    ].forEach((ref) => {
      if (ref.current) {
        ref.current.instanceMatrix.needsUpdate = true;
        ref.current.computeBoundingSphere();
      }
    });
  }, [arches, columns, flutedColGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const backdrop = backdropRef.current;
    const rose = roseGroupRef.current;
    const elapsed = state.clock.elapsedTime;

    if (!reducedMotionRef.current) {
      if (rose) rose.rotation.z += dt * 0.015;
      if (lanternLRef.current) lanternLRef.current.rotation.z = Math.sin(elapsed * 0.75) * 0.035;
      if (lanternRRef.current) {
        lanternRRef.current.rotation.z = Math.sin(elapsed * 0.75 + 1.4) * 0.035;
      }
      if (backdrop) {
        const scrollProg = window.scrollY / metricsRef.current.maxScroll;
        backdrop.rotation.y = MathUtils.damp(backdrop.rotation.y, scrollProg * 0.12, 2.0, dt);
        backdrop.position.y = MathUtils.damp(backdrop.position.y, scrollProg * 0.65, 2.0, dt);
      }
    }
  }, FRAME_PRIORITY_UPDATE);

  const stoneCol = theme === 'dark' ? '#1E2A48' : '#EDE3CC';
  const trimStone = theme === 'dark' ? '#162039' : '#E3D6B8';
  const goldTrim = theme === 'dark' ? '#C49F42' : '#A6832E';
  const arcSpan = (154 * Math.PI) / 180;
  const arcRotY = (122 * Math.PI) / 180;

  return (
    <group ref={backdropRef}>
      {/* Grounded Roman Opus Sectile Nave Pavement Framed Beneath Altar */}
      <mesh position={[0, -0.54, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[6.2, 64]} />
        <meshStandardMaterial
          map={floorTex}
          transparent
          opacity={theme === 'dark' ? 0.36 : 0.28}
          roughness={0.58}
          metalness={0.08}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={1}
        />
      </mesh>

      {/* Curved Roman Apse Stylobate Floor Ledge */}
      <group
        position={[APSE_CENTER[0], COL_Y_BASE - 0.18, APSE_CENTER[1]]}
        rotation={[0, arcRotY, 0]}
      >
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[APSE_RADIUS, 0.56, 12, 52, arcSpan]} />
          <meshStandardMaterial
            map={marbleTextures.map}
            normalMap={marbleTextures.normalMap}
            normalScale={MARBLE_NORMAL_SCALE}
            roughnessMap={marbleTextures.roughnessMap}
            color={trimStone}
            roughness={0.78}
            metalness={0.1}
          />
        </mesh>
      </group>

      {/* Curved Upper Entablature Cornice Spanning Above the Arches */}
      <group
        position={[APSE_CENTER[0], COL_Y_CAP + 1.85, APSE_CENTER[1]]}
        rotation={[0, arcRotY, 0]}
      >
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[APSE_RADIUS, 0.28, 12, 52, arcSpan]} />
          <meshStandardMaterial
            map={marbleTextures.map}
            normalMap={marbleTextures.normalMap}
            normalScale={MARBLE_NORMAL_SCALE}
            roughnessMap={marbleTextures.roughnessMap}
            color={stoneCol}
            roughness={0.68}
            metalness={0.14}
          />
        </mesh>
      </group>

      {/* Curved Overhead Apse Semi-Dome Collector Rib + Center Vault Boss */}
      <group
        position={[APSE_CENTER[0], COL_Y_CAP + 4.98, APSE_CENTER[1]]}
        rotation={[0, arcRotY, 0]}
      >
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[5.0, 0.08, 10, 48, arcSpan]} />
          <meshStandardMaterial
            map={marbleTextures.map}
            normalMap={marbleTextures.normalMap}
            normalScale={MARBLE_NORMAL_SCALE}
            color={stoneCol}
            roughness={0.72}
            metalness={0.12}
          />
        </mesh>
      </group>
      <mesh position={[APSE_CENTER[0] + 3.55, COL_Y_CAP + 4.98, APSE_CENTER[1] - 3.55]}>
        <cylinderGeometry args={[0.36, 0.36, 0.18, 20]} />
        <meshStandardMaterial
          color={goldTrim}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          roughness={0.36}
          metalness={0.85}
        />
      </mesh>

      {/* Instanced 8 Classical Fluted Roman Columns, Capitals, Vault Ribs & Spandrel Rosettes */}
      <instancedMesh ref={plinthInstRef} args={[plinthGeo, undefined, COL_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          color={trimStone}
          roughness={0.72}
          metalness={0.1}
        />
      </instancedMesh>

      <instancedMesh ref={baseInstRef} args={[atticBaseGeo, undefined, COL_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          roughnessMap={marbleTextures.roughnessMap}
          color={stoneCol}
          roughness={0.64}
          metalness={0.14}
        />
      </instancedMesh>

      <instancedMesh ref={shaftInstRef} args={[flutedColGeo, undefined, COL_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          roughnessMap={marbleTextures.roughnessMap}
          color={stoneCol}
          roughness={0.58}
          metalness={0.14}
        />
      </instancedMesh>

      <instancedMesh ref={astragalInstRef} args={[astragalGeo, undefined, COL_COUNT]}>
        <meshStandardMaterial
          color={goldTrim}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          bumpScale={0.008}
          roughness={0.36}
          metalness={0.85}
        />
      </instancedMesh>

      <instancedMesh ref={capitalInstRef} args={[capitalGeo, undefined, COL_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          roughnessMap={marbleTextures.roughnessMap}
          color={stoneCol}
          roughness={0.62}
          metalness={0.14}
        />
      </instancedMesh>

      <instancedMesh ref={abacusInstRef} args={[abacusGeo, undefined, COL_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          color={trimStone}
          roughness={0.68}
          metalness={0.12}
        />
      </instancedMesh>

      <instancedMesh ref={ribInstRef} args={[ribGeo, undefined, COL_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          color={stoneCol}
          roughness={0.72}
          metalness={0.12}
        />
      </instancedMesh>

      <instancedMesh ref={rosetteStoneInstRef} args={[rosetteStoneGeo, undefined, ROSETTE_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          color={trimStone}
          roughness={0.62}
          metalness={0.16}
        />
      </instancedMesh>

      <instancedMesh
        ref={rosetteBronzeInstRef}
        args={[rosetteBronzeGeo, undefined, ROSETTE_COUNT]}
      >
        <meshStandardMaterial
          color={goldTrim}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          roughness={0.38}
          metalness={0.78}
        />
      </instancedMesh>

      {/* Instanced 7 Arch Bronze Keystones + 7 Outer Arches + 7 Inner Arch Friezes */}
      <instancedMesh ref={keystoneInstRef} args={[keystoneGeo, undefined, ARCH_COUNT]}>
        <meshStandardMaterial
          color={goldTrim}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          bumpScale={0.008}
          roughness={0.4}
          metalness={0.78}
        />
      </instancedMesh>

      <instancedMesh ref={archOuterInstRef} args={[archOuterGeo, undefined, ARCH_COUNT]}>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          roughnessMap={marbleTextures.roughnessMap}
          color={stoneCol}
          roughness={0.64}
          metalness={0.14}
        />
      </instancedMesh>

      <instancedMesh ref={archInnerInstRef} args={[archInnerGeo, undefined, ARCH_COUNT]}>
        <meshStandardMaterial color={trimStone} roughness={0.72} metalness={0.12} />
      </instancedMesh>

      {/* 2 Suspended Votive Lanterns Beneath Arches #1 and #5 */}
      {[1, 5].map((archIdx) => {
        const arch = arches[archIdx];
        if (!arch) return null;
        return (
          <group
            key={`apse-lantern-${archIdx}`}
            position={[arch.mx, COL_Y_CAP + 0.3, arch.mz]}
            rotation={[0, arch.rotY, 0]}
          >
            <group
              ref={archIdx === 1 ? lanternLRef : lanternRRef}
              position={[0, arch.radius - 0.08, 0]}
            >
              <mesh position={[0, -0.675, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 1.35, 6]} />
                <meshStandardMaterial color={goldTrim} metalness={0.86} roughness={0.34} />
              </mesh>
              <mesh position={[0, -1.36, 0]}>
                <coneGeometry args={[0.16, 0.14, 12]} />
                <meshStandardMaterial color={goldTrim} metalness={0.86} roughness={0.32} />
              </mesh>
              <mesh position={[0, -1.52, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 0.22, 12]} />
                <meshStandardMaterial
                  color="#FFD08A"
                  emissive="#FFAD4D"
                  emissiveIntensity={theme === 'dark' ? 1.45 : 0.7}
                  transparent
                  opacity={0.88}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, -1.66, 0]}>
                <cylinderGeometry args={[0.14, 0.06, 0.1, 12]} />
                <meshStandardMaterial color={goldTrim} metalness={0.86} roughness={0.32} />
              </mesh>
              <sprite position={[0, -1.52, 0]} scale={[0.75, 0.75, 1]}>
                <spriteMaterial
                  map={candleHaloTex}
                  transparent
                  blending={AdditiveBlending}
                  depthWrite={false}
                  toneMapped={false}
                  opacity={theme === 'dark' ? 0.55 : 0.22}
                />
              </sprite>
            </group>
          </group>
        );
      })}

      {/* Distant Mist-Veiled Cathedral Rose Window (Rosa Vitrea) + Volumetric Light Shafts */}
      <group position={[7.8, -3.2, -7.8]} rotation={[0, -Math.PI / 4, 0]}>
        <mesh>
          <torusGeometry args={[2.56, 0.16, 12, 48]} />
          <meshStandardMaterial color={stoneCol} roughness={0.68} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0, -0.02]}>
          <torusGeometry args={[2.38, 0.04, 8, 48]} />
          <meshStandardMaterial color={goldTrim} roughness={0.4} metalness={0.78} />
        </mesh>

        <group ref={roseGroupRef} position={[0, 0, -0.04]}>
          <mesh>
            <circleGeometry args={[2.42, 48]} />
            <meshBasicMaterial
              map={roseTex}
              transparent
              opacity={theme === 'dark' ? 0.5 : 0.3}
              depthWrite={false}
              toneMapped={false}
              side={DoubleSide}
            />
          </mesh>
        </group>

        <mesh position={[-0.75, -2.5, 0.75]} rotation={[0.22, 0, -0.14]}>
          <planeGeometry args={[2.4, 5.8]} />
          <meshBasicMaterial
            map={shaftTex}
            transparent
            opacity={theme === 'dark' ? 0.085 : 0.042}
            blending={theme === 'dark' ? AdditiveBlending : NormalBlending}
            depthWrite={false}
            toneMapped={false}
            side={DoubleSide}
          />
        </mesh>
        <mesh position={[0.75, -2.5, 0.75]} rotation={[0.22, 0, 0.14]}>
          <planeGeometry args={[2.4, 5.8]} />
          <meshBasicMaterial
            map={shaftTex}
            transparent
            opacity={theme === 'dark' ? 0.07 : 0.036}
            blending={theme === 'dark' ? AdditiveBlending : NormalBlending}
            depthWrite={false}
            toneMapped={false}
            side={DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
