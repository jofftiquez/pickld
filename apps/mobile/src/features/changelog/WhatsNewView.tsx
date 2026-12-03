import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { Card } from '@/components/Card';
import { PrimaryButton } from '@/components/PrimaryButton';
import { RoundIconButton } from '@/components/RoundIconButton';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { hitSlopFor } from '@/lib/hitSlop';
import { SUPPORT_EMAIL } from '@/lib/links';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import type { Release } from './releases';

export type WhatsNewViewProps = {
  insets: EdgeInsets;
  /** `update`: opened by itself once after an update, as a sheet with Got it. `settings`: opened from Settings. */
  mode: 'update' | 'settings';
  /** Newest first. */
  releases: Release[];
  /** The installed version, labeled "This version". */
  installed: string;
  onClose: () => void;
  onEmail: () => void;
};

/** What's new: each update's notes and screenshots, from the same source as pickld.me/changelog. */
export function WhatsNewView({ insets, mode, releases, installed, onClose, onEmail }: WhatsNewViewProps) {
  const { t } = useTranslation();
  const update = mode === 'update';
  return (
    <View style={styles.screen} testID="whats-new">
      <ScreenToolbar
        topInset={insets.top}
        back={
          update ? undefined : { accessibilityLabel: t('whatsNew.back'), onPress: onClose, testID: 'whats-new-back' }
        }
        title={t('whatsNew.title')}
        actions={
          update ? (
            <RoundIconButton
              icon="close"
              variant="plain"
              accessibilityLabel={t('whatsNew.close')}
              onPress={onClose}
              testID="whats-new-close"
            />
          ) : null
        }
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: (update ? space.lg : insets.bottom) + space.xxl }]}
      >
        {releases.map((release) => (
          <View key={release.version} style={styles.release} testID={`whats-new-${release.version}`}>
            <Text style={[textStyle('eyebrow'), styles.pill]}>
              {update
                ? t('whatsNew.newIn', { version: release.version })
                : release.version === installed
                  ? t('whatsNew.thisVersion', { version: release.version })
                  : t('whatsNew.version', { version: release.version })}
            </Text>
            <Text accessibilityRole="header" style={[textStyle('noticeTitle'), styles.title]}>
              {release.title}
            </Text>
            {release.sections.map((section) => (
              <Card key={section.title} style={styles.section}>
                {section.shot ? (
                  <View style={styles.shotWell}>
                    <Image
                      source={section.shot.image}
                      accessibilityLabel={section.shot.alt}
                      accessible
                      contentFit="cover"
                      style={styles.shot}
                    />
                  </View>
                ) : null}
                <Text accessibilityRole="header" style={[textStyle('cardTitle', '800'), styles.ink]}>
                  {section.title}
                </Text>
                {section.points.map((point) => (
                  <View key={point} style={styles.point}>
                    <View style={styles.dot} />
                    <Text style={[textStyle('body'), styles.ink, styles.pointText]}>{point}</Text>
                  </View>
                ))}
              </Card>
            ))}
            <View style={styles.thanks}>
              <Text style={[textStyle('bodySmall'), styles.muted]}>{release.thanks}</Text>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={t('whatsNew.email', { email: SUPPORT_EMAIL })}
                onPress={onEmail}
                hitSlop={hitSlopFor(undefined, 20)}
                style={styles.emailLink}
                testID="whats-new-email"
              >
                <Text style={[textStyle('bodySmall', '700'), styles.link]}>{SUPPORT_EMAIL}</Text>
              </Pressable>
            </View>
          </View>
        ))}
      </ScrollView>
      {update ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
          <PrimaryButton label={t('whatsNew.gotIt')} onPress={onClose} testID="whats-new-ok" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xxl },
  release: { gap: space.md },
  pill: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    color: colors.brandText,
    textTransform: 'uppercase',
  },
  title: { color: colors.ink },
  section: { gap: space.sm },
  shotWell: {
    alignItems: 'center',
    paddingVertical: space.lg,
    marginBottom: space.xs,
    borderRadius: radius.banner,
    backgroundColor: colors.subtle,
  },
  shot: {
    width: sizes.whatsNewShot,
    aspectRatio: 9 / 19.5,
    borderWidth: sizes.whatsNewShotBorder,
    borderColor: colors.ink,
    borderRadius: radius.whatsNewShot,
    backgroundColor: colors.ink,
  },
  ink: { color: colors.ink },
  point: { flexDirection: 'row', gap: space.sm },
  dot: {
    width: space.sm,
    height: space.sm,
    marginTop: space.sm - 1,
    borderRadius: radius.pill,
    backgroundColor: colors.brand,
  },
  pointText: { flex: 1 },
  thanks: { gap: space.xs, paddingHorizontal: space.xs },
  muted: { color: colors.muted },
  emailLink: { alignSelf: 'flex-start' },
  link: { color: colors.brandLink },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, backgroundColor: colors.background },
});
