export const REVEAL_GAP_MS = 250;

// All artwork starts loading together. Only the next slot can open, even if
// a later image is cached or the first response arrives late.
export function startSequentialReveal(
  images: readonly Promise<unknown>[],
  onShow: (count: number) => void,
  firstDelay = 800,
) {
  const ready = images.map(image => image.catch(() => undefined));
  let stopped = false;
  let count = 0;
  let deadline: ReturnType<typeof setTimeout>;
  // A stalled image must not lock the save and modeling buttons indefinitely.
  const fallback = new Promise<void>(resolve => { deadline = setTimeout(resolve, 8_000); });
  let timer = setTimeout(showNext, firstDelay);

  async function showNext() {
    await Promise.race([ready[count], fallback]);
    if (stopped) return;
    if (count < ready.length) count++;
    onShow(count);
    if (count < ready.length) timer = setTimeout(showNext, REVEAL_GAP_MS);
    else clearTimeout(deadline);
  }

  return () => {
    stopped = true;
    clearTimeout(timer);
    clearTimeout(deadline);
  };
}
