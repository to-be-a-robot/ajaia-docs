// Framework-free autosave state machine. No React, no fetch: the caller passes in how to read
// the content and how to save it, which keeps this unit-testable with fake timers.
//
//   saved ──change──▶ dirty ──debounce / flush──▶ saving ──ok──▶ saved (or save again if changed)
//                                                   │
//                       retryable error ◀───────────┤──▶ conflict (409, terminal)
//                       (error, backoff, retry)     └──▶ blocked (400/403/404…, terminal)

export type AutosaveStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict' | 'blocked';

/** Why saving was blocked, when the UI should react differently (e.g. 'noAccess' links home). */
export type BlockedReason = 'noAccess';

export type SaveOutcome =
  | { kind: 'saved'; version: number }
  | { kind: 'conflict' }
  | { kind: 'blocked'; message: string; reason?: BlockedReason }
  | { kind: 'retry' };

export interface AutosaveState {
  status: AutosaveStatus;
  /** Last version the server confirmed for our content. */
  version: number;
  /** Server message when blocked. */
  message: string | null;
  reason: BlockedReason | null;
}

export interface AutosaveOptions {
  initialVersion: number;
  /** The content as the editor serializes it right now (so "unchanged" compares like with like). */
  initialHtml: string;
  getHtml: () => string;
  save: (html: string, version: number) => Promise<SaveOutcome>;
  onStateChange?: (state: AutosaveState) => void;
  debounceMs?: number;
  /** Delay before retry number `attempt` (0-based). */
  backoffMs?: (attempt: number) => number;
}

const RETRY_DELAYS = [1000, 2000, 4000, 8000, 16000];
export const defaultBackoff = (attempt: number): number => RETRY_DELAYS[attempt] ?? 30000;

type Timer = ReturnType<typeof setTimeout>;

export class AutosaveController {
  private version: number;
  private savedHtml: string;
  private status: AutosaveStatus = 'saved';
  private message: string | null = null;
  private reason: BlockedReason | null = null;
  private inFlight = false;
  private queued = false;
  private debounceTimer: Timer | null = null;
  private retryTimer: Timer | null = null;
  private retryAttempt = 0;
  private disposed = false;
  private paused = false;
  private readonly debounceMs: number;
  private readonly backoffMs: (attempt: number) => number;

  constructor(private readonly opts: AutosaveOptions) {
    this.version = opts.initialVersion;
    this.savedHtml = opts.initialHtml;
    this.debounceMs = opts.debounceMs ?? 800;
    this.backoffMs = opts.backoffMs ?? defaultBackoff;
  }

  getState(): AutosaveState {
    return { status: this.status, version: this.version, message: this.message, reason: this.reason };
  }

  /** Call on every editor change. Restarts the debounce. */
  notifyChange(): void {
    if (this.isStopped()) return;
    if (this.status === 'saved') this.setStatus('dirty');
    this.clearDebounce();
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.flush();
    }, this.debounceMs);
  }

  /** Save now if there's anything unsaved (blur, unmount, debounce, retry). */
  async flush(): Promise<void> {
    this.clearDebounce();
    if (this.isStopped()) return;
    if (this.inFlight) {
      this.queued = true; // one follow-up, whatever the number of flushes meanwhile
      return;
    }
    const html = this.readHtml();
    if (html === this.savedHtml) {
      this.clearRetry();
      this.setStatus('saved');
      return;
    }

    this.clearRetry();
    this.inFlight = true;
    if (this.status !== 'error') this.setStatus('saving'); // keep "retrying" visible during retries
    let outcome: SaveOutcome;
    try {
      outcome = await this.opts.save(html, this.version);
    } catch {
      outcome = { kind: 'retry' };
    }
    this.inFlight = false;
    this.handleOutcome(outcome, html);
  }

  /** True while something typed isn't confirmed by the server (drives beforeunload). */
  hasUnsavedChanges(): boolean {
    return this.inFlight || this.readHtml() !== this.savedHtml;
  }

  /** Stop saving without flushing (e.g. while deleting the doc). Keeps the version. */
  pause(): void {
    this.paused = true;
    this.clearDebounce();
    this.clearRetry();
  }

  /** Undo pause(): save whatever is still unsaved. */
  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.readHtml() !== this.savedHtml) void this.flush();
  }

  /** Stop timers. An in-flight request may finish, but nothing new starts. */
  dispose(): void {
    this.disposed = true;
    this.clearDebounce();
    this.clearRetry();
  }

  private handleOutcome(outcome: SaveOutcome, sentHtml: string): void {
    switch (outcome.kind) {
      case 'saved': {
        this.version = outcome.version;
        this.savedHtml = sentHtml;
        this.retryAttempt = 0;
        if (this.disposed) return;
        const changedSince = this.readHtml() !== this.savedHtml;
        if (this.queued) {
          this.queued = false;
          void this.flush();
        } else if (changedSince && this.debounceTimer === null) {
          void this.flush();
        } else {
          // Still typing (debounce pending) → wait for it; otherwise all caught up.
          this.setStatus(changedSince ? 'dirty' : 'saved');
        }
        return;
      }
      case 'conflict':
        this.stop('conflict', null);
        return;
      case 'blocked':
        this.reason = outcome.reason ?? null;
        this.stop('blocked', outcome.message);
        return;
      case 'retry': {
        this.queued = false; // the retry sends the latest content anyway
        this.setStatus('error');
        if (this.disposed) return;
        const delay = this.backoffMs(this.retryAttempt);
        this.retryAttempt += 1;
        this.retryTimer = setTimeout(() => {
          this.retryTimer = null;
          void this.flush();
        }, delay);
        return;
      }
    }
  }

  private stop(status: 'conflict' | 'blocked', message: string | null): void {
    this.queued = false;
    this.clearDebounce();
    this.clearRetry();
    this.message = message;
    this.setStatus(status);
  }

  private isStopped(): boolean {
    return this.disposed || this.paused || this.status === 'conflict' || this.status === 'blocked';
  }

  private readHtml(): string {
    try {
      return this.opts.getHtml();
    } catch {
      return this.savedHtml; // editor already destroyed: nothing more to save
    }
  }

  private setStatus(status: AutosaveStatus): void {
    this.status = status;
    this.opts.onStateChange?.(this.getState());
  }

  private clearDebounce(): void {
    if (this.debounceTimer !== null) clearTimeout(this.debounceTimer);
    this.debounceTimer = null;
  }

  private clearRetry(): void {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }
}
