import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openTodayJar } from '@/features/jar/rollover';
import { phoneTimeZone, useToday } from '@/features/jar/useToday';
import { StreakPage } from '@/features/streak/StreakPage';
import { streakView, useStreak } from '@/features/streak/useStreak';

// /streak (0194; Joff): the calm streak's own page, opened from Today's header button, a streak note or the widget.
export default function StreakScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const { todayDate, jar, queue } = useToday(now);
  const { data, failed, refetch, hide, show, setNotes } = useStreak();
  // As on Today, a photo still waiting in the queue counts for today at once.
  const todayHeld =
    (openTodayJar(jar, now)?.moments.length ?? 0) > 0 ||
    queue.some((item) => item.localDate === todayDate && item.draft !== true);
  const view =
    data === undefined ? undefined : streakView({ data, today: todayDate, todayHeld, now, tz: phoneTimeZone() });
  return (
    <StreakPage
      view={view}
      showStreak={data?.showStreak ?? true}
      notes={data?.streakNotes ?? false}
      failed={failed}
      insets={insets}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/today'))}
      onRetry={refetch}
      onNotes={setNotes}
      onHide={() => {
        hide();
        if (router.canGoBack()) router.back();
        else router.replace('/today');
      }}
      onShow={show}
    />
  );
}
