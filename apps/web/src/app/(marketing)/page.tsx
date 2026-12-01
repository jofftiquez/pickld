import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import { invite, slots } from '@/theme/tokens';

import { t } from '~/i18n/t';
import { Phone } from '~/marketing/Phone';
import * as shot from '~/marketing/shots';
import { MomentFan } from '~/marketing/MomentFan';
import { pack, stickerLabel } from '~/marketing/stickers';
import { AppStoreBadge } from '~/marketing/AppStoreBadge';
import { WaitlistForm, waitlistText } from '~/marketing/WaitlistForm';

export const metadata: Metadata = {
  title: t('marketing.metaTitle'),
  description: t('marketing.metaDescription'),
  alternates: { canonical: '/' },
  openGraph: {
    title: t('marketing.metaTitle'),
    description: t('marketing.metaDescription'),
    siteName: t('site.name'),
    type: 'website',
    url: '/',
  },
};

const olivia = pack('olivia').stickers;
const steps = [
  ['snap', shot.today],
  ['decorate', shot.filters],
  ['share', shot.share],
] as const;
const points = ['p1', 'p2', 'p3', 'p4'] as const;
const controls = ['private', 'location', 'mute', 'block', 'discover', 'teens'] as const;
const faqs = ['free', 'android', 'who', 'full', 'missed', 'age'] as const;

/** pickld.me: what Pickld is, in real screenshots, with the waitlist (FR-WEB-01). */
export default function Home() {
  const queen = olivia.find((s) => s.name === 'queen')!;
  const hearts = olivia.find((s) => s.name === 'heart-eyes')!;
  return (
    <>
      <div className="mk-wrap mk-hero" id="join">
        <div>
          <p className="mk-eyebrow">{t('marketing.hero.eyebrow')}</p>
          <h1>
            {t('marketing.hero.title1')}
            <br />
            <span>{t('marketing.hero.title2')}</span>
          </h1>
          <p className="mk-lead">{t('marketing.hero.body')}</p>
          <AppStoreBadge />
          <WaitlistForm id="hero" source="hero" />
        </div>
        <div className="mk-art">
          <Phone src={shot.jar} alt={t('marketing.hero.jarAlt')} sizes="(min-width: 900px) 290px, 76vw" preload />
          <Image className="mk-float mk-float-a" src={queen.art} alt="" sizes="120px" />
          <Image className="mk-float mk-float-b" src={hearts.art} alt="" sizes="120px" />
        </div>
      </div>

      <section className="mk-section" aria-labelledby="moments">
        <div className="mk-wrap">
          <div className="mk-head mk-head-big">
            <p className="mk-eyebrow">{t('marketing.moments.eyebrow')}</p>
            <h2 id="moments">{t('marketing.moments.title')}</h2>
            <p className="mk-lead">{t('marketing.moments.body')}</p>
          </div>
          <ul className="mk-rows" aria-label={t('marketing.moments.label')}>
            {slots.map((slot, i) => (
              <li key={slot} className={`mk-row${i % 2 ? ' mk-row-flip' : ''}`}>
                <MomentFan slot={slot} />
                <div className="mk-row-text">
                  <b style={{ color: invite.slotColors[slot] }}>#{slot}</b>
                  <h3>{t(`marketing.moments.${slot}.title`)}</h3>
                  <p>{t(`marketing.moments.${slot}.body`)}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link className="mk-btn mk-rows-more" href="/moments">
            {t('marketing.moments.seeAll')} →
          </Link>
        </div>
      </section>

      <section className="mk-section" aria-labelledby="how" style={{ paddingTop: 0 }}>
        <div className="mk-wrap">
          <div className="mk-head">
            <h2 id="how">{t('marketing.how.title')}</h2>
            <p>{t('marketing.how.body')}</p>
          </div>
          <ol className="mk-panels">
            {steps.map(([step, src], i) => (
              <li key={step} className={`mk-panel mk-split${i % 2 ? ' mk-split-flip' : ''}`}>
                <div>
                  <span className="mk-step-n">{i + 1}</span>
                  <h3>{t(`marketing.how.${step}Title`)}</h3>
                  <p className="mk-lead">{t(`marketing.how.${step}Body`)}</p>
                  <ul className="mk-points">
                    {points.map((pt) => (
                      <li key={pt}>{t(`marketing.how.${step}Points.${pt}`)}</li>
                    ))}
                  </ul>
                </div>
                <div className="mk-art">
                  <Phone src={src} alt={t(`marketing.how.${step}Alt`)} sizes="(min-width: 900px) 260px, 64vw" />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mk-section mk-dark" aria-labelledby="olivia">
        <div className="mk-wrap mk-split">
          <div>
            <p className="mk-eyebrow">{t('marketing.stickers.eyebrow')}</p>
            <h2 id="olivia">{t('marketing.stickers.title')}</h2>
            <p className="mk-lead" style={{ marginTop: 14 }}>
              {t('marketing.stickers.body')}
            </p>
            <ul className="mk-olivia" aria-label={t('marketing.stickers.oliviaLabel')}>
              {olivia.slice(0, 8).map((s) => (
                <li key={s.name}>
                  <Image src={s.art} alt={stickerLabel(s.name)} sizes="(min-width: 900px) 110px, 22vw" />
                </li>
              ))}
            </ul>
            <Link className="mk-link" href="/stickers">
              {t('marketing.stickers.cta')} →
            </Link>
          </div>
          <div className="mk-art">
            <Phone src={shot.pack} alt={t('marketing.stickers.packAlt')} sizes="(min-width: 900px) 290px, 76vw" />
          </div>
        </div>
      </section>

      <section className="mk-section" aria-labelledby="privacy">
        <div className="mk-wrap">
          <div className="mk-head">
            <h2 id="privacy">{t('marketing.privacy.title')}</h2>
            <p>{t('marketing.privacy.body')}</p>
          </div>
          <ul className="mk-cards">
            {(['readers', 'everyone', 'onlyMe'] as const).map((k) => (
              <li key={k} className="mk-card">
                <span className="mk-pill">{t(`marketing.privacy.${k}`)}</span>
                <p>{t(`marketing.privacy.${k}Body`)}</p>
              </li>
            ))}
          </ul>
          <h3 className="mk-subhead">{t('marketing.privacy.controlsTitle')}</h3>
          <ul className="mk-cards mk-cards-controls">
            {controls.map((k) => (
              <li key={k} className="mk-card">
                <h4>{t(`marketing.privacy.controls.${k}.title`)}</h4>
                <p>{t(`marketing.privacy.controls.${k}.body`)}</p>
              </li>
            ))}
          </ul>
          <Link className="mk-link" href="/why">
            {t('marketing.nav.why')} →
          </Link>
        </div>
      </section>

      <section className="mk-section" aria-labelledby="memories" style={{ paddingTop: 0 }}>
        <div className="mk-wrap mk-split mk-split-flip">
          <div>
            <h2 id="memories">{t('marketing.memories.title')}</h2>
            <p className="mk-lead" style={{ marginTop: 14 }}>
              {t('marketing.memories.body')}
            </p>
          </div>
          <div className="mk-pair">
            <Phone
              src={shot.memories}
              alt={t('marketing.memories.memoriesAlt')}
              sizes="(min-width: 900px) 230px, 42vw"
            />
            <Phone src={shot.widget} alt={t('marketing.memories.widgetAlt')} sizes="(min-width: 900px) 230px, 42vw" />
          </div>
        </div>
      </section>

      <section className="mk-section" id="faq" aria-labelledby="faq-title" style={{ paddingTop: 0 }}>
        <div className="mk-wrap">
          <div className="mk-head">
            <h2 id="faq-title">{t('marketing.faq.title')}</h2>
          </div>
          <div className="mk-faq">
            {faqs.map((q) => (
              <details key={q}>
                <summary>{t(`marketing.faq.${q}Q`)}</summary>
                <p>{q === 'android' ? waitlistText('marketing.faq.androidA') : t(`marketing.faq.${q}A`)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="mk-section" aria-labelledby="final" style={{ paddingTop: 0 }}>
        <div className="mk-wrap">
          <div className="mk-final mk-dark">
            <h2 id="final">{t('marketing.final.title')}</h2>
            <p className="mk-lead">{t('marketing.final.body')}</p>
            <AppStoreBadge />
            <WaitlistForm id="final" source="final" />
          </div>
        </div>
      </section>
    </>
  );
}
