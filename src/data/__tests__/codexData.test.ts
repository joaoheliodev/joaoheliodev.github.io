import { describe, expect, it } from 'vitest';
import {
  BLEND_STAGES,
  BLEND_TOOLS,
  CAMPUS_VLAN_SLICES,
  CANONICAL_IOSEPHUS_EVENT,
  CAPABILITIES_LEDGER,
  CISCO_NODES,
  DEFANGED_IOCS,
  MANIFESTO_CANON,
  PUBLIC_REPOS,
  type CiscoNodeKey,
} from '../codexData';
import { TESSERAE } from '../tesseraeData';

const VALID_TESSERA_LAYERS = new Set(['L1', 'L2', 'L3', 'L7']);
const VALID_BLEND_REGIONS = new Set(['header', 'sdna', 'freestyle', 'zstd']);
const EXPECTED_CISCO_KEYS: CiscoNodeKey[] = ['access', 'asa', 'isp', 'sw1', 'sw2', 'swsrv'];

describe('DEFANGED_IOCS — Segurança e Desarme Estrito', () => {
  it('contém indicadores estruturados e 100% livres de URLs ativas, segredos ou payloads executáveis', () => {
    expect(DEFANGED_IOCS.length).toBeGreaterThan(0);

    const forbiddenPatterns: { label: string; regex: RegExp }[] = [
      { label: 'URL HTTP/HTTPS ativa', regex: /https?:\/\//i },
      { label: 'Chave privada PEM', regex: /BEGIN [A-Z0-9 ]*PRIVATE KEY/i },
      { label: 'Credencial mqtt_pass', regex: /mqtt_pass/i },
      { label: 'Atribuição password=', regex: /password\s*=/i },
      { label: 'Atribuição secret=', regex: /secret\s*=/i },
      { label: 'Tag de script HTML', regex: /<script\b/i },
      { label: 'URI javascript:', regex: /javascript:/i },
      { label: 'Payload PowerShell codificado', regex: /powershell\s+-e(?:nc)?/i },
      { label: 'Execução cmd.exe /c', regex: /cmd\.exe\s+\/c/i },
      { label: 'Execução dinâmica eval/exec', regex: /\b(?:eval|exec)\s*\(/i },
      { label: 'IPv4 ativo sem defanging', regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b/ },
    ];

    for (const ioc of DEFANGED_IOCS) {
      expect(ioc.kind.trim().length).toBeGreaterThan(0);
      expect(ioc.value.trim().length).toBeGreaterThan(0);
      expect(ioc.note.trim().length).toBeGreaterThan(0);

      const combined = `${ioc.kind}\n${ioc.value}\n${ioc.note}`;
      for (const { label, regex } of forbiddenPatterns) {
        expect(combined, `IOC "${ioc.kind}" violou regra: ${label}`).not.toMatch(regex);
      }
    }
  });

  it('mantém o indicador de rede C2 explicitamente defanged com hxxp e [.]', () => {
    const defangedNetworkIndicators = DEFANGED_IOCS.filter(
      (ioc) => ioc.value.toLowerCase().includes('hxxp') && ioc.value.includes('[.]')
    );

    expect(defangedNetworkIndicators.length).toBeGreaterThan(0);
  });
});

describe('TESSERAE — Invariantes das 12 Tésseras', () => {
  it('possui exatamente 12 tésseras com id, roman e keyHint únicos', () => {
    expect(TESSERAE).toHaveLength(12);

    const ids = new Set(TESSERAE.map((item) => item.id));
    const romans = new Set(TESSERAE.map((item) => item.roman));
    const keyHints = new Set(TESSERAE.map((item) => item.keyHint));

    expect(ids.size).toBe(12);
    expect(romans.size).toBe(12);
    expect(keyHints.size).toBe(12);
  });

  it('valida freqHz, targetHref, layer, textos obrigatórios e colorHex opcional', () => {
    for (const item of TESSERAE) {
      expect(item.id.trim().length).toBeGreaterThan(0);
      expect(item.roman.trim().length).toBeGreaterThan(0);
      expect(item.keyHint.trim().length).toBeGreaterThan(0);
      expect(item.code.trim().length).toBeGreaterThan(0);
      expect(item.latin.trim().length).toBeGreaterThan(0);
      expect(item.title.trim().length).toBeGreaterThan(0);
      expect(item.desc.trim().length).toBeGreaterThan(0);

      expect(Number.isFinite(item.freqHz)).toBe(true);
      expect(item.freqHz).toBeGreaterThan(0);

      expect(item.targetHref).toMatch(/^#[a-z0-9-]+$/i);
      expect(VALID_TESSERA_LAYERS.has(item.layer)).toBe(true);

      const maybeColor = (item as unknown as Record<string, unknown>).colorHex;
      if (maybeColor !== undefined) {
        expect(typeof maybeColor).toBe('string');
        expect(maybeColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });
});

describe('codexData — Invariantes Estruturais dos Dossiês e Catálogo', () => {
  it('MANIFESTO_CANON é uma string canônica não vazia', () => {
    expect(typeof MANIFESTO_CANON).toBe('string');
    expect(MANIFESTO_CANON.trim().length).toBeGreaterThan(0);
  });

  it('PUBLIC_REPOS contém 4 repositórios públicos sob github.com/joaoheliodev com metadados completos', () => {
    expect(PUBLIC_REPOS).toHaveLength(4);

    const names = new Set(PUBLIC_REPOS.map((repo) => repo.name));
    const urls = new Set(PUBLIC_REPOS.map((repo) => repo.url));
    expect(names.size).toBe(4);
    expect(urls.size).toBe(4);

    for (const repo of PUBLIC_REPOS) {
      expect(repo.folio.trim().length).toBeGreaterThan(0);
      expect(repo.name.trim().length).toBeGreaterThan(0);
      expect(repo.layerCode.trim().length).toBeGreaterThan(0);
      expect(repo.domain.trim().length).toBeGreaterThan(0);
      expect(repo.summary.trim().length).toBeGreaterThan(0);
      expect(repo.labLabel.trim().length).toBeGreaterThan(0);

      expect(repo.url).toMatch(/^https:\/\/github\.com\/joaoheliodev\/[A-Za-z0-9_.-]+$/);
      expect(repo.labHref).toMatch(/^#[a-z0-9-]+$/i);

      expect(repo.stackList.length).toBeGreaterThan(0);
      for (const tech of repo.stackList) {
        expect(tech.trim().length).toBeGreaterThan(0);
      }

      expect(repo.highlights.length).toBeGreaterThan(0);
      for (const highlight of repo.highlights) {
        expect(highlight.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('BLEND_STAGES possui 6 elos válidos com regiões permitidas e BLEND_TOOLS referencia scripts Python', () => {
    expect(BLEND_STAGES).toHaveLength(6);

    const numerals = new Set(BLEND_STAGES.map((stage) => stage.numeral));
    expect(numerals.size).toBe(6);

    for (const stage of BLEND_STAGES) {
      expect(VALID_BLEND_REGIONS.has(stage.region)).toBe(true);
      expect(stage.numeral.trim().length).toBeGreaterThan(0);
      expect(stage.label.trim().length).toBeGreaterThan(0);
      expect(stage.sourceRef.trim().length).toBeGreaterThan(0);
      expect(stage.symbol.trim().length).toBeGreaterThan(0);
      expect(stage.desc.trim().length).toBeGreaterThan(0);
      expect(stage.hex.trim().length).toBeGreaterThan(0);
    }

    expect(BLEND_TOOLS.length).toBeGreaterThanOrEqual(4);
    const toolNames = new Set(BLEND_TOOLS.map((tool) => tool.name));
    expect(toolNames.size).toBe(BLEND_TOOLS.length);
    for (const tool of BLEND_TOOLS) {
      expect(tool.name).toMatch(/^tools\/[a-z0-9_]+\.py$/i);
      expect(tool.role.trim().length).toBeGreaterThan(0);
    }
  });

  it('CISCO_NODES contém exatamente as 6 chaves esperadas com campos preenchidos', () => {
    const actualKeys = Object.keys(CISCO_NODES).sort();
    expect(actualKeys).toEqual(EXPECTED_CISCO_KEYS);

    for (const key of EXPECTED_CISCO_KEYS) {
      const node = CISCO_NODES[key];
      expect(node.title.trim().length).toBeGreaterThan(0);
      expect(node.role.trim().length).toBeGreaterThan(0);
      expect(node.interfaces.trim().length).toBeGreaterThan(0);
      expect(node.detail.trim().length).toBeGreaterThan(0);
    }
  });

  it('CAMPUS_VLAN_SLICES possui fatias de VLAN únicas e bem formadas', () => {
    expect(CAMPUS_VLAN_SLICES.length).toBeGreaterThanOrEqual(3);
    const ids = new Set(CAMPUS_VLAN_SLICES.map((slice) => slice.id));
    expect(ids.size).toBe(CAMPUS_VLAN_SLICES.length);

    for (const slice of CAMPUS_VLAN_SLICES) {
      expect(slice.id.trim().length).toBeGreaterThan(0);
      expect(slice.label.trim().length).toBeGreaterThan(0);
      expect(slice.subnet.trim().length).toBeGreaterThan(0);
      expect(slice.scope.trim().length).toBeGreaterThan(0);
      expect(slice.aclPolicy.trim().length).toBeGreaterThan(0);
    }
  });

  it('CANONICAL_IOSEPHUS_EVENT possui todos os campos estruturais obrigatórios e formatos válidos', () => {
    expect(CANONICAL_IOSEPHUS_EVENT._id.trim().length).toBeGreaterThan(0);
    expect(CANONICAL_IOSEPHUS_EVENT.organizacao.trim().length).toBeGreaterThan(0);
    expect(CANONICAL_IOSEPHUS_EVENT.ativo.trim().length).toBeGreaterThan(0);
    expect(CANONICAL_IOSEPHUS_EVENT.ip_ativo.trim().length).toBeGreaterThan(0);
    expect(CANONICAL_IOSEPHUS_EVENT.sistema_operacional.trim().length).toBeGreaterThan(0);
    expect(CANONICAL_IOSEPHUS_EVENT.ip_origem).toMatch(
      /^\d{1,3}(?:\.|\[\.\])\d{1,3}(?:\.|\[\.\])\d{1,3}(?:\.|\[\.\])\d{1,3}$/
    );
    expect(CANONICAL_IOSEPHUS_EVENT.cve).toMatch(/^CVE-\d{4}-\d{4,}$/);

    const eventRecord = CANONICAL_IOSEPHUS_EVENT as unknown as Record<string, unknown>;
    const mitreSource =
      typeof eventRecord.mitre === 'string' && eventRecord.mitre.trim().length > 0
        ? eventRecord.mitre
        : CANONICAL_IOSEPHUS_EVENT.regra;
    expect(mitreSource).toMatch(/T\d{4}(?:\.\d{3})?/);

    expect(Number.isInteger(CANONICAL_IOSEPHUS_EVENT.event_id)).toBe(true);
    expect(CANONICAL_IOSEPHUS_EVENT.event_id).toBeGreaterThan(0);
    expect(typeof CANONICAL_IOSEPHUS_EVENT.preservado).toBe('boolean');
  });

  it('CAPABILITIES_LEDGER documenta as 4 camadas técnicas sem entradas vazias', () => {
    expect(CAPABILITIES_LEDGER).toHaveLength(4);
    const folios = new Set(CAPABILITIES_LEDGER.map((entry) => entry.folio));
    expect(folios.size).toBe(4);

    for (const entry of CAPABILITIES_LEDGER) {
      expect(entry.folio.trim().length).toBeGreaterThan(0);
      expect(entry.layer.trim().length).toBeGreaterThan(0);
      expect(entry.latin.trim().length).toBeGreaterThan(0);
      expect(entry.tools.trim().length).toBeGreaterThan(0);
    }
  });
});
