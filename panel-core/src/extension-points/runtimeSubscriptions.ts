import type { RuntimeSubscription, RuntimeSubscriptionContext, RuntimeSubscriptionProvider } from './contracts';

export class RuntimeSubscriptionController<C extends RuntimeSubscriptionContext = RuntimeSubscriptionContext> {
  private subscriptions: RuntimeSubscription[] = [];
  private generation?: AbortController;

  constructor(private readonly providers: Array<RuntimeSubscriptionProvider<C>>) {}

  async start(context: C): Promise<void> {
    this.dispose();
    const generation = new AbortController();
    this.generation = generation;
    const scoped = this.scope(context, generation.signal);
    try {
      for (const provider of this.providers) {
        if (generation.signal.aborted) {
          return;
        }
        if (provider.isEnabled && !provider.isEnabled(scoped)) {
          continue;
        }
        const subscription = await provider.start(scoped);
        if (generation.signal.aborted) {
          subscription.dispose();
          return;
        }
        this.subscriptions.push(subscription);
      }
    } catch (error) {
      if (generation.signal.aborted) {
        return;
      }
      this.dispose();
      throw error;
    }
  }

  private scope(context: C, signal: AbortSignal): C {
    return {
      ...context,
      signal,
      publish: (event) => {
        if (!signal.aborted) {
          context.publish(event);
        }
      },
    };
  }

  dispose(): void {
    this.generation?.abort();
    const subscriptions = this.subscriptions;
    this.subscriptions = [];
    // Dispose every resource even when one provider has a faulty cleanup.
    const errors: unknown[] = [];
    subscriptions.forEach((subscription) => {
      try {
        subscription.dispose();
      } catch (error) {
        errors.push(error);
      }
    });
    if (errors.length) {
      console.error('Runtime subscription cleanup failed', errors);
    }
  }
}
