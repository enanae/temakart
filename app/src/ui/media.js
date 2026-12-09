// One way to ask the browser about the window or the person's settings.
export const matches = (query) => globalThis.matchMedia?.(query).matches ?? false;
