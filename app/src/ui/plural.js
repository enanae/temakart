// "1 answer", "2 answers": counts read as normal English.
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
