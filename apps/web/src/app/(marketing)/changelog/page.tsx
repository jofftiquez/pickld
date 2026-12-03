import type { Metadata } from 'next';

import { releases } from '@/features/changelog/releases';
import { SUPPORT_EMAIL } from '@/lib/links';
import { t } from '~/i18n/t';
import { changelogPreview } from '~/lib/env';
import { Phone } from '~/marketing/Phone';

export const metadata: Metadata = {
  title: t('changelog.metaTitle'),
  description: t('changelog.metaDescription'),
  alternates: { canonical: '/changelog' },
};

const released = (date: string) =>
  new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/**
 * What's new in each update, newest first, from the same entries as the app's What's new screen
 * (apps/mobile/src/features/changelog/releases.ts). An entry shows once its version is on the App Store; a
 * preview build (CHANGELOG_PREVIEW) also shows the ones still in TestFlight.
 */
export default function Changelog() {
  const shown = releases.filter((r) => r.released !== null || changelogPreview());
  return (
    <div className="mk-wrap">
      <div className="mk-cl-hero">
        <p className="mk-eyebrow">{t('changelog.eyebrow')}</p>
        <h1>
          {t('changelog.title1')} <span>{t('changelog.title2')}</span>
        </h1>
        <p className="mk-lead">{t('changelog.lead')}</p>
      </div>
      {shown.length === 0 ? (
        <p className="mk-cl-empty">{t('changelog.empty')}</p>
      ) : (
        <ol className="mk-cl-list" aria-label={t('changelog.listLabel')}>
          {shown.map((release) => (
            <li key={release.version} id={release.version} className="mk-cl-release">
              <div className="mk-cl-meta">
                <span className="mk-pill-new">{t('changelog.version', { version: release.version })}</span>
                <span className="mk-cl-date">
                  {release.released ? released(release.released) : t('changelog.testflight')}
                </span>
              </div>
              <div>
                <h2>{release.title}</h2>
                {release.sections.map((section) => (
                  <section key={section.title} className={`mk-cl-section${section.shot ? '' : ' mk-cl-noshot'}`}>
                    <div>
                      <h3>{section.title}</h3>
                      <ul className="mk-points">
                        {section.points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </div>
                    {section.shot ? (
                      <Phone
                        src={section.shot.image}
                        alt={section.shot.alt}
                        sizes="(min-width: 900px) 190px, 220px"
                        className="mk-cl-phone"
                      />
                    ) : null}
                  </section>
                ))}
                <p className="mk-cl-thanks">
                  {release.thanks} <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
