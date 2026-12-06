import { requireOptionalNativeModule } from 'expo';
import * as Location from 'expo-location';
import { createContext, useContext } from 'react';
import { z } from 'zod';

import type { Coords } from './photoPlace';

// "Places near you" for the Place sticker (FR-CAP-05; Joff, 2026-12-06): restaurants, cafés and other places near
// the phone or near where a picked photo was taken, from Apple Maps on the phone (modules/pickld-places). Only
// the name the user picks goes on the sticker, like a typed place; the coordinates are never saved or sent to
// Pickld. iOS only: Android has no free on-device equivalent and keeps typing the place or its town. Google
// Places is the option Joff wants to revisit for Android later.

type NativePlaces = {
  nearby(latitude: number, longitude: number, radius: number): Promise<unknown>;
  requestPreciseLocation(): Promise<boolean>;
};

const native = requireOptionalNativeModule<NativePlaces>('PickldPlaces');

/** How far around the point to look, in metres: the place someone is standing in, not the neighbourhood. */
const RADIUS = 150;

const placesSchema = z.array(z.object({ name: z.string().min(1), area: z.string(), distance: z.number() }));

export type NearbyPlace = { name: string; area: string };
export type NearbyLookup =
  | { kind: 'found'; places: NearbyPlace[] }
  | { kind: 'none' }
  | { kind: 'denied' }
  /** Location is on but Precise Location isn't: the fix is too rough to name a place. */
  | { kind: 'imprecise' }
  | { kind: 'failed' };

export type NearbySearch = {
  /** Around the phone, asked only when the user taps the button. */
  here: () => Promise<NearbyLookup>;
  /** Around a picked photo's own coordinates (photoPlace.ts); iOS searches without asking for location. */
  at: (coords: Coords) => Promise<NearbyLookup>;
};

async function placesAt(coords: Coords): Promise<NearbyLookup> {
  if (!native) return { kind: 'failed' };
  try {
    const places = placesSchema.parse(await native.nearby(coords.latitude, coords.longitude, RADIUS));
    return places.length > 0
      ? { kind: 'found', places: places.map(({ name, area }) => ({ name, area })) }
      : { kind: 'none' };
  } catch {
    return { kind: 'failed' };
  }
}

async function placesHere(): Promise<NearbyLookup> {
  if (!native) return { kind: 'failed' };
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return { kind: 'denied' };
    if (!(await native.requestPreciseLocation())) return { kind: 'imprecise' };
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return await placesAt({ latitude: coords.latitude, longitude: coords.longitude });
  } catch {
    return { kind: 'failed' };
  }
}

/** The search on this phone, or null where there is none (Android, or a build without the module). */
export const nearbySearch: NearbySearch | null = native ? { here: placesHere, at: placesAt } : null;

const NearbyPlacesContext = createContext(false);

/**
 * Whether the person editing may name exact places: false until their account is known and for anyone under 18,
 * who keep their town (Joff, 2026-12-06). The edit sessions provide it.
 */
export const NearbyPlacesProvider = NearbyPlacesContext.Provider;

export function useNearbyPlacesAllowed(): boolean {
  return useContext(NearbyPlacesContext);
}
