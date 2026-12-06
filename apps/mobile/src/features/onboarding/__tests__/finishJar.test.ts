// The phone's key-value store, kept across a simulated relaunch (fresh module instance).
const mockDisk = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockDisk.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockDisk.set(k, v),
    removeItem: async (k: string) => void mockDisk.delete(k),
  },
}));

const load = () => {
  let mod: typeof import('../finishJar') | undefined;
  jest.isolateModules(() => {
    mod = jest.requireActual('../finishJar');
  });
  return mod!;
};

// Finish your jar (design study #6): what Today's card shows after a relaunch.
const stored = (userId: string) => {
  const raw = mockDisk.get(`finishJar:${userId}`);
  return raw === undefined ? null : JSON.parse(raw);
};

describe('Finish your jar', () => {
  beforeEach(() => mockDisk.clear());

  it('a new account starts with both steps open; one step done keeps the card, both end it', async () => {
    await load().startFinishJar('u-1');
    await load().finishStep('u-1', 'lid');
    expect(stored('u-1')).toEqual({ lid: true, people: false });
    await load().finishStep('u-1', 'people');
    expect(stored('u-1')).toBeNull();
  });

  it('an account set up before the card, or one that dismissed it, never gets it from a step', async () => {
    await load().finishStep('u-old', 'lid');
    expect(stored('u-old')).toBeNull();
    const flow = load();
    await flow.startFinishJar('u-1');
    await flow.dismissFinishJar('u-1');
    await load().finishStep('u-1', 'people');
    expect(stored('u-1')).toBeNull();
  });

  it('a garbled stored value counts as no card: a step neither throws nor starts one', async () => {
    mockDisk.set('finishJar:u-1', '{not json');
    await expect(load().finishStep('u-1', 'lid')).resolves.toBeUndefined();
    expect(mockDisk.get('finishJar:u-1')).toBe('{not json');
  });
});
