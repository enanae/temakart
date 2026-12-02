// The candidate models. Each one is served from our own host under /models/.
export const MODELS = {
  'multilingual-e5-small': {
    label: 'multilingual-e5-small (Microsoft, 118 MB int8)',
    // e5 is trained with prefixes. "query: " is the one the authors
    // recommend for symmetric tasks such as similarity and clustering.
    unitPrefix: 'query: ',
    queryPrefix: 'query: ',
  },
  'paraphrase-multilingual-MiniLM-L12-v2': {
    label: 'paraphrase-multilingual-MiniLM-L12-v2 (sentence-transformers, 118 MB int8)',
    unitPrefix: '',
    queryPrefix: '',
  },
};
