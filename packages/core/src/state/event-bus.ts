export type EventListener<T> = (payload: T) => void;

export class EventBus<TEventMap extends { [K in keyof TEventMap]: any }> {
  private readonly listeners = new Map<keyof TEventMap, Set<EventListener<any>>>();

  on<K extends keyof TEventMap>(event: K, listener: EventListener<TEventMap[K]>): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    bucket.add(listener);
    return () => this.off(event, listener);
  }

  off<K extends keyof TEventMap>(event: K, listener: EventListener<TEventMap[K]>): void {
    this.listeners.get(event)?.delete(listener);
  }

  emit<K extends keyof TEventMap>(event: K, payload: TEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    for (const listener of [...bucket]) {
      listener(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
