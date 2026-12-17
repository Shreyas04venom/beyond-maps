import { useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, ChevronRight, Menu, X } from 'lucide-react';
import { LANGS, LANG_CODE } from '../content';
import type { Lang } from '../types';
import { BrandMark, ScrollProgress } from './ui';

interface Props {
  lang: Lang;
  onLang: (lang: Lang) => void;
  savedCount: number;
  onOpenSaved: () => void;
  t: (key: string) => string;
}

const NAV: { id: string; key: string }[] = [
  { id: 'explore', key: 'navExplore' },
  { id: 'map', key: 'navMap' },
  { id: 'timelens', key: 'navTimeLens' },
  { id: 'stories', key: 'navStories' },
  { id: 'community', key: 'navCommunity' },
];

export default function Header({ lang, onLang, savedCount, onOpenSaved, t }: Props) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
      const line = window.scrollY + window.innerHeight * 0.34;
      let current = '';
      for (const item of NAV) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const top = el.getBoundingClientRect().top + window.scrollY;
        if (top <= line) current = item.id;
      }
      if (current !== active) setActive(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [active]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* Close the menu first, then scroll on the next beat. Plain hash links can
     lose their scroll when the menu collapses under the click. */
  const goTo = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const wasOpen = open;
    setOpen(false);
    setActive(id === 'top' ? '' : id);
    try {
      history.replaceState(null, '', id === 'top' ? window.location.pathname + window.location.search : `#${id}`);
    } catch {
      /* history may be blocked in some embeds */
    }
    window.setTimeout(
      () => {
        if (id === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      },
      wasOpen ? 340 : 20,
    );
  };

  const langSwitch = (compact = false) => (
    <div className="lang-switch" role="group" aria-label="Language">
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={lang === code}
          aria-label={code === 'en' ? 'English' : code === 'hi' ? 'हिंदी' : 'मराठी'}
          onClick={() => onLang(code)}
        >
          {compact ? LANG_CODE[code] : code === 'en' ? 'EN' : code === 'hi' ? 'हिं' : 'मरा'}
        </button>
      ))}
    </div>
  );

  return (
    <header className={`site-header ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
      <ScrollProgress />
      <div className="header-inner container">
        <a className="brand" href="#top" aria-label={`Beyond Maps — ${t('brandTag')}`} onClick={(e) => goTo(e, 'top')}>
          <BrandMark className="brand-mark" />
          <span className="brand-words">
            <span className="brand-name">
              Beyond <b>Maps</b>
            </span>
            <span className="brand-tag">{t('brandTag')}</span>
          </span>
        </a>

        <nav className="main-nav" aria-label="Primary">
          {NAV.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={active === item.id ? 'is-active' : ''}
              aria-current={active === item.id ? 'true' : undefined}
              onClick={(e) => goTo(e, item.id)}
            >
              {t(item.key)}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          {langSwitch()}
          <button type="button" className="walk-btn" onClick={onOpenSaved} aria-label={`${t('navMyWalk')} — ${savedCount} ${t('savedCount')}`}>
            <Bookmark size={15} strokeWidth={2.2} />
            <span className="walk-label">{t('navMyWalk')}</span>
            {savedCount > 0 && <span className="walk-count">{savedCount}</span>}
          </button>
          <button
            type="button"
            className="menu-btn"
            aria-label={open ? t('commonClose') : t('commonMenu')}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            className="mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mobile-menu__inner">
              {NAV.map((item, idx) => (
                <motion.a
                  key={item.id}
                  href={`#${item.id}`}
                  className={active === item.id ? 'is-active' : ''}
                  onClick={(e) => goTo(e, item.id)}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + idx * 0.045, duration: 0.3 }}
                >
                  {t(item.key)}
                  <ChevronRight size={19} />
                </motion.a>
              ))}
              <div className="mobile-menu__meta">
                <span>{t('heroArea')}</span>
                {langSwitch()}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
