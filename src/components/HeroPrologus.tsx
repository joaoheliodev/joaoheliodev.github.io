import { useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MANIFESTO_CANON } from '../data/codexData';
import { sha256Hex } from '../utils/sha256';

const CHAPTERS = [
  { roman: 'I', href: '#pars-i', label: 'Silício' },
  { roman: 'II', href: '#pars-ii', label: 'Forense' },
  { roman: 'III', href: '#pars-iii', label: 'Redes' },
  { roman: 'IV', href: '#pars-iv', label: 'Custódia' },
];

export function HeroPrologus() {
  const manifestoHash = useMemo(() => sha256Hex(MANIFESTO_CANON), []);
  const [verifyStep, setVerifyStep] = useState<'idle' | 'sweeping' | 'verified'>('idle');
  const [litCount, setLitCount] = useState(0);

  const prefersReduced = useReducedMotion();
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const runVerify = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    if (prefersReduced) {
      setLitCount(CHAPTERS.length);
      setVerifyStep('verified');
      return;
    }
    setVerifyStep('sweeping');
    setLitCount(0);
    CHAPTERS.forEach((_, idx) => {
      const id = window.setTimeout(() => {
        setLitCount(idx + 1);
        if (idx === CHAPTERS.length - 1) {
          setVerifyStep('verified');
        }
      }, 105 * (idx + 1));
      timersRef.current.push(id);
    });
  };

  return (
    <section className="prologus" id="prologus">
      <div className="container prologus-stage-grid">
        <div className="prologus-copy">
          <div className="hero-folio-sig">
            <span className="hero-folio-ref">
              Estudante de Ciência da Computação · UNIFEOB · Brasil
            </span>
            <span className="hero-open-badge">Aberto a estágio e vaga júnior</span>
          </div>
          <p className="hero-latin-gloss">
            <em lang="la">Ex silicio ad nubem</em> — do silício à nuvem
          </p>

          <h1 className="hero-title">
            João
            <br />
            <span className="hero-title-surname">Hélio</span>
          </h1>

          <p className="hero-role">Backend, redes e segurança — do firmware à nuvem</p>

          <p className="hero-subtitle">
            Quatro projetos públicos para explorar abaixo: firmware C++ em ESP32, rede corporativa
            Cisco, engenharia reversa estática de binários e um SOC em Python com MySQL e MongoDB.
          </p>

          <div className="hero-actions">
            <a className="btn-codex btn-codex--primary" href="#pars-i">
              Ver projetos
            </a>
            <a className="btn-codex btn-codex--ghost" href="#colophon">
              Falar comigo
            </a>
            <a
              className="btn-codex btn-codex--ghost"
              href="https://github.com/joaoheliodev"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
            <a
              className="btn-codex btn-codex--ghost"
              href="https://www.linkedin.com/in/joao-helio-dos-reis-souza-982091238"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn
            </a>
          </div>

          <p className="hero-secondary-link">
            <a className="editorial-link" href="#tabula-3d">
              Operar Tabula Romana 3D
            </a>
          </p>

          <div className="hero-seal-ledger" role="region" aria-label="Assinatura SHA-256 do Codex">
            <div className="hero-seal-meta">
              <button type="button" className="editorial-link" onClick={runVerify}>
                Conferir integridade SHA-256
              </button>

              <span
                role="status"
                aria-live="polite"
                className={`marginalia-stamp ${
                  verifyStep === 'verified'
                    ? 'marginalia-stamp--ok'
                    : verifyStep === 'sweeping'
                      ? 'marginalia-stamp--warn'
                      : ''
                }`}
              >
                {verifyStep === 'verified'
                  ? 'Sigillum Integrum'
                  : verifyStep === 'sweeping'
                    ? 'Calculando digest…'
                    : `sha256: ${manifestoHash.slice(0, 14)}…`}
              </span>
            </div>

            <nav className="hero-roman-seals" aria-label="Quatro partes do tratado">
              {CHAPTERS.map((ch, idx) => (
                <a
                  key={ch.roman}
                  href={ch.href}
                  className={`roman-seal ${idx < litCount ? 'is-verified' : ''}`}
                  title={`Pars ${ch.roman} — ${ch.label}`}
                >
                  <span className="roman-seal-num">{ch.roman}</span>
                  <span className="roman-seal-lbl">{ch.label}</span>
                </a>
              ))}
            </nav>
          </div>
        </div>

        {/* Open 3D sanctuary viewport */}
        <div className="prologus-canvas-window" />
      </div>

      <a className="plumb-cue" href="#tabula-3d" aria-label="Descer para a Tabula Romana 3D">
        <span className="plumb-cue-label">Tabula Romana</span>
        <span className="plumb-cue-line" aria-hidden="true" />
      </a>
    </section>
  );
}
