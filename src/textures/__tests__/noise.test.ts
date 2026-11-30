import { describe, expect, it } from 'vitest';
import { clampByte, hash2D, lerpNum, tileFbm, tileValueNoise } from '../math/noise';

describe('Procedural Texture Math — noise.ts', () => {
  describe('hash2D', () => {
    it('é 100% determinístico para a mesma tupla (ix, iy, seed)', () => {
      const coords: [number, number, number?][] = [
        [0, 0],
        [0, 0, 1337],
        [17, -42, 99],
        [-1024, 2048, 7],
        [65535, 32768, 0],
      ];

      for (const [ix, iy, seed] of coords) {
        const first = seed === undefined ? hash2D(ix, iy) : hash2D(ix, iy, seed);
        const second = seed === undefined ? hash2D(ix, iy) : hash2D(ix, iy, seed);
        expect(first).toBe(second);
      }

      expect(hash2D(12, 34)).toBe(hash2D(12, 34, 1337));
    });

    it('retorna sempre valores finitos no intervalo [0, 1) e varia entre coordenadas e seeds', () => {
      const seenValues = new Set<number>();
      for (let x = -8; x <= 8; x++) {
        for (let y = -8; y <= 8; y++) {
          const val = hash2D(x, y, 42);
          expect(Number.isFinite(val)).toBe(true);
          expect(val).toBeGreaterThanOrEqual(0);
          expect(val).toBeLessThan(1);
          seenValues.add(val);
        }
      }

      // 17 x 17 = 289 pontos distintos devem produzir alta dispersão sem colisões triviais
      expect(seenValues.size).toBeGreaterThan(280);

      const seedSamples = new Set([0, 1, 13, 42, 1337, 99991].map((seed) => hash2D(5, 9, seed)));
      expect(seedSamples.size).toBe(6);
    });
  });

  describe('tileValueNoise', () => {
    it('é determinístico, finito e contido no intervalo [0, 1]', () => {
      const period = 8;
      const seed = 7331;
      const samples = new Set<number>();

      for (let ix = -12; ix <= 12; ix++) {
        for (let iy = -12; iy <= 12; iy++) {
          const x = ix * 0.37;
          const y = iy * 0.41;
          const a = tileValueNoise(x, y, period, seed);
          const b = tileValueNoise(x, y, period, seed);

          expect(a).toBe(b);
          expect(Number.isFinite(a)).toBe(true);
          expect(a).toBeGreaterThanOrEqual(0);
          expect(a).toBeLessThanOrEqual(1);
          samples.add(Math.round(a * 1e6));
        }
      }

      expect(samples.size).toBeGreaterThan(20);
    });

    it('é estritamente periódico (sem costura) ao somar múltiplos de period em X e Y', () => {
      const periods = [4, 8, 16];
      const testPoints: [number, number][] = [
        [0, 0],
        [0.125, 0.75],
        [2.37, 5.81],
        [-1.42, 3.19],
        [7.999, -0.001],
      ];

      for (const period of periods) {
        for (const [x, y] of testPoints) {
          const base = tileValueNoise(x, y, period, 512);

          expect(tileValueNoise(x + period, y, period, 512)).toBeCloseTo(base, 10);
          expect(tileValueNoise(x, y + period, period, 512)).toBeCloseTo(base, 10);
          expect(tileValueNoise(x + period, y + period, period, 512)).toBeCloseTo(base, 10);
          expect(tileValueNoise(x - 2 * period, y + 3 * period, period, 512)).toBeCloseTo(base, 10);
        }
      }
    });
  });

  describe('tileFbm', () => {
    it('é determinístico, finito em [0, 1] e coincide com tileValueNoise quando octaves === 1', () => {
      const seed = 2026;
      const basePeriod = 6;
      const distinct = new Set<number>();

      for (let i = 0; i < 10; i++) {
        for (let j = 0; j < 10; j++) {
          const u = i / 10;
          const v = j / 10;
          const val = tileFbm(u, v, basePeriod, 4, seed);
          expect(val).toBe(tileFbm(u, v, basePeriod, 4, seed));
          expect(Number.isFinite(val)).toBe(true);
          expect(val).toBeGreaterThanOrEqual(0);
          expect(val).toBeLessThanOrEqual(1);
          distinct.add(Math.round(val * 1e6));

          const singleOctave = tileFbm(u, v, basePeriod, 1, seed);
          const direct = tileValueNoise(u * basePeriod, v * basePeriod, basePeriod, seed);
          expect(singleOctave).toBeCloseTo(direct, 12);
        }
      }

      expect(distinct.size).toBeGreaterThan(20);
    });

    it('é estritamente periódico sem costura no espaço UV (u + 1, v + 1 e múltiplos)', () => {
      const uvSamples: [number, number][] = [
        [0, 0],
        [0.13, 0.87],
        [0.5, 0.25],
        [-0.31, 0.64],
        [0.999, 0.001],
      ];

      for (const [u, v] of uvSamples) {
        const base = tileFbm(u, v, 8, 5, 9001);

        expect(tileFbm(u + 1, v, 8, 5, 9001)).toBeCloseTo(base, 10);
        expect(tileFbm(u, v + 1, 8, 5, 9001)).toBeCloseTo(base, 10);
        expect(tileFbm(u + 1, v + 1, 8, 5, 9001)).toBeCloseTo(base, 10);
        expect(tileFbm(u - 2, v + 3, 8, 5, 9001)).toBeCloseTo(base, 10);
      }
    });
  });

  describe('lerpNum', () => {
    it('interpola exatamente em t=0, t=0.5, t=1 e frações intermediárias', () => {
      expect(lerpNum(10, 20, 0)).toBe(10);
      expect(lerpNum(10, 20, 0.5)).toBe(15);
      expect(lerpNum(10, 20, 1)).toBe(20);

      expect(lerpNum(-50, 50, 0)).toBe(-50);
      expect(lerpNum(-50, 50, 0.5)).toBe(0);
      expect(lerpNum(-50, 50, 1)).toBe(50);

      expect(lerpNum(100, 0, 0.25)).toBe(75);
      expect(lerpNum(0, 8, 0.75)).toBe(6);
    });
  });

  describe('clampByte', () => {
    it('aplica clamp estrito em [0, 255] e retorna inteiros para negativos, decimais e valores acima de 255', () => {
      expect(clampByte(-1000)).toBe(0);
      expect(clampByte(-0.5)).toBe(0);
      expect(clampByte(0)).toBe(0);
      expect(clampByte(1)).toBe(1);
      expect(clampByte(128)).toBe(128);
      expect(clampByte(255)).toBe(255);
      expect(clampByte(255.1)).toBe(255);
      expect(clampByte(300)).toBe(255);
      expect(clampByte(Number.POSITIVE_INFINITY)).toBe(255);
      expect(clampByte(Number.NEGATIVE_INFINITY)).toBe(0);

      expect(clampByte(0.2)).toBe(0);
      expect(clampByte(12.3)).toBe(12);
      expect(clampByte(254.1)).toBe(254);

      for (const sample of [0.5, 42.7, 127.9, 254.9]) {
        const result = clampByte(sample);
        expect(Number.isInteger(result)).toBe(true);
        expect(result).toBeGreaterThanOrEqual(0);
        expect(result).toBeLessThanOrEqual(255);
        expect(Math.abs(result - sample)).toBeLessThanOrEqual(1);
      }
    });
  });
});
