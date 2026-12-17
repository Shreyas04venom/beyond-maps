import { motion, useReducedMotion } from 'framer-motion';
import type { Lang } from '../types';

export default function Manifesto({ lang, t }: { lang: Lang; t: (key: string) => string }) {
  const reduce = useReducedMotion();
  return (
    <section className="manifesto" id="why" aria-label={t('manifestoSub')}>
      <div className="manifesto-bg" aria-hidden="true" />
      <motion.div
        className="manifesto-inner container"
        initial={reduce ? false : { opacity: 0, y: 34 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <span className="manifesto-mark" aria-hidden="true">
          “
        </span>
        <blockquote className="manifesto-quote">
          <span>{t('manifestoQuote')}</span>
          <strong>{t('manifestoStrong')}</strong>
        </blockquote>
        <p className="manifesto-sub">{t('manifestoSub')}</p>
      </motion.div>
    </section>
  );
}
