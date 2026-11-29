import { describe, expect, it } from 'vitest';
import { CANONICAL_IOSEPHUS_EVENT, MANIFESTO_CANON } from '../../data/codexData';
import { sha256Hex } from '../sha256';

async function subtleSha256Hex(input: string): Promise<string> {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

describe('FIPS 180-4 SHA-256 Vector Verification', () => {
  it('calcula corretamente o vetor NIST para string vazia ("")', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });

  it('calcula corretamente o vetor NIST canônico ("abc")', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('calcula corretamente o vetor NIST de 448 bits (56 bytes, fronteira de 2 blocos)', () => {
    const input = 'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq';
    expect(sha256Hex(input)).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
    );
  });

  it('calcula corretamente o vetor NIST de 1.000.000 repetições de "a"', () => {
    const input = 'a'.repeat(1_000_000);
    expect(sha256Hex(input)).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0'
    );
  });

  it('mantém paridade estrita com crypto.subtle.digest em strings UTF-8 multibyte', async () => {
    const samples = [
      'Ex Silicio ad Nubem — Custodia 2026 § ¶ ⚡',
      'João Hélio — Codex Custodis ☧ ✦ ☾ ☼',
      'a'.repeat(55),
      'a'.repeat(56),
      'a'.repeat(64),
    ];

    for (const sample of samples) {
      const manualHash = sha256Hex(sample);
      const subtleHash = await subtleSha256Hex(sample);
      expect(manualHash).toBe(subtleHash);
    }
  });

  it('valida a integridade de MANIFESTO_CANON e CANONICAL_IOSEPHUS_EVENT', async () => {
    const manifestoHash = sha256Hex(MANIFESTO_CANON);
    expect(manifestoHash).toMatch(/^[0-9a-f]{64}$/);
    expect(manifestoHash).toBe(await subtleSha256Hex(MANIFESTO_CANON));

    const serializedEvent = JSON.stringify(CANONICAL_IOSEPHUS_EVENT);
    const eventHash = sha256Hex(serializedEvent);
    expect(eventHash).toMatch(/^[0-9a-f]{64}$/);
    expect(eventHash).toBe(await subtleSha256Hex(serializedEvent));
  });
});
