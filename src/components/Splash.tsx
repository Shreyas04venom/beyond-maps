import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ui } from '../content';
import type { Lang } from '../types';
import { BrandMark, Contours } from './ui';

export default function Splash({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const reduce = useReducedMotion();
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timer = window.setTimeout(() => doneRef.current(), reduce ? 1100 : 2850);
    return () => window.clearTimeout(timer);
  }, [reduce]);

  const t = (key: string) => ui(lang, key);

  return (
    <motion.div
      className="splash"
      role="dialog"
      aria-modal="true"
      aria-label="Beyond Maps intro"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, filter: 'blur(8px)' }}
      transition={{ duration: reduce ? 0.2 : 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <Contours className="splash-contours" animated={!reduce} />
      <div className="splash-inner">
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.6, rotate: -25 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        >
          <BrandMark className="splash-mark" />
        </motion.div>

        <h1 className="splash-title" aria-label="Beyond Maps">
          <motion.span
            initial={reduce ? false : { opacity: 0, y: 28, letterSpacing: '0.26em' }}
            animate={{ opacity: 1, y: 0, letterSpacing: '0.12em' }}
            transition={{ duration: 1.1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            BEYOND
          </motion.span>
          <motion.span
            initial={reduce ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            MAPS
          </motion.span>
        </h1>

        <motion.p
          className="splash-tag"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.8 }}
        >
          {t('splashTagline')}
        </motion.p>

        <div className="splash-line" aria-hidden="true">
          <motion.i
            initial={reduce ? { scaleX: 1 } : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: reduce ? 0 : 2.1, delay: reduce ? 0 : 0.35, ease: [0.4, 0, 0.2, 1] }}
          />
        </div>
      </div>

      <button type="button" className="splash-skip" onClick={onDone}>
        {t('commonSkip')}
      </button>
    </motion.div>
  );
}
