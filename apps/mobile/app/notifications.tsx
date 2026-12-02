import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { firstName } from '@/features/jar/shareJar';
import { buildTodayGrid, holdsSlot } from '@/features/jar/todayGrid';
import { RemoveTagDialog } from '@/features/moment/RemoveTagDialog';
import { useRemoveTag } from '@/features/moment/momentTags';
import { useTogetherAction } from '@/features/moment/momentTogether';
import { phoneTimeZone, useToday } from '@/features/jar/useToday';
import { NotificationsView } from '@/features/notifications/NotificationsView';
import { useNotifications } from '@/features/notifications/useNotifications';
import { useFollow } from '@/features/profile/useFollow';
import { useReaderRequests } from '@/features/profile/useReaderRequests';
import { DAY_SLOTS } from '@/features/reminders/reminderPlan';
import { currentSlot } from '@/lib/jars';
import type { NotificationEntry } from '@/features/notifications/notificationsModel';

// /notifications (M3-19; FR-NOT-03): from the bell on Today. Opening it marks everything read.
export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [now] = useState(() => new Date());
  const tz = phoneTimeZone();
  const { userId, data, failed, refresh, markAllRead } = useNotifications();
  const follow = useFollow(userId);
  // Approve / Decline on a request row (0176); answering removes the request and its notification.
  const requests = useReaderRequests(userId, false);
  // Add to profile and Remove on a tag (0191). Removing deletes the tag's notification on the server.
  const together = useTogetherAction();
  const removeTag = useRemoveTag();
  const [removing, setRemoving] = useState<NotificationEntry | null>(null);
  const today = useToday(now);
  const [pulling, setPulling] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (userId !== null) markAllRead();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- markAllRead is a new function each render
    }, [userId]),
  );

  // The pinned reminder: the current day slot, while today's jar doesn't hold it yet.
  const slot = currentSlot(now, tz);
  const tiles = buildTodayGrid({
    localDate: today.jar?.jar?.localDate ?? today.localDate,
    moments: today.jar?.moments ?? [],
    queue: today.queue,
    nowSlot: slot,
    jarTz: today.jar?.jar?.tz ?? null,
  });
  const daySlot = DAY_SLOTS.find((s) => s === slot) ?? null;
  const reminderSlot =
    daySlot !== null && today.jar !== undefined && !tiles.some((tile) => tile.slot === daySlot && holdsSlot(tile))
      ? daySlot
      : null;

  return (
    <>
      <NotificationsView
        data={data}
        failed={failed}
        isRefreshing={pulling}
        reminderSlot={reminderSlot}
        now={now}
        tz={tz}
        insets={insets}
        onClose={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/jars');
        }}
        onRefresh={() => {
          setPulling(true);
          void refresh().finally(() => setPulling(false));
        }}
        onCapture={(s) => router.push({ pathname: '/camera', params: { slot: s } })}
        onOpen={(target) => router.push(target)}
        onFollow={(entry) => {
          const actor = entry.actors[0];
          if (actor) {
            follow.setReading({ authorId: actor.id, username: actor.username, reading: true });
            void refresh();
          }
        }}
        onAnswerRequest={(entry, approve) => {
          const actor = entry.actors[0];
          if (actor) requests.answer({ id: actor.id, username: actor.username }, approve);
        }}
        onTagAnswer={(entry, add) => {
          const momentId = entry.momentId;
          if (!momentId) return;
          if (add) together.mutate({ kind: 'request', momentId }, { onSettled: () => void refresh() });
          else setRemoving(entry);
        }}
      />
      <RemoveTagDialog
        visible={removing !== null}
        name={firstName(removing?.actors[0]?.display_name ?? '')}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          const momentId = removing?.momentId;
          setRemoving(null);
          if (momentId) removeTag.mutate(momentId, { onSettled: () => void refresh() });
        }}
      />
    </>
  );
}
