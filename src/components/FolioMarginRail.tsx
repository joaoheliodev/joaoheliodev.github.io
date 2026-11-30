import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

const FOLIO_STOPS = [
  { href: '#prologus', code: '00', title: 'Prologus' },
  { href: '#tabula-3d', code: '✦', title: 'Tabula Romana' },
  { href: '#pars-i', code: 'I', title: 'Pars I — Silício e ESP32' },
  { href: '#pars-ii', code: 'II', title: 'Pars II — Forense .blend' },
  { href: '#pars-iii', code: 'III', title: 'Pars III — Rede UNIFEOB' },
  { href: '#pars-iv', code: 'IV', title: 'Pars IV — Iosephus SOC' },
  { href: '#github-archive', code: 'V', title: 'Index Codicum' },
  { href: '#colophon', code: '§', title: 'Explicit' },
];

function RailFill({ smooth }: { smooth: boolean }) {
  const { scrollYProgress } = useScroll();
  return smooth ? <SmoothFill progress={scrollYProgress} /> : <FillBar scaleY={scrollYProgress} />;
}

function SmoothFill({ progress }: { progress: ReturnType<typeof useScroll>['scrollYProgress'] }) {
  const scaleY = useSpring(progress, { stiffness: 210, damping: 32, restDelta: 0.001 });
  return <FillBar scaleY={scaleY} />;
}

function FillBar({ scaleY }: { scaleY: ReturnType<typeof useScroll>['scrollYProgress'] }) {
  return <motion.div className="folio-rail-fill" style={{ scaleY }} />;
}

export function FolioMarginRail() {
  const prefersReduced = useReducedMotion();

  return (
    <nav className="folio-margin-rail" aria-label="Índice marginal de fólios">
      <div className="folio-rail-track" aria-hidden="true">
        <RailFill smooth={!prefersReduced} />
      </div>
      <div className="folio-rail-links">
        {FOLIO_STOPS.map((stop) => (
          <a
            key={stop.href}
            href={stop.href}
            className="folio-rail-link"
            title={stop.title}
            aria-label={stop.title}
          >
            {stop.code}
          </a>
        ))}
      </div>
    </nav>
  );
}
