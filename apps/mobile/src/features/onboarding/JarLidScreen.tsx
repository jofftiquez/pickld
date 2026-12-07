import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { track } from '@/lib/analytics';
import { useAuthStore } from '@/lib/authStore';
import { resetTo } from '@/lib/navigation';
import { getSupabase } from '@/lib/supabase';
import { lidColors } from '@/theme/tokens';

import { finishStep } from './finishJar';
import { JarLidView, type LidName } from './JarLidView';

/** Pick your jar, from Today's Finish your jar card: saves profiles.lid_color (also changeable in Edit profile),
 * ticks the step off and goes back. */
export function JarLidScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.session?.user.id);
  const [lid, setLid] = useState<LidName>('pickle');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const onContinue = async () => {
    if (!userId) return;
    setBusy(true);
    setFailed(false);
    try {
      const { error } = await getSupabase().from('profiles').update({ lid_color: lidColors[lid] }).eq('id', userId);
      if (error) throw error;
      // 'me' is Today's own profile read, whose jar card wears the lid.
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ['me'] });
      track('signup_step_completed', { step: 'jar_lid' });
      await finishStep(userId, 'lid');
      if (router.canGoBack()) router.back();
      else resetTo(router, '/');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <JarLidView
      insets={insets}
      lid={lid}
      busy={busy}
      failed={failed}
      onPick={setLid}
      onContinue={() => void onContinue()}
      onBack={() => (router.canGoBack() ? router.back() : resetTo(router, '/'))}
    />
  );
}
