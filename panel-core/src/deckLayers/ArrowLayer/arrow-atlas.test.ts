import { getIconAtlasImage } from './arrow-atlas';

it('keeps the SVG source available when browser image APIs are unavailable', () => {
  const image = Object.getOwnPropertyDescriptor(globalThis, 'Image');
  Object.defineProperty(globalThis, 'Image', { configurable: true, value: undefined });
  try {
    expect(getIconAtlasImage()).toMatch(/^data:image\/svg\+xml/);
  } finally {
    if (image) {
      Object.defineProperty(globalThis, 'Image', image);
    } else {
      Reflect.deleteProperty(globalThis, 'Image');
    }
  }
});

it('shares the arrow atlas and exposes pixels only after decoding', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode');
  let finishDecode!: () => void;
  const decode = jest.fn(() => new Promise<void>((resolve) => (finishDecode = resolve)));
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { configurable: true, value: decode });
  const width = jest.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(512);
  const height = jest.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(256);
  try {
    const atlas = getIconAtlasImage();
    if (typeof atlas === 'string') {
      throw new Error('Expected an image atlas in a browser environment');
    }
    const ready = jest.fn();
    void atlas.then(ready);
    expect(getIconAtlasImage()).toBe(atlas);
    expect(decode).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(ready).not.toHaveBeenCalled();

    finishDecode();
    const canvas = await atlas;
    expect([canvas.width, canvas.height]).toEqual([512, 256]);
    expect(canvas.getContext('2d')?.drawImage).toHaveBeenCalledWith(expect.any(HTMLImageElement), 0, 0);
  } finally {
    width.mockRestore();
    height.mockRestore();
    if (descriptor) {
      Object.defineProperty(HTMLImageElement.prototype, 'decode', descriptor);
    } else {
      Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
    }
  }
});
