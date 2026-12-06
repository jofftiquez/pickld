// Gesture-handler's own jest mocks for its native module (not in the shared jest setup).
import 'react-native-gesture-handler/jestSetup';

import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { Linking, Pressable, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { editsSchema, type Edits, type Place } from '../edits';
import { OverlayLayer } from '../overlays/OverlayLayer';
import { unregisterOverlayRenderer } from '../overlays/registry';
import type { PlaceLookup } from '../place/currentPlace';
import { NearbyPlacesProvider, type NearbySearch } from '../place/nearbyPlaces';
import { PhotoPlaceProvider, type Coords } from '../place/photoPlace';
import { PlacePanel } from '../place/PlacePanel';
import { registerPlaceRenderer } from '../place/PlaceOverlay';
import { useEditorState } from '../useEditorState';

// The Place panel wired to the real editor state and overlay layer, so each keystroke and tap is checked
// on the edits that get saved and the sticker drawn on the photo.
jest.mock('react-native-reanimated', () => jest.requireActual('./reanimatedStandIn'));

const EMPTY: Edits = { v: 1, filter: 'original', overlays: [] };

function Harness({
  initial = EMPTY,
  lookUp,
  photo = null,
  lookUpPhoto,
  nearby = null,
  adult = false,
}: {
  initial?: Edits;
  lookUp: () => Promise<PlaceLookup>;
  photo?: Coords | null;
  lookUpPhoto?: (coords: Coords) => Promise<PlaceLookup>;
  nearby?: NearbySearch | null;
  /** The edit session's answer: an account known to be 18 or over. */
  adult?: boolean;
}) {
  const editor = useEditorState(initial);
  const selected = editor.edits.overlays.find((o): o is Place => o.type === 'place' && o.id === editor.selectedId);
  return (
    <PhotoPlaceProvider value={photo}>
      <NearbyPlacesProvider value={adult}>
        <GestureHandlerRootView>
          <OverlayLayer
            overlays={editor.edits.overlays}
            selectedId={editor.selectedId}
            width={300}
            height={400}
            onSelect={editor.selectOverlay}
            onTransform={editor.transformOverlay}
            onBringToFront={editor.bringToFront}
            onDelete={editor.deleteOverlay}
          />
          <PlacePanel
            selected={selected ?? null}
            onAdd={editor.addOverlay}
            onUpdate={editor.updateOverlay}
            lookUp={lookUp}
            lookUpPhoto={lookUpPhoto ?? (() => Promise.reject(new Error('no photo lookup in this test')))}
            nearby={nearby}
          />
          <Pressable accessibilityLabel="Undo" onPress={editor.undo} testID="undo" />
          <Text testID="edits">{JSON.stringify(editor.edits)}</Text>
        </GestureHandlerRootView>
      </NearbyPlacesProvider>
    </PhotoPlaceProvider>
  );
}

const edits = (): Edits => editsSchema.parse(JSON.parse(String(screen.getByTestId('edits').props.children)));
const field = () => screen.getByLabelText('Place');
const useCurrent = () => screen.getByRole('button', { name: 'Use where I am' });
const never = () => new Promise<PlaceLookup>(() => {});
const pending = () => new Promise<never>(() => {});

beforeAll(() => registerPlaceRenderer());
afterAll(() => unregisterOverlayRenderer('place'));

describe('PlacePanel', () => {
  it('adds nothing until the user types or asks; typing shows the place on the photo', async () => {
    const lookUp = jest.fn(never);
    await render(<Harness lookUp={lookUp} />);
    expect(edits().overlays).toEqual([]);
    expect(lookUp).not.toHaveBeenCalled();
    expect(screen.getByText('Only the words on the sticker are saved. Pickld never saves a location.')).toBeTruthy();

    await fireEvent.changeText(field(), 'Sa');
    await fireEvent.changeText(field(), 'Sagada');
    expect(edits().overlays).toHaveLength(1);
    expect(edits().overlays[0]).toMatchObject({ type: 'place', text: 'Sagada', color: 'white' });
    expect(screen.getByRole('button', { name: 'Place: Sagada' })).toBeTruthy();
    // Typing into one place is one Undo step.
    await fireEvent.press(screen.getByTestId('undo'));
    expect(edits().overlays).toEqual([]);
  });

  it('a longer name keeps its letters the same size: the sticker widens with it', async () => {
    await render(<Harness lookUp={never} />);
    await fireEvent.changeText(field(), 'Pai');
    const short = edits().overlays[0]!.scale;
    await fireEvent.changeText(field(), 'Pai, Mae Hong Son');
    expect(edits().overlays[0]!.scale).toBeGreaterThan(short * 2);
  });

  it('Use where I am fills in the town, which the user can then change', async () => {
    await render(<Harness lookUp={() => Promise.resolve({ kind: 'found', text: 'Baguio' })} />);
    await fireEvent.press(useCurrent());
    expect(edits().overlays).toMatchObject([{ type: 'place', text: 'Baguio' }]);
    expect(field().props.value).toBe('Baguio');
    await fireEvent.changeText(field(), 'Session Road, Baguio');
    expect(edits().overlays).toMatchObject([{ type: 'place', text: 'Session Road, Baguio' }]);
  });

  it('Places near you lists nearby places for an adult, and the picked name is all that goes on the sticker', async () => {
    const nearby = {
      here: jest.fn(() =>
        Promise.resolve({
          kind: 'found' as const,
          places: [
            { name: 'Kanin Club', area: 'Bonifacio Global City' },
            { name: 'Wildflour Café + Bakery', area: 'Bonifacio Global City' },
          ],
        }),
      ),
      at: jest.fn(() => Promise.resolve({ kind: 'none' as const })),
    };
    await render(<Harness lookUp={never} nearby={nearby} adult />);
    expect(nearby.here).not.toHaveBeenCalled(); // nothing is looked up until the tap
    await fireEvent.press(screen.getByRole('button', { name: 'Places near you' }));
    const list = screen.getByTestId('place-nearby-list');
    expect(within(list).getAllByRole('button')).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Kanin Club, Bonifacio Global City' }));
    expect(edits().overlays).toMatchObject([{ type: 'place', text: 'Kanin Club' }]);
    expect(screen.queryByTestId('place-nearby-list')).toBeNull();
    expect(nearby.at).not.toHaveBeenCalled();
  });

  it('searches around a picked photo’s own location, and says when nothing is there', async () => {
    const nearby = { here: jest.fn(pending), at: jest.fn(() => Promise.resolve({ kind: 'none' as const })) };
    await render(<Harness lookUp={never} nearby={nearby} adult photo={{ latitude: 14.55, longitude: 121.05 }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Places where this was taken' }));
    expect(nearby.at).toHaveBeenCalledWith({ latitude: 14.55, longitude: 121.05 });
    expect(nearby.here).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('No places found nearby. Type the place instead.');
    expect(edits().overlays).toEqual([]);
  });

  it('never offers places nearby to someone under 18, or before the account is known', async () => {
    const nearby = { here: jest.fn(pending), at: jest.fn(pending) };
    await render(<Harness lookUp={never} nearby={nearby} />);
    expect(screen.queryByRole('button', { name: 'Places near you' })).toBeNull();
    // Their town stays one tap away.
    expect(useCurrent()).toBeTruthy();
  });

  it('offers no photo location for a photo without one (a camera shot)', async () => {
    await render(<Harness lookUp={never} />);
    expect(screen.queryByRole('button', { name: 'Use the photo’s location' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Use where I am' })).toBeTruthy();
  });

  it('offers the photo’s location for a photo that carries one, and fills in its town on the tap', async () => {
    const lookUpPhoto = jest.fn(() => Promise.resolve<PlaceLookup>({ kind: 'found', text: 'Sagada' }));
    const lookUp = jest.fn(never);
    await render(<Harness lookUp={lookUp} lookUpPhoto={lookUpPhoto} photo={{ latitude: 17.08, longitude: 120.9 }} />);
    expect(lookUpPhoto).not.toHaveBeenCalled(); // nothing is looked up until the tap
    await fireEvent.press(screen.getByRole('button', { name: 'Use the photo’s location' }));
    expect(lookUpPhoto).toHaveBeenCalledWith({ latitude: 17.08, longitude: 120.9 });
    expect(lookUp).not.toHaveBeenCalled();
    expect(edits().overlays).toMatchObject([{ type: 'place', text: 'Sagada' }]);
    expect(JSON.stringify(edits())).not.toMatch(/17\.08|120\.9|latitude/);
  });

  it('says when the photo’s town isn’t found', async () => {
    await render(
      <Harness
        lookUp={never}
        lookUpPhoto={() => Promise.resolve({ kind: 'failed' })}
        photo={{ latitude: 17.08, longitude: 120.9 }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Use the photo’s location' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Couldn’t find the town for this photo. Type the place instead.',
    );
    expect(edits().overlays).toEqual([]);
  });

  it('says so when location is off or the town isn’t found, and adds nothing', async () => {
    let result: PlaceLookup = { kind: 'denied' };
    await render(<Harness lookUp={() => Promise.resolve(result)} />);
    await fireEvent.press(useCurrent());
    expect(screen.getByRole('alert')).toHaveTextContent(/Location is off for Pickld/);
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await fireEvent.press(screen.getByRole('button', { name: 'Open Settings' }));
    expect(openSettings).toHaveBeenCalledTimes(1);
    result = { kind: 'failed' };
    await fireEvent.press(useCurrent());
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t find your town. Type the place instead.');
    expect(screen.queryByRole('button', { name: 'Open Settings' })).toBeNull();
    expect(edits().overlays).toEqual([]);
  });

  it('a color applies to the selected place', async () => {
    await render(<Harness lookUp={never} />);
    await fireEvent.changeText(field(), 'Siargao');
    await act(() =>
      fireEvent.press(within(screen.getByTestId('place-colors')).getByRole('button', { name: 'Yellow' })),
    );
    expect(edits().overlays).toMatchObject([{ text: 'Siargao', color: 'butter' }]);
  });
});
