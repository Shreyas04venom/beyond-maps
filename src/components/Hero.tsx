import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ArrowRight, Headphones, MapPin } from 'lucide-react';
import { PLACES, img } from '../content';
import type { Lang } from '../types';
import { BrandMark, Contours } from './ui';

interface Props {
  lang: Lang;
  t: (key: string) => string;
  onExplore: () => void;
  onStories: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export default function Hero({ lang, t, onExplore, onStories }: Props) {
  const ref = useRef<HTMLElement | null>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const cardY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -90]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 50]);
  const csmt = PLACES[0];

  return (
    <section className="hero" id="hero" ref={ref} aria-labelledby="hero-title">
      <div className="hero-bg" aria-hidden="true" />
      <div className="hero-shade" aria-hidden="true" />
      <Contours className="hero-contours" animated={!reduce} />

      <div className="hero-inner">
        <motion.div className="hero-copy" style={{ y: copyY }}>
          <motion.div
            className="hero-kicker"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
          >
            {t('heroKicker')}
          </motion.div>

          <h1 className="hero-title" id="hero-title">
            <motion.span
              initial={reduce ? false : { opacity: 0, y: 46 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.2, ease: EASE }}
            >
              {t('heroTitleA')}
            </motion.span>
            <motion.span
              initial={reduce ? false : { opacity: 0, y: 46 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, delay: 0.36, ease: EASE }}
            >
              {t('heroTitleB')}
            </motion.span>
          </h1>

          <motion.p
            className="hero-body"
            initial={reduce ? false : { opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.54, ease: EASE }}
          >
            {t('heroBody')}
          </motion.p>

          <motion.div
            className="hero-ctas"
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.68, ease: EASE }}
          >
            <button type="button" className="btn btn--brass" onClick={onExplore}>
              {t('heroCtaExplore')}
              <ArrowRight size={17} strokeWidth={2.3} />
            </button>
            <button type="button" className="btn btn--ghost" onClick={onStories}>
              <Headphones size={17} strokeWidth={2.1} />
              {t('heroCtaStories')}
            </button>
          </motion.div>

          <motion.div
            className="hero-meta"
            initial={reduce ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.82, ease: EASE }}
          >
            <span className="hero-area">
              <MapPin size={15} strokeWidth={2.2} />
              {t('heroArea')}
            </span>
            <div className="hero-stats">
              <div className="hero-stat">
                <span className="hero-stat__value">12</span>
                <span className="hero-stat__label">{t('heroStat1Label')}</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat__value">3</span>
                <span className="hero-stat__label">{t('heroStat2Label')}</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat__value">300+</span>
                <span className="hero-stat__label">{t('heroStat3Label')}</span>
              </div>
            </div>
          </motion.div>
        </motion.div>

        <motion.div
          className="hero-aside"
          initial={reduce ? false : { opacity: 0, x: 40, rotate: 2 }}
          animate={{ opacity: 1, x: 0, rotate: 0 }}
          transition={{ duration: 1.1, delay: 0.62, ease: EASE }}
        >
          <div className="hero-stamp" aria-hidden="true">
            <svg className="hero-stamp__ring" viewBox="0 0 120 120">
              <defs>
                <path id="stamp-path" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
              </defs>
              <text>
                <textPath href="#stamp-path" startOffset="0">
                  EST. 2026 · MUMBAI · STORIES IN PLAIN SIGHT ·
                </textPath>
              </text>
            </svg>
            <span className="hero-stamp__core">
              <BrandMark className="brand-mark" />
            </span>
          </div>

          <div className="hero-polaroids" aria-hidden="true">
            <div className="hero-polaroid hero-polaroid--b">
              <img src={img('gateway', 'extra', 2)} alt="" loading="lazy" />
            </div>
            <div className="hero-polaroid hero-polaroid--a">
              <img src={img('taj', 'extra', 1)} alt="" loading="lazy" />
            </div>
          </div>

          <motion.div style={{ y: cardY, width: '100%', display: 'flex', justifyContent: 'flex-end', position: 'relative', zIndex: 1 }}>
            <div className="hero-postcard">
              <span className="hero-postcard__tape" aria-hidden="true" />
              <div className="hero-postcard__img">
                <img src={img(csmt.id, 'old')} alt={`${csmt.name[lang]} — ${t('detailArchival')} ${csmt.oldDate}`} loading="eager" />
              </div>
              <div className="hero-postcard__cap">
                <div>
                  <strong>{csmt.name[lang]}</strong>
                  <small>
                    {t('detailArchival')} · {csmt.oldDate}
                  </small>
                </div>
                <span className="hero-postcard__stamp" aria-hidden="true">
                  <span>BY</span>
                  <span>BM</span>
                  <span>1888</span>
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      <a className="hero-scroll" href="#explore" aria-label={t('heroScroll')}>
        <span>{t('heroScroll')}</span>
        <i aria-hidden="true" />
        <ArrowDown size={13} aria-hidden="true" />
      </a>
    </section>
  );
}
