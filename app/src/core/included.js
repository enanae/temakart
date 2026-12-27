// Which answers a list or a picture was made from, in the same words on
// every screen (backlog 13.3): the first sample, the answers to one
// question, or all of them. count: how many were included; of: how many the
// file has; which: what the included ones are called, or null for all;
// nonAnswers: how many were left out because they are set aside as non-answers.
export function includedWords({ count, of, which = null, nonAnswers = 0 }) {
  const n = count.toLocaleString('en-GB');
  const total = of.toLocaleString('en-GB');
  if (which) return `${which} (${n} of ${total} answers)`;
  if (nonAnswers) return `all ${total} answers except ${nonAnswers.toLocaleString('en-GB')} ${nonAnswers === 1 ? 'non-answer' : 'non-answers'}`;
  return count === of ? `all ${total} answers` : `${n} of ${total} answers`;
}

export const FIRST_SAMPLE = 'the first sample';
