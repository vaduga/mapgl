import type { LayoutWorkerResource } from '../graph/utils/layout-worker-client';

declare const __webpack_public_path__: string;

// Grafana Pages runs the plugin app in an opaque-origin sandbox. Chrome rejects
// module workers started from Blob URLs there (see Chromium issue 40067939 and
// MapLibre GL JS PR #8912), so Pages starts this bootstrap as a classic worker.
// Ordinary Grafana Cloud also uses it for cross-origin CDN worker modules, but
// starts the bootstrap as a module worker. Queue early messages until the ESM
// worker installs its handler.
export function createClassicWorkerBootstrapSource(workerModuleUrl: string): string {
  return `const pending = [];
const queueMessage = event => {
  event.stopImmediatePropagation();
  pending.push({ data: event.data, ports: event.ports });
};
self.addEventListener('message', queueMessage, true);
import(${JSON.stringify(workerModuleUrl)}).then(() => {
  self.removeEventListener('message', queueMessage, true);
  for (const event of pending) {
    self.dispatchEvent(new MessageEvent('message', event));
  }
}).catch(error => {
  setTimeout(() => { throw error; });
});
`;
}

export function createLayoutWorker(): LayoutWorkerResource | undefined {
  if (typeof Worker === 'undefined') {
    return undefined;
  }

  const publicPath = new URL(__webpack_public_path__, document.baseURI);
  const workerUrl = new URL('layout-worker.mjs', publicPath);
  const isOpaqueOrigin = globalThis.origin === 'null';
  const canUseDirectWorker = !isOpaqueOrigin && workerUrl.origin === location.origin;
  let bootstrapUrl: string | undefined;

  try {
    let worker: Worker;
    if (canUseDirectWorker) {
      worker = new Worker(workerUrl.href, { type: 'module' });
    } else {
      bootstrapUrl = URL.createObjectURL(
        new Blob([createClassicWorkerBootstrapSource(workerUrl.href)], { type: 'application/javascript' })
      );
      worker = isOpaqueOrigin ? new Worker(bootstrapUrl) : new Worker(bootstrapUrl, { type: 'module' });
    }
    return {
      worker,
      dispose: () => {
        worker.terminate();
        if (bootstrapUrl) {
          URL.revokeObjectURL(bootstrapUrl);
        }
      },
    };
  } catch (error) {
    if (bootstrapUrl) {
      URL.revokeObjectURL(bootstrapUrl);
    }
    throw error;
  }
}
