import Image from 'next/image';

import { t } from '~/i18n/t';
import { storeLinks } from '~/lib/env';

import badge from './app-store-badge.svg';

/**
 * Apple's black Download on the App Store badge (toolbox.marketingtools.apple.com, unmodified), 48 px tall with
 * a quarter of its height clear around it, and Android coming soon beside it as plain text (Google's badge is only
 * for apps on Google Play). Then the one line saying the app still needs an invite code.
 */
export function AppStoreBadge() {
  return (
    <div className="mk-store">
      <div className="mk-store-row">
        <a href={storeLinks().appStore}>
          <Image src={badge} alt={t('marketing.store.badge')} height={48} unoptimized />
        </a>
        <span className="mk-soon">{t('marketing.store.android')}</span>
      </div>
      <p className="mk-store-note">{t('marketing.store.note')}</p>
    </div>
  );
}
