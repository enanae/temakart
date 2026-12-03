// Passes each progress call on to every listener that has that method.
// Listeners can join and leave later (the working screen takes over from
// the reading screen when the person starts reading before the model is done).
export function fanOut(...listeners) {
  let all = [...listeners];
  const control = {
    add: (listener) => { all.push(listener); },
    remove: (listener) => { all = all.filter((l) => l !== listener); },
  };
  return new Proxy(control, {
    get(target, name) {
      if (name in target) return target[name];
      return (...args) => { for (const l of all) l[name]?.(...args); };
    },
  });
}
