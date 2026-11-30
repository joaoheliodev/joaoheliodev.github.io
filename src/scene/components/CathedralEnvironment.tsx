import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { NeutralToneMapping, type Texture } from 'three';
import type { ThemeMode } from '../../data/codexData';
import { createCathedralEnvironmentMap } from '../../textures';

/* --------------------------------------------------------------------------
   0. Procedural HDR Sanctuary Environment (PMREM IBL with Low-RAM Eviction)
   -------------------------------------------------------------------------- */
export function CathedralEnvironment({
  theme,
  keepDualThemeWarm,
}: {
  theme: ThemeMode;
  keepDualThemeWarm: boolean;
}) {
  const { gl, scene } = useThree();
  const envMapCacheRef = useRef<
    Partial<Record<ThemeMode, { texture: Texture; dispose: () => void }>>
  >({});

  // eslint-disable-next-line react-hooks/immutability -- Three.js/R3F imperative GPU mutation
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- Three.js/R3F imperative GPU mutation
    gl.toneMapping = NeutralToneMapping;
    gl.toneMappingExposure = theme === 'dark' ? 1.08 : 1.0;

    let entry = envMapCacheRef.current[theme];
    if (!entry) {
      entry = createCathedralEnvironmentMap(gl, theme);
      envMapCacheRef.current[theme] = entry;
    }
    // eslint-disable-next-line react-hooks/immutability -- Three.js/R3F imperative GPU mutation
    scene.environment = entry.texture;

    if (!keepDualThemeWarm) {
      const inactive: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      const stale = envMapCacheRef.current[inactive];
      if (stale) {
        stale.dispose();
        delete envMapCacheRef.current[inactive];
      }
    }
  }, [gl, keepDualThemeWarm, scene, theme]);

  useEffect(() => {
    const cache = envMapCacheRef.current;
    return () => {
      scene.environment = null;
      cache.dark?.dispose();
      cache.light?.dispose();
      delete cache.dark;
      delete cache.light;
    };
  }, [scene]);

  return null;
}
