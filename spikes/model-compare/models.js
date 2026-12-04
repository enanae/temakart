// The candidate sentence embedding models, as transformers.js loads them
// from Hugging Face. Sizes are the ONNX file the browser downloads.
// Prefixes follow each model card: e5 and EmbeddingGemma are trained with a
// short instruction in front of the text; the others take plain text.

const GEMMA_PREFIX = 'task: sentence similarity | query: ';

export const MODELS = {
  'minilm-q8': {
    repo: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2', dtype: 'q8', pooling: 'mean',
    label: 'Multilingual MiniLM (the app today)', downloadMB: 118,
  },
  'minilm-fp32': {
    repo: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2', dtype: 'fp32', pooling: 'mean',
    label: 'Multilingual MiniLM, full precision', downloadMB: 470,
  },
  'e5-small-q8': {
    repo: 'Xenova/multilingual-e5-small', dtype: 'q8', pooling: 'mean', prefix: 'query: ',
    label: 'Multilingual E5 small', downloadMB: 118,
  },
  'e5-base-q8': {
    repo: 'Xenova/multilingual-e5-base', dtype: 'q8', pooling: 'mean', prefix: 'query: ',
    label: 'Multilingual E5 base', downloadMB: 279,
  },
  'mpnet-q8': {
    repo: 'Xenova/paraphrase-multilingual-mpnet-base-v2', dtype: 'q8', pooling: 'mean',
    label: 'Multilingual MPNet (MiniLM\'s larger sibling)', downloadMB: 279,
  },
  'nb-sbert-q8': {
    repo: 'lebchen/nb-sbert-base-onnx', dtype: 'q8', pooling: 'mean',
    label: 'NB-SBERT base (National Library of Norway)', downloadMB: 178,
  },
  // The plain 4-bit file needs an operator the browser runtime lacks
  // (GatherBlockQuantized), so we use the copy made without it.
  'gemma-q4': {
    repo: 'onnx-community/embeddinggemma-300m-ONNX', dtype: 'fp32', modelFile: 'model_no_gather_q4', pooling: 'sentence_embedding',
    externalData: true, prefix: GEMMA_PREFIX, label: 'EmbeddingGemma 300M, 4-bit', downloadMB: 196,
  },
  'gemma-q8': {
    repo: 'onnx-community/embeddinggemma-300m-ONNX', dtype: 'q8', pooling: 'sentence_embedding',
    externalData: true, prefix: GEMMA_PREFIX, label: 'EmbeddingGemma 300M, 8-bit', downloadMB: 310,
  },
  'granite-97m': {
    repo: 'ibm-granite/granite-embedding-97m-multilingual-r2', dtype: 'fp32', modelFile: 'model_quint8_avx2',
    pooling: 'cls', label: 'Granite embedding 97M multilingual (IBM, 8-bit)', downloadMB: 98,
  },
  // Our own browser copies (spikes/nb-sbert-onnx), served from disk in the
  // GitHub Actions check.
  'nb-sbert-v1-ours': {
    repo: 'local/nb-sbert-v1-base', dtype: 'q8', pooling: 'mean',
    label: 'NB-SBERT base, our own copy', downloadMB: 178,
  },
  'nb-sbert-v2-ours': {
    repo: 'local/nb-sbert-v2-base', dtype: 'q8', pooling: 'mean',
    label: 'NB-SBERT v2 base, our own copy', downloadMB: 178,
  },
};
