import { memo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { MathUtils, type Group, type MeshStandardMaterial } from 'three';
import { createKeyTesseraPbrTextures, LAYER_COLORS } from '../../textures';
import { FRAME_PRIORITY_UPDATE } from '../constants';
import { ENGRAVED_NORMAL_SCALE, MARBLE_NORMAL_SCALE } from '../lib/scratch';
import type { StoneKeyProps } from '../types';

/* --------------------------------------------------------------------------
   3. Memoized Sculpted PBR Marble Key-Tessera with Low-Poly Hitbox Collider
      (O2-06 / O2-08: React.memo + 12-tri box collider + shared top/jewel geos)
   -------------------------------------------------------------------------- */
export const StoneKeyTile = memo(function StoneKeyTile({
  skill,
  position,
  theme,
  fontsReady,
  textureVersion: _textureVersion,
  keyGeometry,
  topPlaneGeo,
  jewelCapsuleGeo,
  hitboxGeo,
  hitboxMat,
  usePhysicalMaterial,
  marbleTextures,
  isSelected,
  isHovered,
  pressPulseRef,
  reducedMotionRef,
  residualRef,
  onHover,
  onSelect,
}: StoneKeyProps) {
  const keyRef = useRef<Group>(null);
  const matRef = useRef<MeshStandardMaterial>(null);
  const jewelMatRef = useRef<MeshStandardMaterial>(null);

  // O(1) lookup from SanctuaryTextureStore (re-evaluated when _textureVersion bumps)
  const facePbr = createKeyTesseraPbrTextures(skill, theme, fontsReady);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const group = keyRef.current;
    const mat = matRef.current;
    const jewelMat = jewelMatRef.current;
    if (!group || !mat) return;

    const pressedAt = pressPulseRef.current?.[skill.id] ?? 0;
    const isPressedRecently = performance.now() - pressedAt < 250;

    const targetY = isPressedRecently
      ? 0.19
      : isHovered
        ? 0.375
        : isSelected
          ? 0.355
          : 0.335;

    if (reducedMotionRef.current) {
      group.position.y = targetY;
    } else {
      group.position.y = MathUtils.damp(group.position.y, targetY, 16, dt);
    }

    const targetEmissive = isPressedRecently
      ? 0.36
      : isHovered
        ? 0.22
        : isSelected
          ? 0.13
          : 0.015;
    mat.emissiveIntensity = MathUtils.damp(mat.emissiveIntensity, targetEmissive, 12, dt);

    let jewelResidual = 0;
    if (jewelMat) {
      const targetJewel = isPressedRecently
        ? 1.25
        : isHovered
          ? 0.92
          : isSelected
            ? 0.7
            : 0.22;
      jewelMat.emissiveIntensity = MathUtils.damp(
        jewelMat.emissiveIntensity,
        targetJewel,
        12,
        dt
      );
      jewelResidual = Math.abs(jewelMat.emissiveIntensity - targetJewel);
    }

    const keyResidual =
      Math.abs(group.position.y - targetY) +
      Math.abs(mat.emissiveIntensity - targetEmissive) +
      jewelResidual;
    if (keyResidual > residualRef.current.keyDelta) {
      residualRef.current.keyDelta = keyResidual;
    }
  }, FRAME_PRIORITY_UPDATE);

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
    onHover(skill.id);
  };

  const handleOut = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = '';
    onHover(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (pressPulseRef.current) {
      pressPulseRef.current[skill.id] = performance.now();
    }
    onSelect(skill.id);
  };

  const bodyColor = theme === 'dark' ? '#202C4D' : '#F3EAD4';
  const rimGold = theme === 'dark' ? '#D2AF48' : '#96721B';
  const layerAccent = LAYER_COLORS[skill.layer];

  return (
    <group position={position}>
      <group ref={keyRef} position={[0, 0.335, 0]}>
        {/* Invisible 12-triangle raycast collider (never visible=false so Raycaster hits it) */}
        <mesh
          position={[0, 0.03, 0]}
          geometry={hitboxGeo}
          material={hitboxMat}
          dispose={null}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
          onClick={handleClick}
        />

        <mesh castShadow receiveShadow geometry={keyGeometry} dispose={null}>
          {usePhysicalMaterial ? (
            <meshPhysicalMaterial
              ref={matRef}
              map={marbleTextures.map}
              normalMap={marbleTextures.normalMap}
              normalScale={MARBLE_NORMAL_SCALE}
              roughnessMap={marbleTextures.roughnessMap}
              color={bodyColor}
              emissive={rimGold}
              emissiveIntensity={0.015}
              roughness={0.42}
              metalness={0.08}
              clearcoat={0.28}
              clearcoatRoughness={0.32}
              envMapIntensity={1.08}
            />
          ) : (
            <meshStandardMaterial
              ref={matRef}
              map={marbleTextures.map}
              normalMap={marbleTextures.normalMap}
              normalScale={MARBLE_NORMAL_SCALE}
              roughnessMap={marbleTextures.roughnessMap}
              color={bodyColor}
              emissive={rimGold}
              emissiveIntensity={0.015}
              roughness={0.42}
              metalness={0.08}
              envMapIntensity={1.05}
            />
          )}
        </mesh>

        {/* Satin-matte honed stone key engraving top face (MeshStandardMaterial + shared planeGeo) */}
        <mesh
          position={[0, 0.163, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={topPlaneGeo}
          dispose={null}
          receiveShadow
        >
          <meshStandardMaterial
            map={facePbr.map}
            normalMap={facePbr.normalMap}
            normalScale={ENGRAVED_NORMAL_SCALE}
            roughnessMap={facePbr.roughnessMap}
            emissiveMap={facePbr.map}
            emissive={theme === 'dark' ? '#F1E9D8' : '#000000'}
            emissiveIntensity={theme === 'dark' ? 0.24 : 0}
            roughness={0.88}
            metalness={0.02}
            envMapIntensity={0.42}
          />
        </mesh>

        {/* Smooth horizontal capsule jewel inlaid along front bevel shoulder */}
        <mesh
          position={[0, 0.158, 0.305]}
          rotation={[0, 0, Math.PI / 2]}
          geometry={jewelCapsuleGeo}
          dispose={null}
        >
          <meshStandardMaterial
            ref={jewelMatRef}
            color={layerAccent}
            emissive={layerAccent}
            emissiveIntensity={0.22}
            roughness={0.26}
            metalness={0.35}
          />
        </mesh>
      </group>
    </group>
  );
});
