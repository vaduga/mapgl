import { getIconAtlasImage } from './arrow-atlas';

it('shares the arrow atlas and exposes pixels only after decoding', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'decode');
  let finishDecode!: () => void;
  const decode = jest.fn(() => new Promise<void>((resolve) => (finishDecode = resolve)));
  Object.defineProperty(HTMLImageElement.prototype, 'decode', { configurable: true, value: decode });
  const width = jest.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(512);
  const height = jest.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(256);
  try {
    const atlas = getIconAtlasImage();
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
