import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  MathUtils,
  SphereGeometry,
  type Group,
  type InstancedMesh,
  type PointLight,
} from 'three';
import { TESSERAE } from '../../data/tesseraeData';
import {
  createArchitraveTexture,
  createCandleWaxTexture,
  createCathedralGlowTexture,
  createContactShadowTexture,
  createCounterPlateTexture,
  createScrollParchmentTexture,
  createWaxSealTextures,
  LAYER_COLORS,
} from '../../textures';
import {
  FINIAL_POSITIONS,
  FOOT_POSITIONS,
  FRONT_TRIGLYPHS,
  LAUREL_COUNT,
  screenOffset,
  SIDE_TRIGLYPHS,
  SPOKE_COUNT,
  TRIGLYPH_COUNT,
} from '../constants';
import {
  buildBrassFootGeometry,
  buildCandlestickGeometry,
  buildCandleWaxGeometry,
  buildCounterHousingGeometry,
  buildFlameTeardropGeometry,
  buildPillowyKeyGeometry,
  buildRomanStylusGeometry,
  buildRoundedSlabGeometry,
  buildScrollKnobGeometry,
  buildWaxSealGeometry,
} from '../geometries/altarGeometries';
import {
  ENGRAVED_NORMAL_SCALE,
  MARBLE_NORMAL_SCALE,
  SCRATCH_OBJ,
  TARGET_GLOW_COLOR,
} from '../lib/scratch';
import type { MonolithProps } from '../types';
import { IncenseSmokeField } from './AtmosphereParticles';
import { StoneKeyTile } from './StoneKeyTile';

/* --------------------------------------------------------------------------
   4. Photorealistic PBR Isometric Roman Marble Key-Altar (TABVLA ROMANA)
   -------------------------------------------------------------------------- */
export function SanctuaryMonolith({
  theme,
  fontsReady,
  pressCount,
  selectedId,
  hoveredId,
  pressPulseRef,
  metricsRef,
  reducedMotionRef,
  pointerRef,
  marbleTextures,
  bronzeTextures,
  candleHaloTex,
  onHoverTessera,
  onSelectTessera,
}: MonolithProps) {
  const monolithRef = useRef<Group>(null);
  const outerHaloRef = useRef<Group>(null);
  const innerHaloRef = useRef<Group>(null);
  const flameLRef = useRef<Group>(null);
  const flameRRef = useRef<Group>(null);
  const candleLightRef = useRef<PointLight>(null);
  const altarCoreLightRef = useRef<PointLight>(null);

  // Instanced static hardware refs (saving ~60 draw calls on the altar!)
  const spokeInstRef = useRef<InstancedMesh>(null);
  const tickInstRef = useRef<InstancedMesh>(null);
  const footInstRef = useRef<InstancedMesh>(null);
  const finialInstRef = useRef<InstancedMesh>(null);
  const triglyphInstRef = useRef<InstancedMesh>(null);
  const laurelInstRef = useRef<InstancedMesh>(null);
  const collarInstRef = useRef<InstancedMesh>(null);

  // Sculpted PBR geometries (all disposed cleanly on unmount)
  const keyGeometry = useMemo(() => buildPillowyKeyGeometry(), []);
  const collarGeometry = useMemo(
    () => buildRoundedSlabGeometry(0.92, 0.82, 0.018, 0.14, 0.008),
    []
  );
  const lowerPlinthGeo = useMemo(
    () => buildRoundedSlabGeometry(5.64, 4.24, 0.22, 0.28, 0.035),
    []
  );
  const goldBandGeo = useMemo(
    () => buildRoundedSlabGeometry(5.26, 3.9, 0.045, 0.24, 0.015),
    []
  );
  const upperPlinthGeo = useMemo(
    () => buildRoundedSlabGeometry(5.04, 3.74, 0.24, 0.24, 0.04),
    []
  );
  const basinGeo = useMemo(() => buildRoundedSlabGeometry(4.28, 2.88, 0.03, 0.18, 0.01), []);
  const brassFootGeo = useMemo(() => buildBrassFootGeometry(), []);
  const finialGeo = useMemo(() => new CylinderGeometry(0.042, 0.058, 0.038, 16), []);
  const triglyphGeo = useMemo(() => new CapsuleGeometry(0.022, 0.14, 4, 8), []);
  const spokeGeo = useMemo(() => new BoxGeometry(6.8, 0.008, 0.012), []);
  const tickGeo = useMemo(() => new BoxGeometry(0.14, 0.016, 0.024), []);
  const laurelLeafGeo = useMemo(() => new SphereGeometry(0.02, 8, 8), []);
  const candlestickGeo = useMemo(() => buildCandlestickGeometry(), []);
  const candleWaxGeo = useMemo(() => buildCandleWaxGeometry(), []);
  const flameGeo = useMemo(() => buildFlameTeardropGeometry(), []);
  const waxSealGeo = useMemo(() => buildWaxSealGeometry(), []);
  const counterHousingGeo = useMemo(() => buildCounterHousingGeometry(), []);
  const stylusGeo = useMemo(() => buildRomanStylusGeometry(), []);
  const scrollKnobGeo = useMemo(() => buildScrollKnobGeometry(), []);

  // Cached textures
  const glowTexture = useMemo(() => createCathedralGlowTexture(theme), [theme]);
  const contactShadowTex = useMemo(() => createContactShadowTexture(), []);
  const candleWaxTex = useMemo(() => createCandleWaxTexture(theme), [theme]);
  const scrollParchmentTex = useMemo(() => createScrollParchmentTexture(theme), [theme]);
  const waxSealTex = useMemo(() => createWaxSealTextures(), []);
  const architraveTex = useMemo(
    () => createArchitraveTexture(theme, fontsReady),
    [theme, fontsReady]
  );
  const counterTex = useMemo(
    () => createCounterPlateTexture(pressCount, theme, fontsReady),
    [pressCount, theme, fontsReady]
  );

  useEffect(
    () => () => {
      keyGeometry.dispose();
      collarGeometry.dispose();
      lowerPlinthGeo.dispose();
      goldBandGeo.dispose();
      upperPlinthGeo.dispose();
      basinGeo.dispose();
      brassFootGeo.dispose();
      finialGeo.dispose();
      triglyphGeo.dispose();
      spokeGeo.dispose();
      tickGeo.dispose();
      laurelLeafGeo.dispose();
      candlestickGeo.dispose();
      candleWaxGeo.dispose();
      flameGeo.dispose();
      waxSealGeo.dispose();
      counterHousingGeo.dispose();
      stylusGeo.dispose();
      scrollKnobGeo.dispose();
    },
    [
      keyGeometry,
      collarGeometry,
      lowerPlinthGeo,
      goldBandGeo,
      upperPlinthGeo,
      basinGeo,
      brassFootGeo,
      finialGeo,
      triglyphGeo,
      spokeGeo,
      tickGeo,
      laurelLeafGeo,
      candlestickGeo,
      candleWaxGeo,
      flameGeo,
      waxSealGeo,
      counterHousingGeo,
      stylusGeo,
      scrollKnobGeo,
    ]
  );

  // Populate static InstancedMesh transforms on mount
  useEffect(() => {
    for (let i = 0; i < SPOKE_COUNT; i++) {
      const ang = (i / SPOKE_COUNT) * Math.PI * 2;
      SCRATCH_OBJ.position.set(0, 0, 0);
      SCRATCH_OBJ.rotation.set(0, ang, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      spokeInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);

      SCRATCH_OBJ.position.set(Math.cos(ang) * 2.38, 0, Math.sin(ang) * 2.38);
      SCRATCH_OBJ.rotation.set(0, -ang, 0);
      SCRATCH_OBJ.updateMatrix();
      tickInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);
    }

    FOOT_POSITIONS.forEach(([fx, fy, fz], i) => {
      SCRATCH_OBJ.position.set(fx, fy, fz);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      footInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);
    });

    FINIAL_POSITIONS.forEach(([fx, fy, fz], i) => {
      SCRATCH_OBJ.position.set(fx, fy, fz);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      finialInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);
    });

    let tIdx = 0;
    FRONT_TRIGLYPHS.forEach((tx) => {
      SCRATCH_OBJ.position.set(tx, 0.05, 1.87);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      triglyphInstRef.current?.setMatrixAt(tIdx++, SCRATCH_OBJ.matrix);
    });
    SIDE_TRIGLYPHS.forEach((tz) => {
      SCRATCH_OBJ.position.set(-2.52, 0.05, tz);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      triglyphInstRef.current?.setMatrixAt(tIdx++, SCRATCH_OBJ.matrix);
    });

    for (let i = 0; i < LAUREL_COUNT; i++) {
      const ang = (i / LAUREL_COUNT) * Math.PI * 2;
      SCRATCH_OBJ.position.set(Math.cos(ang) * 0.245, Math.sin(ang) * 0.245, 0.02);
      SCRATCH_OBJ.rotation.set(0, 0, ang + 0.4);
      SCRATCH_OBJ.scale.set(1.8, 0.78, 0.55);
      SCRATCH_OBJ.updateMatrix();
      laurelInstRef.current?.setMatrixAt(i, SCRATCH_OBJ.matrix);
    }

    TESSERAE.forEach((_, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const tx = (col - 1.5) * 1.02;
      const tz = -0.88 + row * 0.9;
      SCRATCH_OBJ.position.set(tx, 0.174, tz);
      SCRATCH_OBJ.rotation.set(0, 0, 0);
      SCRATCH_OBJ.scale.setScalar(1);
      SCRATCH_OBJ.updateMatrix();
      collarInstRef.current?.setMatrixAt(idx, SCRATCH_OBJ.matrix);
    });

    [
      spokeInstRef,
      tickInstRef,
      footInstRef,
      finialInstRef,
      triglyphInstRef,
      laurelInstRef,
      collarInstRef,
    ].forEach((ref) => {
      if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    });
  }, []);

  // Scroll-choreographed isometric movement + calm candle flame breathing
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    const monolith = monolithRef.current;
    const outerHalo = outerHaloRef.current;
    const innerHalo = innerHaloRef.current;
    if (!monolith) return;

    const elapsed = state.clock.elapsedTime;

    if (!reducedMotionRef.current) {
      if (outerHalo) outerHalo.rotation.y += dt * 0.024;
      if (innerHalo) innerHalo.rotation.y -= dt * 0.036;

      const breathe = Math.sin(elapsed * 2.1) * 0.06 + Math.sin(elapsed * 3.7) * 0.03;
      if (flameLRef.current) {
        flameLRef.current.scale.set(1, 1 + breathe, 1);
        flameLRef.current.rotation.z = Math.sin(elapsed * 1.9) * 0.05;
      }
      if (flameRRef.current) {
        flameRRef.current.scale.set(1, 1 - breathe * 0.85, 1);
        flameRRef.current.rotation.z = Math.cos(elapsed * 1.7) * 0.05;
      }
      if (candleLightRef.current) {
        candleLightRef.current.intensity = (theme === 'dark' ? 1.55 : 0.72) + breathe * 1.3;
      }
    }

    let latestSkillIdx = -1;
    let latestPressedAt = 0;
    const pulses = pressPulseRef.current;
    if (pulses) {
      for (let i = 0; i < TESSERAE.length; i++) {
        const item = TESSERAE[i];
        if (!item) continue;
        const t = pulses[item.id] ?? 0;
        if (t > latestPressedAt) {
          latestPressedAt = t;
          latestSkillIdx = i;
        }
      }
    }
    const pulseAge = latestPressedAt > 0 ? performance.now() - latestPressedAt : 9999;
    const pulseEnv = pulseAge < 340 ? Math.sin((pulseAge / 340) * Math.PI) : 0;

    if (altarCoreLightRef.current) {
      const glowId = hoveredId ?? selectedId;
      const activeSkill = glowId ? TESSERAE.find((item) => item.id === glowId) : null;
      TARGET_GLOW_COLOR.set(activeSkill ? LAYER_COLORS[activeSkill.layer] : '#E4C774');
      altarCoreLightRef.current.color.lerp(TARGET_GLOW_COLOR, Math.min(1, dt * 6));
      const baseInt = theme === 'dark' ? (activeSkill ? 0.58 : 0.35) : activeSkill ? 0.25 : 0.14;
      altarCoreLightRef.current.intensity = MathUtils.damp(
        altarCoreLightRef.current.intensity,
        baseInt + pulseEnv * 0.72,
        10,
        dt
      );
    }

    const { tabulaTop, pars1Top, colophonTop, isNarrow, isCompactDesktop, isMobile, vh } =
      metricsRef.current;
    const scrollCenter = window.scrollY + vh * 0.5;

    const tTabula = MathUtils.smoothstep(
      scrollCenter,
      tabulaTop - vh * 0.18,
      tabulaTop + vh * 0.35
    );
    const tChapters = MathUtils.smoothstep(
      scrollCenter,
      pars1Top - vh * 0.3,
      pars1Top + vh * 0.18
    );
    const tColophon = MathUtils.smoothstep(
      scrollCenter,
      colophonTop - vh * 0.45,
      colophonTop + vh * 0.12
    );

    const p0Pos = isNarrow
      ? screenOffset(isMobile ? -0.16 : 0, -1.65, isMobile ? -0.95 : -0.5)
      : isCompactDesktop
        ? screenOffset(2.38, -0.22, -0.45)
        : screenOffset(2.26, -0.2, 0);
    const p0rx = 0.04;
    const p0ry = isNarrow ? -0.62 : -0.48;
    const p0s = isMobile ? 0.44 : isNarrow ? 0.52 : isCompactDesktop ? 0.63 : 0.74;

    const p1Pos = isMobile
      ? screenOffset(-0.16, -0.1, -1.1)
      : isNarrow
        ? screenOffset(0, -0.08, -0.65)
        : screenOffset(0, -0.66, 0.35);
    const p1rx = 0.08;
    const p1ry = -0.62;
    const p1s = isMobile ? 0.44 : isNarrow ? 0.56 : 0.92;

    const p2Pos = screenOffset(0, -0.25, -4.8);
    const p2rx = 0.24;
    const p2ry = 0.35;
    const p2s = 0.58;

    const p3Pos = isNarrow ? screenOffset(0, -1.75, -0.8) : screenOffset(1.92, -0.2, -0.2);
    const p3rx = 0.06;
    const p3ry = -0.35;
    const p3s = isNarrow ? 0.5 : 0.74;

    let tx = MathUtils.lerp(p0Pos[0], p1Pos[0], tTabula);
    let ty = MathUtils.lerp(p0Pos[1], p1Pos[1], tTabula);
    let tz = MathUtils.lerp(p0Pos[2], p1Pos[2], tTabula);
    let trx = MathUtils.lerp(p0rx, p1rx, tTabula);
    let tryRot = MathUtils.lerp(p0ry, p1ry, tTabula);
    let ts = MathUtils.lerp(p0s, p1s, tTabula);

    tx = MathUtils.lerp(tx, p2Pos[0], tChapters);
    ty = MathUtils.lerp(ty, p2Pos[1], tChapters);
    tz = MathUtils.lerp(tz, p2Pos[2], tChapters);
    trx = MathUtils.lerp(trx, p2rx, tChapters);
    tryRot = MathUtils.lerp(tryRot, p2ry, tChapters);
    ts = MathUtils.lerp(ts, p2s, tChapters);

    tx = MathUtils.lerp(tx, p3Pos[0], tColophon);
    ty = MathUtils.lerp(ty, p3Pos[1], tColophon);
    tz = MathUtils.lerp(tz, p3Pos[2], tColophon);
    trx = MathUtils.lerp(trx, p3rx, tColophon);
    tryRot = MathUtils.lerp(tryRot, p3ry, tColophon);
    ts = MathUtils.lerp(ts, p3s, tColophon);

    let trzImpulse = 0;
    if (!reducedMotionRef.current) {
      ty += Math.sin(elapsed * 0.65) * 0.045;
      tryRot += (pointerRef.current?.x ?? 0) * 0.048;
      trx += (pointerRef.current?.y ?? 0) * 0.028;

      if (latestSkillIdx >= 0 && pulseEnv > 0) {
        const colNorm = ((latestSkillIdx % 4) - 1.5) / 1.5;
        const rowNorm = Math.floor(latestSkillIdx / 4) - 1;
        trx += rowNorm * 0.018 * pulseEnv;
        trzImpulse = -colNorm * 0.018 * pulseEnv;
        ty -= 0.014 * pulseEnv;
      }
    }

    if (reducedMotionRef.current) {
      monolith.position.set(tx, ty, tz);
      monolith.rotation.set(trx, tryRot, 0);
      monolith.scale.setScalar(ts);
      return;
    }

    monolith.position.x = MathUtils.damp(monolith.position.x, tx, 3.2, dt);
    monolith.position.y = MathUtils.damp(monolith.position.y, ty, 3.2, dt);
    monolith.position.z = MathUtils.damp(monolith.position.z, tz, 3.2, dt);
    monolith.rotation.x = MathUtils.damp(monolith.rotation.x, trx, 3.2, dt);
    monolith.rotation.y = MathUtils.damp(monolith.rotation.y, tryRot, 3.2, dt);
    monolith.rotation.z = MathUtils.damp(monolith.rotation.z, trzImpulse, 10, dt);

    const nextScale = MathUtils.damp(monolith.scale.x, ts, 3.2, dt);
    monolith.scale.setScalar(nextScale);
  });

  const lowerMarble = theme === 'dark' ? '#17213B' : '#EAE0C6';
  const upperMarble = theme === 'dark' ? '#1D2948' : '#F6EFE0';
  const wellStone = theme === 'dark' ? '#0C1222' : '#D5C7A6';
  const goldColor = theme === 'dark' ? '#D2AF48' : '#96721B';

  return (
    <group
      ref={monolithRef}
      position={screenOffset(2.26, -0.2, 0)}
      rotation={[0.04, -0.48, 0]}
      scale={0.74}
    >
      {/* Candlelight radial glow halo & Grounded Plinth Contact AO Shadow */}
      <mesh position={[0, -0.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.6, 8.6]} />
        <meshBasicMaterial map={glowTexture} transparent depthWrite={false} />
      </mesh>

      <mesh position={[0, -0.43, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.6, 5.1]} />
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          opacity={theme === 'dark' ? 0.68 : 0.36}
          depthWrite={false}
        />
      </mesh>

      {/* Floor Astrolabe Rings (Instanced Spokes & Ticks) */}
      <group ref={outerHaloRef} position={[0, -0.46, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[3.48, 0.016, 8, 64]} />
          <meshStandardMaterial
            color={goldColor}
            transparent
            opacity={0.28}
            metalness={0.82}
            roughness={0.32}
          />
        </mesh>
        <instancedMesh
          ref={spokeInstRef}
          args={[spokeGeo, undefined, SPOKE_COUNT]}
          frustumCulled={false}
        >
          <meshStandardMaterial
            color={goldColor}
            transparent
            opacity={0.14}
            metalness={0.8}
            roughness={0.34}
          />
        </instancedMesh>
      </group>

      <group ref={innerHaloRef} position={[0, -0.45, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.38, 0.012, 8, 64]} />
          <meshStandardMaterial
            color={goldColor}
            transparent
            opacity={0.24}
            metalness={0.82}
            roughness={0.32}
          />
        </mesh>
        <instancedMesh
          ref={tickInstRef}
          args={[tickGeo, undefined, SPOKE_COUNT]}
          frustumCulled={false}
        >
          <meshStandardMaterial color={goldColor} transparent opacity={0.34} metalness={0.82} />
        </instancedMesh>
      </group>

      {/* 4 Instanced Sculpted Classical Stepped Brass Reliquary Feet */}
      <instancedMesh
        ref={footInstRef}
        args={[brassFootGeo, undefined, FOOT_POSITIONS.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          bumpScale={0.008}
          metalness={0.88}
          roughness={0.34}
          envMapIntensity={1.35}
        />
      </instancedMesh>

      {/* Stepped Beveled PBR Marble Plinth Tiers with Clearcoat & Tangent-Space Normals */}
      <mesh position={[0, -0.18, 0]} geometry={lowerPlinthGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          roughnessMap={marbleTextures.roughnessMap}
          color={lowerMarble}
          roughness={0.44}
          metalness={0.08}
          clearcoat={0.26}
          clearcoatRoughness={0.34}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* Brushed Antique-Gold Reveal Band */}
      <mesh position={[0, -0.075, 0]} geometry={goldBandGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          bumpScale={0.008}
          metalness={0.88}
          roughness={0.34}
          envMapIntensity={1.35}
        />
      </mesh>

      <mesh position={[0, 0.05, 0]} geometry={upperPlinthGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          roughnessMap={marbleTextures.roughnessMap}
          color={upperMarble}
          roughness={0.38}
          metalness={0.08}
          clearcoat={0.28}
          clearcoatRoughness={0.3}
          envMapIntensity={1.15}
        />
      </mesh>

      {/* 12 Instanced Brushed-Bronze Roman Triglyphs Along Front & Left Fascia */}
      <instancedMesh
        ref={triglyphInstRef}
        args={[triglyphGeo, undefined, TRIGLYPH_COUNT]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          bumpScale={0.008}
          metalness={0.88}
          roughness={0.34}
          envMapIntensity={1.35}
        />
      </instancedMesh>

      {/* 4 Instanced Corner Brushed-Bronze Finial Studs */}
      <instancedMesh
        ref={finialInstRef}
        args={[finialGeo, undefined, FINIAL_POSITIONS.length]}
        castShadow
        frustumCulled={false}
      >
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          bumpScale={0.008}
          metalness={0.88}
          roughness={0.3}
          envMapIntensity={1.35}
        />
      </instancedMesh>

      {/* Two Realistic Roman Brass Votive Candles + Rising Warm Incense Smoke Wisps */}
      <IncenseSmokeField theme={theme} reducedMotionRef={reducedMotionRef} />
      <pointLight
        ref={candleLightRef}
        position={[0, 1.25, -1.7]}
        distance={7.5}
        decay={2}
        intensity={theme === 'dark' ? 1.55 : 0.72}
        color="#FFD38E"
      />
      {[
        { pos: [-2.64, -0.075, -1.94] as [number, number, number], ref: flameLRef },
        { pos: [2.64, -0.075, -1.94] as [number, number, number], ref: flameRRef },
      ].map(({ pos, ref }, idx) => (
        <group key={`votive-${idx}`} position={pos}>
          <mesh geometry={candlestickGeo} castShadow>
            <meshStandardMaterial
              color={goldColor}
              bumpMap={bronzeTextures.bumpMap}
              roughnessMap={bronzeTextures.roughnessMap}
              bumpScale={0.008}
              metalness={0.88}
              roughness={0.32}
              envMapIntensity={1.35}
            />
          </mesh>

          <mesh geometry={candleWaxGeo} castShadow>
            <meshStandardMaterial
              map={candleWaxTex}
              emissiveMap={candleWaxTex}
              emissive="#FFAD52"
              emissiveIntensity={theme === 'dark' ? 0.42 : 0.16}
              roughness={0.55}
              metalness={0.02}
            />
          </mesh>

          <mesh position={[0, 0.358, 0]}>
            <cylinderGeometry args={[0.004, 0.005, 0.028, 8]} />
            <meshStandardMaterial color="#1B1714" roughness={0.95} />
          </mesh>

          <group ref={ref} position={[0, 0.368, 0]}>
            <mesh geometry={flameGeo}>
              <meshStandardMaterial
                color="#FFC266"
                emissive="#FF9838"
                emissiveIntensity={1.5}
                transparent
                opacity={0.88}
                roughness={0.2}
              />
            </mesh>
            <mesh position={[0, 0.012, 0]} scale={[0.52, 0.62, 0.52]} geometry={flameGeo}>
              <meshBasicMaterial color="#FFF6D6" toneMapped={false} />
            </mesh>
            <sprite position={[0, 0.048, 0]} scale={[0.34, 0.34, 1]}>
              <spriteMaterial
                map={candleHaloTex}
                transparent
                blending={AdditiveBlending}
                depthWrite={false}
                toneMapped={false}
                opacity={theme === 'dark' ? 0.82 : 0.36}
              />
            </sprite>
          </group>
        </group>
      ))}

      {/* Dark Recessed Honed-Stone Basin + Liturgical Underglow Light */}
      <pointLight
        ref={altarCoreLightRef}
        position={[0, 0.55, 0.1]}
        distance={4.2}
        decay={2}
        intensity={theme === 'dark' ? 0.35 : 0.14}
        color="#E4C774"
      />
      <mesh position={[0, 0.165, 0.02]} geometry={basinGeo} receiveShadow>
        <meshStandardMaterial
          map={marbleTextures.map}
          normalMap={marbleTextures.normalMap}
          normalScale={MARBLE_NORMAL_SCALE}
          roughnessMap={marbleTextures.roughnessMap}
          color={wellStone}
          roughness={0.78}
          metalness={0.08}
        />
      </mesh>

      {/* Carved Brushed-Bronze Reliquary Grid Coffer Partition Bars */}
      {[-1.02, 0, 1.02].map((gx) => (
        <mesh key={`grid-v-${gx}`} position={[gx, 0.18, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.013, 2.74, 4, 8]} />
          <meshStandardMaterial
            color={goldColor}
            bumpMap={bronzeTextures.bumpMap}
            roughnessMap={bronzeTextures.roughnessMap}
            metalness={0.88}
            roughness={0.34}
            envMapIntensity={1.35}
          />
        </mesh>
      ))}
      {[-0.43, 0.47].map((gz) => (
        <mesh key={`grid-h-${gz}`} position={[0, 0.18, gz]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.013, 4.14, 4, 8]} />
          <meshStandardMaterial
            color={goldColor}
            bumpMap={bronzeTextures.bumpMap}
            roughnessMap={bronzeTextures.roughnessMap}
            metalness={0.88}
            roughness={0.34}
            envMapIntensity={1.35}
          />
        </mesh>
      ))}

      {/* Rounded Brushed-Bronze Cornice Strips Framing the Basin */}
      <mesh position={[0, 0.18, -1.43]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.015, 4.3, 4, 8]} />
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          metalness={0.88}
          roughness={0.32}
          envMapIntensity={1.35}
        />
      </mesh>
      <mesh position={[0, 0.18, 1.47]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.015, 4.3, 4, 8]} />
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          metalness={0.88}
          roughness={0.32}
          envMapIntensity={1.35}
        />
      </mesh>
      <mesh position={[-2.15, 0.18, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.015, 2.88, 4, 8]} />
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          metalness={0.88}
          roughness={0.32}
          envMapIntensity={1.35}
        />
      </mesh>
      <mesh position={[2.15, 0.18, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.015, 2.88, 4, 8]} />
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          metalness={0.88}
          roughness={0.32}
          envMapIntensity={1.35}
        />
      </mesh>

      {/* Physically Lit Engraved Back Architrave Plaque */}
      <mesh position={[0, 0.176, -1.64]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.56, 0.28]} />
        <meshStandardMaterial
          map={architraveTex.map}
          bumpMap={architraveTex.bumpMap}
          bumpScale={0.014}
          emissiveMap={architraveTex.map}
          emissive={theme === 'dark' ? '#E4C774' : '#000000'}
          emissiveIntensity={theme === 'dark' ? 0.16 : 0}
          roughness={0.45}
          metalness={0.18}
        />
      </mesh>

      {/* Sculpted 3D Brushed-Bronze Chi-Rho (☧) Medallion with Instanced Laurel Wreath — Back-Left */}
      <group position={[-1.92, 0.2, -1.64]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.21, 0.24, 0.06, 24]} />
          <meshStandardMaterial
            map={marbleTextures.map}
            color={lowerMarble}
            roughness={0.5}
          />
        </mesh>
        <mesh position={[0, 0, 0.032]}>
          <torusGeometry args={[0.21, 0.018, 8, 28]} />
          <meshStandardMaterial
            color={goldColor}
            bumpMap={bronzeTextures.bumpMap}
            roughnessMap={bronzeTextures.roughnessMap}
            metalness={0.88}
            roughness={0.3}
            envMapIntensity={1.35}
          />
        </mesh>
        <instancedMesh
          ref={laurelInstRef}
          args={[laurelLeafGeo, undefined, LAUREL_COUNT]}
          castShadow
          frustumCulled={false}
        >
          <meshStandardMaterial
            color={goldColor}
            metalness={0.88}
            roughness={0.28}
            envMapIntensity={1.35}
          />
        </instancedMesh>
        <mesh position={[0, 0, 0.045]} castShadow>
          <boxGeometry args={[0.032, 0.28, 0.03]} />
          <meshStandardMaterial color={goldColor} metalness={0.88} roughness={0.28} />
        </mesh>
        <mesh position={[0.045, 0.08, 0.045]} rotation={[0, 0, -Math.PI * 0.5]} castShadow>
          <torusGeometry args={[0.055, 0.015, 8, 20, Math.PI]} />
          <meshStandardMaterial color={goldColor} metalness={0.88} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.02, 0.045]} rotation={[0, 0, 0.68]} castShadow>
          <boxGeometry args={[0.026, 0.22, 0.028]} />
          <meshStandardMaterial color={goldColor} metalness={0.88} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.02, 0.045]} rotation={[0, 0, -0.68]} castShadow>
          <boxGeometry args={[0.026, 0.22, 0.028]} />
          <meshStandardMaterial color={goldColor} metalness={0.88} roughness={0.28} />
        </mesh>
      </group>

      {/* Live Angled Brushed-Bronze Counter Lectern (CVSTOS) with Crystal Glass Cover — Back-Right */}
      <group position={[1.86, 0.29, -1.64]} rotation={[-0.85, 0, 0]}>
        <mesh geometry={counterHousingGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color={goldColor}
            bumpMap={bronzeTextures.bumpMap}
            roughnessMap={bronzeTextures.roughnessMap}
            bumpScale={0.008}
            metalness={0.88}
            roughness={0.34}
            envMapIntensity={1.35}
          />
        </mesh>
        <mesh position={[0, 0, 0.082]}>
          <planeGeometry args={[0.66, 0.28]} />
          <meshStandardMaterial
            map={counterTex.map}
            bumpMap={counterTex.bumpMap}
            bumpScale={0.012}
            emissiveMap={counterTex.map}
            emissive={theme === 'dark' ? '#F1E9D8' : '#000000'}
            emissiveIntensity={theme === 'dark' ? 0.25 : 0}
            roughness={0.5}
            metalness={0.22}
          />
        </mesh>
        <mesh position={[0, 0, 0.089]}>
          <planeGeometry args={[0.66, 0.28]} />
          <meshPhysicalMaterial
            color="#FFFFFF"
            transparent
            opacity={0.13}
            roughness={0.06}
            metalness={0}
            clearcoat={1}
            clearcoatRoughness={0.05}
            envMapIntensity={1.4}
          />
        </mesh>
      </group>

      {/* Authentic Melted Crimson Sealing-Wax Stamp (SIGILLVM + ☧) — Front-Left Apron */}
      <mesh position={[-1.92, 0.172, 1.65]} geometry={waxSealGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          map={waxSealTex.map}
          normalMap={waxSealTex.normalMap}
          normalScale={ENGRAVED_NORMAL_SCALE}
          roughness={0.34}
          metalness={0.06}
          clearcoat={0.65}
          clearcoatRoughness={0.24}
          envMapIntensity={1.1}
        />
      </mesh>

      {/* Rolled Vellum Manuscript Scroll (Volumen) & Turned Bronze Stylus (Graphium) — Front Center Apron */}
      <group position={[-0.08, 0.224, 1.65]} rotation={[0, 0.055, 0]}>
        {/* Rolled parchment body */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.054, 0.054, 1.18, 24]} />
          <meshStandardMaterial map={scrollParchmentTex} roughness={0.78} metalness={0.04} />
        </mesh>
        {/* Turned bronze umbilical end knobs */}
        <mesh
          position={[-0.59, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          geometry={scrollKnobGeo}
          castShadow
        >
          <meshStandardMaterial
            color={goldColor}
            bumpMap={bronzeTextures.bumpMap}
            roughnessMap={bronzeTextures.roughnessMap}
            metalness={0.88}
            roughness={0.3}
          />
        </mesh>
        <mesh
          position={[0.59, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          geometry={scrollKnobGeo}
          castShadow
        >
          <meshStandardMaterial
            color={goldColor}
            bumpMap={bronzeTextures.bumpMap}
            roughnessMap={bronzeTextures.roughnessMap}
            metalness={0.88}
            roughness={0.3}
          />
        </mesh>
        {/* Brass signet ring clasp over crimson ribbon */}
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[0.057, 0.008, 8, 24]} />
          <meshStandardMaterial color={goldColor} metalness={0.9} roughness={0.26} />
        </mesh>
      </group>

      {/* Resting Turned Roman Bronze Stylus (Graphium) Beside the Scroll */}
      <mesh
        position={[0.18, 0.188, 1.78]}
        rotation={[0, -0.16, 0]}
        geometry={stylusGeo}
        castShadow
      >
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          metalness={0.9}
          roughness={0.26}
          envMapIntensity={1.4}
        />
      </mesh>

      {/* Subtle Gilded Compass / Cross Medallion — Front-Right Apron */}
      <group position={[1.92, 0.19, 1.65]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <cylinderGeometry args={[0.15, 0.17, 0.032, 24]} />
          <meshStandardMaterial color={lowerMarble} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.018]}>
          <torusGeometry args={[0.13, 0.011, 8, 24]} />
          <meshStandardMaterial
            color={goldColor}
            bumpMap={bronzeTextures.bumpMap}
            roughnessMap={bronzeTextures.roughnessMap}
            metalness={0.88}
            roughness={0.3}
          />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <boxGeometry args={[0.2, 0.02, 0.014]} />
          <meshStandardMaterial color={goldColor} metalness={0.88} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.02]}>
          <boxGeometry args={[0.02, 0.2, 0.014]} />
          <meshStandardMaterial color={goldColor} metalness={0.88} roughness={0.3} />
        </mesh>
      </group>

      {/* 12 Instanced Recessed Brushed-Bronze Socket Collars */}
      <instancedMesh
        ref={collarInstRef}
        args={[collarGeometry, undefined, TESSERAE.length]}
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial
          color={goldColor}
          bumpMap={bronzeTextures.bumpMap}
          roughnessMap={bronzeTextures.roughnessMap}
          bumpScale={0.008}
          metalness={0.86}
          roughness={0.34}
          envMapIntensity={1.3}
        />
      </instancedMesh>

      {/* 12 Interactive Pillowy PBR Stone Key-Tesserae */}
      {TESSERAE.map((skill, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        const tx = (col - 1.5) * 1.02;
        const tz = -0.88 + row * 0.9;

        return (
          <StoneKeyTile
            key={skill.id}
            skill={skill}
            position={[tx, 0, tz]}
            theme={theme}
            fontsReady={fontsReady}
            keyGeometry={keyGeometry}
            marbleTextures={marbleTextures}
            isSelected={selectedId === skill.id}
            isHovered={hoveredId === skill.id}
            pressPulseRef={pressPulseRef}
            reducedMotionRef={reducedMotionRef}
            onHover={onHoverTessera}
            onSelect={onSelectTessera}
          />
        );
      })}
    </group>
  );
}
