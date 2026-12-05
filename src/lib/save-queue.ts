export function createSerialSaveQueue() {
  let pending = Promise.resolve<unknown>(undefined);
  return function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const next = pending.then(operation, operation);
    pending = next.then(() => undefined, () => undefined);
    return next;
  };
}

