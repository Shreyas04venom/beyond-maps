import { ArrowUp, Camera, MapPin } from 'lucide-react';
import { PLACES } from '../content';
import type { Lang } from '../types';
import { BrandMark } from './ui';

interface Props {
  lang: Lang;
  t: (key: string) => string;
  onOpen: (id: string) => void;
}

const LINKS = [
  { id: 'explore', key: 'navExplore' },
  { id: 'map', key: 'navMap' },
  { id: 'timelens', key: 'navTimeLens' },
  { id: 'stories', key: 'navStories' },
  { id: 'community', key: 'navCommunity' },
];

export default function Footer({ lang, t, onOpen }: Props) {
  const featured = PLACES.slice(0, 4);
  return (
    <footer className="site-footer" aria-label="About Beyond Maps">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="brand" href="#top" aria-label="Beyond Maps — back to top">
              <BrandMark className="brand-mark" />
              <span className="brand-words">
                <span className="brand-name">
                  Beyond <b>Maps</b>
                </span>
                <span className="brand-tag">{t('brandTag')}</span>
              </span>
            </a>
            <p className="footer-tagline">{t('footerTagline')}</p>
            <p className="footer-pilot">
              <MapPin size={14} strokeWidth={2.2} />
              {t('footerPilot')}
            </p>
          </div>

          <div className="footer-source">
            <h3>{t('footerSourceTitle')}</h3>
            <p>{t('footerSourceBody')}</p>
            <p className="footer-credits">
              <Camera size={14} strokeWidth={2.1} />
              {t('footerPhotoCredits')}
            </p>
          </div>

          <div className="footer-links">
            <h3>{t('brandTag')}</h3>
            <ul>
              {LINKS.map((l) => (
                <li key={l.id}>
                  <a href={`#${l.id}`}>{t(l.key)}</a>
                </li>
              ))}
              {featured.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onOpen(p.id)}>
                    {p.name[lang]}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>{t('footerRights')}</span>
          <a className="footer-top-btn" href="#top">
            {t('footerTop')}
            <ArrowUp size={14} strokeWidth={2.2} />
          </a>
        </div>
      </div>
      <div className="footer-watermark" aria-hidden="true">
        BEYOND MAPS
      </div>
    </footer>
  );
}
