/**
 * Wakes up devices that are waiting for changes (long polling). In-process: with several
 * server instances this would be replaced by a shared channel (Postgres LISTEN/NOTIFY, Redis).
 */
const MAX_WAITERS_PER_ACCOUNT = 20;

export class ChangeHub {
  private waiters = new Map<string, Set<() => void>>();

  /** Resolves when the account has a new change, the time is up, or the request was closed. */
  wait(userId: string, ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal.aborted) return resolve();
      let set = this.waiters.get(userId);
      if (!set) this.waiters.set(userId, (set = new Set()));
      // One account cannot hold an unlimited number of requests open; extra ones just do not wait.
      if (set.size >= MAX_WAITERS_PER_ACCOUNT) return resolve();
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener('abort', done);
        set.delete(done);
        if (set.size === 0) this.waiters.delete(userId);
        resolve();
      };
      const timer = setTimeout(done, ms);
      signal.addEventListener('abort', done);
      set.add(done);
    });
  }

  notify(userId: string): void {
    for (const wake of [...(this.waiters.get(userId) ?? [])]) wake();
  }

  /** Number of devices currently waiting (for the health page and tests). */
  get waiting(): number {
    let n = 0;
    for (const set of this.waiters.values()) n += set.size;
    return n;
  }
}
