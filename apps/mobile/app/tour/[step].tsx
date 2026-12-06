import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import { turnOnGuideTips } from '@/features/guide/guideTips';
import { INTRO_STEPS, IntroView } from '@/features/onboarding/IntroView';
import { useAuthStore } from '@/lib/authStore';
import { showToast } from '@/lib/toast';

const stepSchema = z.coerce.number().int().min(1).max(INTRO_STEPS);

// /tour/[step]: Help's Replay the intro, for someone already signed in (the intro itself is a signed-out screen).
// The same three How it works pages; Skip, or Done on the last page, turns every first-time tip back on and goes to
// Today, so the whole first run can be seen again.
export default function TourRoute() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  const parsed = stepSchema.safeParse(useLocalSearchParams<{ step: string }>().step);
  if (!parsed.success) return <Redirect href="/settings/help" />;
  const step = parsed.data as 1 | 2 | 3;
  const finish = () => {
    if (userId) void turnOnGuideTips(userId).then(() => showToast('tipsOn'));
    router.dismissTo('/today');
  };
  return (
    <IntroView
      step={step}
      insets={insets}
      replay
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings/help'))}
      onSignUp={finish}
      onNext={() => router.push({ pathname: '/tour/[step]', params: { step: String(step + 1) } })}
    />
  );
}
