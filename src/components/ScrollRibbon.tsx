import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

function SmoothRibbon() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 145,
    damping: 30,
    restDelta: 0.001,
  });
  return <motion.div aria-hidden="true" className="scroll-ribbon" style={{ scaleX }} />;
}

function StaticRibbon() {
  const { scrollYProgress } = useScroll();
  return <motion.div aria-hidden="true" className="scroll-ribbon" style={{ scaleX: scrollYProgress }} />;
}

export function ScrollRibbon() {
  const prefersReduced = useReducedMotion();
  return prefersReduced ? <StaticRibbon /> : <SmoothRibbon />;
}
