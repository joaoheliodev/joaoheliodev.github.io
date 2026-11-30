import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CommandPalette } from './components/CommandPalette';

const CodexSanctuary3D = lazy(() =>
  import('./components/CodexSanctuary3D').then((m) => ({ default: m.CodexSanctuary3D }))
);
import { FolioMarginRail } from './components/FolioMarginRail';
import { HeroPrologus } from './components/HeroPrologus';
import { ScrollRibbon } from './components/ScrollRibbon';
import { SectionCustody } from './components/SectionCustody';
import { SectionForensics } from './components/SectionForensics';
import { SectionHardware } from './components/SectionHardware';
import { SectionIndexColophon } from './components/SectionIndexColophon';
import { SectionNetwork } from './components/SectionNetwork';
import { SectionTabula3D } from './components/SectionTabula3D';
import { TopBar } from './components/TopBar';
import { TornPaperSeam } from './components/TornPaperSeam';
import type { ThemeMode } from './data/codexData';
import { TESSERAE } from './data/tesseraeData';
import { printCodexDevtoolsBanner } from './utils/devtoolsBanner';
import { playTesseraChime } from './utils/sanctuaryAudio';

export function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('codex_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [selectedTesseraId, setSelectedTesseraId] = useState<string | null>(null);
  const [hoveredTesseraId, setHoveredTesseraId] = useState<string | null>(null);
  const [pressCount, setPressCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('codex_sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [tabulaHotkeysEnabled, setTabulaHotkeysEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('codex_tabula_hotkeys') !== 'off';
    } catch {
      return true;
    }
  });
  const [webglAvailable, setWebglAvailable] = useState(true);
  const pressPulseRef = useRef<Record<string, number>>({});

  useEffect(() => {
    printCodexDevtoolsBanner();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('codex_theme', theme);
    } catch {
      // ignore storage failure in private browsing
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', theme === 'light' ? '#F6F0E2' : '#111727');
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('codex_sound', soundEnabled ? 'on' : 'off');
    } catch {
      // ignore storage failure
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem('codex_tabula_hotkeys', tabulaHotkeysEnabled ? 'on' : 'off');
    } catch {
      // ignore storage failure
    }
  }, [tabulaHotkeysEnabled]);

  const handleSelectTessera = useCallback(
    (id: string) => {
      const skill = TESSERAE.find((t) => t.id === id);
      if (!skill) return;
      pressPulseRef.current[id] = performance.now();
      setSelectedTesseraId(id);
      setPressCount((c) => c + 1);
      playTesseraChime(skill.freqHz, soundEnabled);
    },
    [soundEnabled]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.getAttribute('role') === 'textbox' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        setPaletteOpen(false);
        return;
      }

      if (paletteOpen || isTyping || e.ctrlKey || e.metaKey) return;
      // WCAG 2.1.4: single-key shortcuts only when enabled AND focus is inside the
      // Tabula section, or when the user holds Alt.
      if (!tabulaHotkeysEnabled) return;
      const active = document.activeElement;
      const inTabula = !!(target?.closest('#tabula-3d') ?? active?.closest('#tabula-3d'));
      if (!inTabula && !e.altKey) return;

      let key = e.key;
      if (e.altKey) {
        if (/^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
        else if (e.code === 'Minus') key = '-';
        else if (e.code === 'Equal') key = '=';
      }
      const matched = TESSERAE.find((t) => t.keyHint === key);
      if (matched) {
        handleSelectTessera(matched.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paletteOpen, tabulaHotkeysEnabled, handleSelectTessera]);

  const activeSkill = useMemo(() => {
    const id = hoveredTesseraId ?? selectedTesseraId;
    return id ? TESSERAE.find((t) => t.id === id) ?? null : null;
  }, [hoveredTesseraId, selectedTesseraId]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <MotionConfig reducedMotion="user">
    <div className="codex-shell">
      <Suspense fallback={<div className="webgl-fallback" aria-hidden="true" />}>
        <CodexSanctuary3D
          theme={theme}
          pressCount={pressCount}
          selectedId={selectedTesseraId}
          hoveredId={hoveredTesseraId}
          pressPulseRef={pressPulseRef}
          onHoverTessera={setHoveredTesseraId}
          onSelectTessera={handleSelectTessera}
          onWebGLStatus={setWebglAvailable}
        />
      </Suspense>

      <ScrollRibbon />
      <div inert={paletteOpen}>
      <a className="skip-link" href="#conteudo-principal">
        Pular para o conteúdo principal
      </a>
      <FolioMarginRail />
      <TopBar
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <main id="conteudo-principal" className="codex-main canvas-overlay-mode">
        <HeroPrologus />

        <SectionTabula3D
          activeSkill={activeSkill}
          pressCount={pressCount}
          soundEnabled={soundEnabled}
          webglAvailable={webglAvailable}
          tabulaHotkeysEnabled={tabulaHotkeysEnabled}
          onToggleHotkeys={() => setTabulaHotkeysEnabled((v) => !v)}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onPressTessera={handleSelectTessera}
        />

        <TornPaperSeam
          roman="PARS I"
          latin="De Silicio et Signis"
          layerNote="Fólio I Recto — Camada Física, Firmware C++ e Telemetria TLS"
        />
        <SectionHardware />

        <TornPaperSeam
          roman="PARS II"
          latin="De Anatomia Codicis"
          layerNote="Fólio II Verso — Dissecação Estática SDNA e Indicadores Desarmados"
        />
        <SectionForensics />

        <TornPaperSeam
          roman="PARS III"
          latin="De Retibus et Finibus"
          layerNote="Fólio III Recto — Núcleo Colapsado Cisco, HSRP e Perímetro ASA"
        />
        <SectionNetwork />

        <TornPaperSeam
          roman="PARS IV"
          latin="De Custodia et Auditoria"
          layerNote="Fólio IV Verso — Persistência Poliglota e Âncora Criptográfica SHA-256"
        />
        <SectionCustody />

        <SectionIndexColophon />
      </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </div>
    </MotionConfig>
  );
}

export default App;
