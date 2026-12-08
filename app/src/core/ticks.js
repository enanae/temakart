// A student's ticks in a set of tick boxes (a multiple response set), kept
// as a list so groups can be compared box by box, as survey tools count
// multiple response sets: a student who ticked two boxes counts in both
// groups. Written out it reads "hum + samf", so every place that shows a
// student's groups as text keeps working.
export class Ticks {
  constructor(labels) {
    this.labels = Object.freeze([...labels]);
  }

  toString() {
    return this.labels.join(' + ');
  }
}

export const NONE = '(none)';

// The groups one value puts a student in: each ticked box, or the value.
export const groupValues = (value) => (value instanceof Ticks ? value.labels : [String(value ?? '') || NONE]);

// Whether a value puts a student in the named group.
export const inGroupValue = (value, group) => groupValues(value).includes(group);
