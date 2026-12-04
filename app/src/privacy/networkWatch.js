// Measures, live, what this page sends out. It counts two things a person
// can check against the promise "nothing leaves your computer":
//   - requests to any website other than the one the app came from
//   - bytes of request bodies sent anywhere (uploads)
// Downloads of the app's own files carry no body and stay on the app's host.
//
// The embedding model runs in a background worker, which has its own network
// access. The worker watches itself with watchScope and reports to the page
// (see NetworkWatch.addReport), so the count covers it too.

const isOutside = (url, home) => !url.startsWith(home) && !/^(data|blob):/.test(url);

function bodySize(body) {
  if (!body) return 0;
  return typeof body === 'string' ? new Blob([body]).size : body.size ?? body.byteLength ?? 0;
}

// Watches one scope (the page's window, or a worker's self) and calls
// report({ otherSiteRequests, bytesSent }) with each new count to add.
export function watchScope(scope, report) {
  const home = scope.location.origin;
  const checkEntries = (entries) => {
    const outside = entries.filter((e) => isOutside(e.name, home)).length;
    if (outside) report({ otherSiteRequests: outside, bytesSent: 0 });
  };
  const countBody = (body) => {
    const size = bodySize(body);
    if (size) report({ otherSiteRequests: 0, bytesSent: size });
  };

  checkEntries(scope.performance.getEntriesByType('resource'));
  new scope.PerformanceObserver((list) => checkEntries(list.getEntries())).observe({ type: 'resource', buffered: false });

  const originalFetch = scope.fetch.bind(scope);
  scope.fetch = (input, init = {}) => {
    countBody(init.body);
    return originalFetch(input, init);
  };

  if (scope.navigator?.sendBeacon) {
    const originalBeacon = scope.navigator.sendBeacon.bind(scope.navigator);
    scope.navigator.sendBeacon = (url, data) => { countBody(data); return originalBeacon(url, data); };
  }

  if (scope.XMLHttpRequest) {
    const originalSend = scope.XMLHttpRequest.prototype.send;
    scope.XMLHttpRequest.prototype.send = function send(body) {
      countBody(body);
      return originalSend.call(this, body);
    };
  }
}

export class NetworkWatch {
  constructor() {
    this.otherSiteRequests = 0;
    this.bytesSent = 0;
    this.listeners = new Set();
    watchScope(window, (counts) => this.addReport(counts));
  }

  onChange(listener) {
    this.listeners.add(listener);
    listener(this);
  }

  // Adds counts measured in this page or reported by a worker.
  addReport({ otherSiteRequests, bytesSent }) {
    this.otherSiteRequests += otherSiteRequests;
    this.bytesSent += bytesSent;
    for (const l of this.listeners) l(this);
  }
}
