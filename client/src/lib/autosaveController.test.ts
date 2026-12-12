import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutosaveController, type SaveOutcome } from './autosaveController';

interface Call {
  html: string;
  version: number;
  settled: boolean;
  resolve: (o: SaveOutcome) => void;
}

/** A fake editor plus a save function whose responses the test resolves by hand. */
function setup() {
  let html = '<p></p>';
  const calls: Call[] = [];
  let inFlight = 0;
  let maxInFlight = 0;

  const save = vi.fn(
    (sentHtml: string, version: number) =>
      new Promise<SaveOutcome>((resolve) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        const call: Call = {
          html: sentHtml,
          version,
          settled: false,
          resolve: (o) => {
            call.settled = true;
            inFlight -= 1;
            resolve(o);
          },
        };
        calls.push(call);
      }),
  );

  const controller = new AutosaveController({
    initialVersion: 1,
    initialHtml: html,
    getHtml: () => html,
    save,
    debounceMs: 800,
    backoffMs: (attempt) => [1000, 2000, 4000][attempt] ?? 4000,
  });

  /** Typing: the editor content changes, then the editor notifies. */
  const type = (next: string) => {
    html = next;
    controller.notifyChange();
  };
  /** Answer the pending request and let the controller react. */
  const respond = async (outcome: SaveOutcome) => {
    const pending = calls.find((c) => !c.settled);
    if (!pending) throw new Error('no request in flight');
    pending.resolve(outcome);
    await vi.advanceTimersByTimeAsync(0);
  };
  /** Blur: flush without awaiting (the save resolves only when the test responds). */
  const blur = async () => {
    void controller.flush();
    await vi.advanceTimersByTimeAsync(0);
  };

  return { controller, save, calls, type, respond, blur, maxInFlight: () => maxInFlight };
}

describe('AutosaveController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces rapid changes into one save with the latest content', async () => {
    const { controller, save, calls, type, respond } = setup();

    type('<p>a</p>');
    await vi.advanceTimersByTimeAsync(300);
    type('<p>ab</p>');
    await vi.advanceTimersByTimeAsync(300);
    type('<p>abc</p>');
    expect(controller.getState().status).toBe('dirty');
    await vi.advanceTimersByTimeAsync(799);
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(calls[0]).toMatchObject({ html: '<p>abc</p>', version: 1 });
    expect(controller.getState().status).toBe('saving');

    await respond({ kind: 'saved', version: 2 });
    expect(controller.getState()).toMatchObject({ status: 'saved', version: 2 });
  });

  it('a change during a save queues exactly one follow-up with the latest content', async () => {
    const { controller, save, calls, type, respond, blur } = setup();

    type('<p>one</p>');
    await blur();
    expect(save).toHaveBeenCalledTimes(1);

    // Keep typing while the first save is in flight, and flush several times (blur + debounce).
    type('<p>two</p>');
    await blur();
    type('<p>three</p>');
    await blur();
    await vi.advanceTimersByTimeAsync(800);
    expect(save).toHaveBeenCalledTimes(1);

    await respond({ kind: 'saved', version: 2 });
    expect(save).toHaveBeenCalledTimes(2);
    expect(calls[1]).toMatchObject({ html: '<p>three</p>', version: 2 });

    await respond({ kind: 'saved', version: 3 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(save).toHaveBeenCalledTimes(2);
    expect(controller.getState()).toMatchObject({ status: 'saved', version: 3 });
  });

  it('never has more than one request in flight', async () => {
    const { calls, type, respond, blur, maxInFlight } = setup();

    for (let i = 0; i < 20; i++) {
      type(`<p>${i}</p>`);
      await blur();
      await vi.advanceTimersByTimeAsync(100);
      if (i % 5 === 4) await respond({ kind: 'saved', version: calls.length + 1 });
    }
    while (calls.some((c) => !c.settled)) {
      await respond({ kind: 'saved', version: calls.length + 1 });
      await vi.advanceTimersByTimeAsync(1000);
    }

    expect(maxInFlight()).toBe(1);
    expect(calls.at(-1)!.html).toBe('<p>19</p>');
  });

  it('a failed save keeps the version and retries with backoff', async () => {
    const { controller, save, calls, type, respond } = setup();

    type('<p>a</p>');
    await vi.advanceTimersByTimeAsync(800);
    await respond({ kind: 'retry' });
    expect(controller.getState()).toMatchObject({ status: 'error', version: 1 });

    // Retry 1 after 1s, same version.
    await vi.advanceTimersByTimeAsync(999);
    expect(save).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(2);
    expect(calls[1]).toMatchObject({ html: '<p>a</p>', version: 1 });
    expect(controller.getState().status).toBe('error'); // keeps showing "retrying"

    // Retry 2 after 2s.
    await respond({ kind: 'retry' });
    await vi.advanceTimersByTimeAsync(1999);
    expect(save).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(3);
    expect(calls[2]).toMatchObject({ html: '<p>a</p>', version: 1 });

    await respond({ kind: 'saved', version: 2 });
    expect(controller.getState()).toMatchObject({ status: 'saved', version: 2 });
    await vi.advanceTimersByTimeAsync(60000);
    expect(save).toHaveBeenCalledTimes(3);
  });

  it('a 409 stops all saves (conflict)', async () => {
    const { controller, save, type, respond, blur } = setup();

    type('<p>a</p>');
    await vi.advanceTimersByTimeAsync(800);
    type('<p>ab</p>');
    await blur(); // queued behind the in-flight save
    await respond({ kind: 'conflict' });
    expect(controller.getState().status).toBe('conflict');

    type('<p>abc</p>');
    await blur();
    await vi.advanceTimersByTimeAsync(60000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(controller.getState().status).toBe('conflict');
    expect(controller.hasUnsavedChanges()).toBe(true);
  });

  it('a 403 goes to blocked with the server message and does not retry', async () => {
    const { controller, save, type, respond } = setup();

    type('<p>a</p>');
    await vi.advanceTimersByTimeAsync(800);
    await respond({ kind: 'blocked', message: 'You have view-only access' });
    expect(controller.getState()).toMatchObject({
      status: 'blocked',
      message: 'You have view-only access',
    });

    type('<p>ab</p>');
    await vi.advanceTimersByTimeAsync(60000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('a 404 (access revoked) goes to blocked with reason noAccess and stops saving', async () => {
    const { controller, save, type, respond } = setup();

    type('<p>a</p>');
    await vi.advanceTimersByTimeAsync(800);
    await respond({ kind: 'blocked', reason: 'noAccess', message: 'You no longer have access to this document.' });
    expect(controller.getState()).toMatchObject({ status: 'blocked', reason: 'noAccess' });

    type('<p>ab</p>');
    await vi.advanceTimersByTimeAsync(60000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('pause() stops saving without flushing; resume() saves what is still unsaved', async () => {
    const { controller, save, calls, type, respond } = setup();

    type('<p>a</p>');
    controller.pause();
    await controller.flush(); // e.g. unmount while deleting
    await vi.advanceTimersByTimeAsync(5000);
    expect(save).not.toHaveBeenCalled();

    controller.resume();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(1);
    expect(calls[0]).toMatchObject({ html: '<p>a</p>', version: 1 });
    await respond({ kind: 'saved', version: 2 });
    expect(controller.getState()).toMatchObject({ status: 'saved', version: 2 });
  });
});
