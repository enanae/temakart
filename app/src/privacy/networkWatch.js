// Measures, live, what this page sends out. It counts two things a person
// can check against the promise "nothing leaves your computer":
//   - requests to any website other than the one the app came from
//   - bytes of request bodies sent anywhere (uploads)
// Downloads of the app's own files carry no body and stay on the app's host.

const HOME = location.origin;

export class NetworkWatch {
  constructor() {
    this.otherSiteRequests = 0;
    this.bytesSent = 0;
    this.listeners = new Set();
    this.watchResources();
    this.wrapFetch();
    this.wrapBeacon();
    this.wrapXhr();
  }

  onChange(listener) {
    this.listeners.add(listener);
    listener(this);
  }

  notify() { for (const l of this.listeners) l(this); }

  watchResources() {
    const check = (entries) => {
      const outside = entries.filter((e) => !e.name.startsWith(HOME) && !/^(data|blob):/.test(e.name));
      if (outside.length) { this.otherSiteRequests += outside.length; this.notify(); }
    };
    check(performance.getEntriesByType('resource'));
    new PerformanceObserver((list) => check(list.getEntries())).observe({ type: 'resource', buffered: false });
  }

  countBody(body) {
    if (!body) return;
    const size = typeof body === 'string' ? new Blob([body]).size : body.size ?? body.byteLength ?? 0;
    if (size) { this.bytesSent += size; this.notify(); }
  }

  wrapFetch() {
    const original = window.fetch.bind(window);
    window.fetch = (input, init = {}) => {
      this.countBody(init.body ?? (input instanceof Request ? null : undefined));
      return original(input, init);
    };
  }

  wrapBeacon() {
    if (!navigator.sendBeacon) return;
    const original = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => { this.countBody(data); return original(url, data); };
  }

  wrapXhr() {
    const watch = this;
    const original = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function send(body) {
      watch.countBody(body);
      return original.call(this, body);
    };
  }
}
