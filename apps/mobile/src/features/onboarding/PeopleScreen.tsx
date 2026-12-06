import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { track } from '@/lib/analytics';
import { useAuthStore } from '@/lib/authStore';
import { resetTo } from '@/lib/navigation';
import { getSupabase } from '@/lib/supabase';

import { finishStep } from './finishJar';
import { emptyPeople, toggleAnswer, type PeopleAnswers } from './peopleModel';
import { PeopleView } from './PeopleView';

/** Your people, from Today's Finish your jar card: answers go to the owner-only onboarding_answers row; Skip saves
 * nothing. Either ticks the step off and goes back. */
export function PeopleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.session?.user.id);
  const [answers, setAnswers] = useState<PeopleAnswers>(emptyPeople);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const moveOn = async () => {
    if (!userId) return;
    track('signup_step_completed', { step: 'people' });
    await finishStep(userId, 'people');
    if (router.canGoBack()) router.back();
    else resetTo(router, '/');
  };

  const onContinue = async () => {
    if (!userId) return;
    setBusy(true);
    setFailed(false);
    try {
      const { error } = await getSupabase()
        .from('onboarding_answers')
        .upsert({ user_id: userId, ...answers });
      if (error) throw error;
      await moveOn();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PeopleView
      insets={insets}
      answers={answers}
      busy={busy}
      failed={failed}
      onToggle={(group, key) => setAnswers((a) => toggleAnswer(a, group, key))}
      onContinue={() => void onContinue()}
      onSkip={() => void moveOn()}
      onBack={() => (router.canGoBack() ? router.back() : resetTo(router, '/'))}
    />
  );
}
