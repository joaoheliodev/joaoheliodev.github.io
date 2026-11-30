import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { NeutralToneMapping, type Texture } from 'three';
import type { ThemeMode } from '../../data/codexData';
import { createCathedralEnvironmentMap } from '../../textures';

/* --------------------------------------------------------------------------
   0. Procedural HDR Sanctuary Environment (Cached Dual-Theme PMREM IBL)
   -------------------------------------------------------------------------- */
export function CathedralEnvironment({ theme }: { theme: ThemeMode }) {
  const { gl, scene } = useThree();
  const envMapCacheRef = useRef<
    Partial<Record<ThemeMode, { texture: Texture; dispose: () => void }>>
  >({});

  useEffect(() => {
    gl.toneMapping = NeutralToneMapping;
    gl.toneMappingExposure = theme === 'dark' ? 1.08 : 1.0;

    let entry = envMapCacheRef.current[theme];
    if (!entry) {
      entry = createCathedralEnvironmentMap(gl, theme);
      envMapCacheRef.current[theme] = entry;
    }
    scene.environment = entry.texture;
  }, [gl, scene, theme]);

  useEffect(() => {
    const cache = envMapCacheRef.current;
    return () => {
      scene.environment = null;
      cache.dark?.dispose();
      cache.light?.dispose();
    };
  }, [scene]);

  return null;
}
