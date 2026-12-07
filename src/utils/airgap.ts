/**
 * Privacy Air-Gap Controller ("Aislar Internet")
 * Intercepts and blocks outgoing external fetch, XMLHttpRequest, and WebSocket calls
 * while allowing same-origin local assets, data: and blob: URLs so the offline PWA runs seamlessly.
 */

type Listener = (state: { enabled: boolean; blockedCount: number; lastBlockedUrl: string | null }) => void;

const listeners = new Set<Listener>();
let enabled = false;
let blockedCount = 0;
let lastBlockedUrl: string | null = null;
let installed = false;

let origFetch: typeof window.fetch | null = null;
let origXhrOpen: typeof XMLHttpRequest.prototype.open | null = null;
let origXhrSend: typeof XMLHttpRequest.prototype.send | null = null;
let OrigWebSocket: typeof window.WebSocket | null = null;

function notify() {
  const snapshot = { enabled, blockedCount, lastBlockedUrl };
  listeners.forEach((fn) => fn(snapshot));
}

function isExternalUrl(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith('data:') || raw.startsWith('blob:') || raw.startsWith('about:') || raw.startsWith('#')) {
    return false;
  }
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const parsed = new URL(raw, base);
    if (parsed.protocol === 'ws:' || parsed.protocol === 'wss:') {
      return true;
    }
    return parsed.origin !== base;
  } catch {
    return false;
  }
}

function recordBlock(url: string) {
  blockedCount += 1;
  lastBlockedUrl = url;
  notify();
}

export function installAirGapInterceptors() {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  origFetch = window.fetch.bind(window);
  window.fetch = function patchedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const urlStr =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (enabled && isExternalUrl(urlStr)) {
      recordBlock(urlStr);
      return Promise.reject(new Error(`AIR_GAP_BLOCKED: ${urlStr}`));
    }
    return origFetch!(input, init);
  };

  origXhrOpen = XMLHttpRequest.prototype.open;
  origXhrSend = XMLHttpRequest.prototype.send;
  const blockedMap = new WeakMap<XMLHttpRequest, string>();

  XMLHttpRequest.prototype.open = function patchedOpen(
    method: string,
    url: string | URL,
    async?: boolean,
    username?: string | null,
    password?: string | null
  ) {
    const urlStr = typeof url === 'string' ? url : url.toString();
    if (enabled && isExternalUrl(urlStr)) {
      blockedMap.set(this, urlStr);
    } else {
      blockedMap.delete(this);
    }
    return origXhrOpen!.call(this, method, url, async ?? true, username ?? null, password ?? null);
  };

  XMLHttpRequest.prototype.send = function patchedSend(body?: Document | XMLHttpRequestBodyInit | null) {
    const blockedUrl = blockedMap.get(this);
    if (enabled && blockedUrl) {
      recordBlock(blockedUrl);
      throw new Error(`AIR_GAP_BLOCKED: ${blockedUrl}`);
    }
    return origXhrSend!.call(this, body);
  };

  OrigWebSocket = window.WebSocket;
  const AirGapWebSocket = function (this: WebSocket, url: string | URL, protocols?: string | string[]) {
    const urlStr = typeof url === 'string' ? url : url.toString();
    if (enabled && isExternalUrl(urlStr)) {
      recordBlock(urlStr);
      throw new Error(`AIR_GAP_BLOCKED_WS: ${urlStr}`);
    }
    return protocols !== undefined
      ? new OrigWebSocket!(url, protocols)
      : new OrigWebSocket!(url);
  } as unknown as typeof WebSocket;

  AirGapWebSocket.prototype = OrigWebSocket.prototype;
  Object.defineProperties(AirGapWebSocket, {
    CONNECTING: { value: OrigWebSocket.CONNECTING },
    OPEN: { value: OrigWebSocket.OPEN },
    CLOSING: { value: OrigWebSocket.CLOSING },
    CLOSED: { value: OrigWebSocket.CLOSED },
  });
  window.WebSocket = AirGapWebSocket;
}

export function setAirGapEnabled(next: boolean) {
  installAirGapInterceptors();
  enabled = next;
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.controller?.postMessage({ type: 'SET_AIRGAP', enabled: next });
    navigator.serviceWorker.ready
      .then((reg) => reg.active?.postMessage({ type: 'SET_AIRGAP', enabled: next }))
      .catch(() => undefined);
  }
  notify();
}

export function getAirGapState() {
  return { enabled, blockedCount, lastBlockedUrl };
}

export function subscribeAirGap(listener: Listener): () => void {
  listeners.add(listener);
  listener(getAirGapState());
  return () => {
    listeners.delete(listener);
  };
}
