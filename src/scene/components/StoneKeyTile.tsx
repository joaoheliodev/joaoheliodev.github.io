import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { MathUtils, type Group, type MeshPhysicalMaterial, type MeshStandardMaterial } from 'three';
import { createKeyTesseraPbrTextures, LAYER_COLORS } from '../../textures';
import { ENGRAVED_NORMAL_SCALE, MARBLE_NORMAL_SCALE } from '../lib/scratch';
import type { StoneKeyProps } from '../types';

/* --------------------------------------------------------------------------
   3. Individual Sculpted PBR Marble Key-Tessera (Socket Collar Instanced in Altar)
   -------------------------------------------------------------------------- */
export function StoneKeyTile({
  skill,
  position,
  theme,
  fontsReady,
  keyGeometry,
  marbleTextures,
  isSelected,
  isHovered,
  pressPulseRef,
  reducedMotionRef,
  onHover,
  onSelect,
}: StoneKeyProps) {
  const keyRef = useRef<Group>(null);
  const matRef = useRef<MeshPhysicalMaterial>(null);
  const jewelMatRef = useRef<MeshStandardMaterial>(null);

  // Persistent cached PBR engravings (never disposed on theme toggle -> 0ms instant switching!)
  const facePbr = useMemo(
    () => createKeyTesseraPbrTextures(skill, theme, fontsReady),
    [skill, theme, fontsReady]
  );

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
    }
  });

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
        <mesh
          castShadow
          receiveShadow
          geometry={keyGeometry}
          onPointerOver={handleOver}
          onPointerOut={handleOut}
          onClick={handleClick}
        >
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
        </mesh>

        {/* Satin-matte honed stone key engraving top face */}
        <mesh position={[0, 0.163, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.64, 0.56]} />
          <meshPhysicalMaterial
            map={facePbr.map}
            normalMap={facePbr.normalMap}
            normalScale={ENGRAVED_NORMAL_SCALE}
            roughnessMap={facePbr.roughnessMap}
            emissiveMap={facePbr.map}
            emissive={theme === 'dark' ? '#F1E9D8' : '#000000'}
            emissiveIntensity={theme === 'dark' ? 0.24 : 0}
            roughness={0.88}
            metalness={0.02}
            clearcoat={0}
            envMapIntensity={0.42}
          />
        </mesh>

        {/* Smooth horizontal capsule jewel inlaid along front bevel shoulder */}
        <mesh position={[0, 0.158, 0.305]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.013, 0.21, 6, 12]} />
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
}
