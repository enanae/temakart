// How the methods section draft says a number of things: "3 codes", "1 answer".
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
export const wasWere = (n) => (n === 1 ? 'was' : 'were');
