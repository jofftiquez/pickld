// Finish your jar (design study #6): Jar lid and Your people left setup, so a new account can take its first photo
// sooner. About you starts the card for that account; Today shows it once there is a moment, and it ticks each step
// off as it's saved (or skipped). Done or dismissed, it's gone for good. Accounts set up before this never get it.
// Kept on this phone, per account, like guide tips; nothing is sent anywhere.
import Storage from 'expo-sqlite/kv-store';
import { useEffect } from 'react';
import { z } from 'zod';
import { create } from 'zustand';

import { useAuthStore } from '@/lib/authStore';

export type FinishStep = 'lid' | 'people';
const stepsSchema = z.object({ lid: z.boolean(), people: z.boolean() });
export type FinishSteps = z.infer<typeof stepsSchema>;

const key = (userId: string) => `finishJar:${userId}`;

type FinishJarState = {
  /** The account `steps` belongs to; null until read from the phone. */
  userId: string | null;
  /** Null: no card (never started, finished or dismissed). */
  steps: FinishSteps | null;
};

const useFinishJarStore = create<FinishJarState>()(() => ({ userId: null, steps: null }));

async function save(userId: string, steps: FinishSteps | null): Promise<void> {
  useFinishJarStore.setState({ userId, steps });
  if (steps === null) await Storage.removeItem(key(userId));
  else await Storage.setItem(key(userId), JSON.stringify(steps));
}

async function read(userId: string): Promise<FinishSteps | null> {
  const loaded = useFinishJarStore.getState();
  if (loaded.userId === userId) return loaded.steps;
  const raw = await Storage.getItem(key(userId));
  let steps: FinishSteps | null = null;
  try {
    const parsed = stepsSchema.safeParse(JSON.parse(raw ?? 'null'));
    if (parsed.success) steps = parsed.data;
  } catch {
    // Unreadable: no card.
  }
  useFinishJarStore.setState({ userId, steps });
  return steps;
}

/** A new account (About you saved): its Today offers Finish your jar after the first moment. */
export function startFinishJar(userId: string): Promise<void> {
  return save(userId, { lid: false, people: false });
}

/** A step saved or skipped; the card goes once both are. Nothing happens for an account without the card. */
export async function finishStep(userId: string, step: FinishStep): Promise<void> {
  const steps = await read(userId);
  if (steps === null) return;
  const next = { ...steps, [step]: true };
  await save(userId, next.lid && next.people ? null : next);
}

/** ✕ on the card. */
export function dismissFinishJar(userId: string): Promise<void> {
  return save(userId, null);
}

/** The signed-in account's steps; null while loading and when there's no card. */
export function useFinishJar(): FinishSteps | null {
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  const loadedFor = useFinishJarStore((s) => s.userId);
  const steps = useFinishJarStore((s) => s.steps);
  useEffect(() => {
    // A store that can't be read shows no card.
    if (userId !== null && loadedFor !== userId) read(userId).catch(() => {});
  }, [userId, loadedFor]);
  return userId !== null && loadedFor === userId ? steps : null;
}
