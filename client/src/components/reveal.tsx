import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Fades a section in as it scrolls into view, once.
 *
 * Uses Framer Motion's `whileInView`, which is an IntersectionObserver
 * underneath — not a scroll listener. A per-frame `scroll` handler costs
 * real battery on a phone for an effect that fires once per section.
 *
 * Honours `prefers-reduced-motion` by dropping the movement and keeping a
 * plain fade, which is what the setting asks for: no travel, not no
 * feedback.
 */
export function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  /** Seconds. Use small offsets to stagger siblings; anything past ~0.2s reads as lag. */
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduced ? 0 : 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: reduced ? 0.2 : 0.7,
        delay: reduced ? 0 : delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}
