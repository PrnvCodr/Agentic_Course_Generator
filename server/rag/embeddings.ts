import type { FeatureExtractionPipeline } from '@huggingface/transformers';

export const EMBEDDING_VERSION = 'minilm-l6-v2-q8-384-v1';
export const EMBEDDING_SIZE = 384;
export const denseEnabled = () => process.env.EMBEDDING_MODE === 'local' && Boolean(process.env.QDRANT_URL);

let model: Promise<FeatureExtractionPipeline> | undefined;
let pending = Promise.resolve();

export function embed(text: string): Promise<number[]> {
  const task = pending.then(async () => {
    model ??= import('@huggingface/transformers').then(async ({ env, pipeline }) => {
      env.allowLocalModels = process.env.EMBEDDING_LOCAL_ONLY === '1';
      if (process.env.EMBEDDING_LOCAL_DIR) env.localModelPath = process.env.EMBEDDING_LOCAL_DIR;
      env.allowRemoteModels = process.env.EMBEDDING_LOCAL_ONLY !== '1';
      env.cacheDir = process.env.EMBEDDING_CACHE_DIR || './models-cache';
      if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1;
      return pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8', device: 'cpu' });
    }).catch((error) => {
      model = undefined;
      throw error;
    });
    const extract = await model;
    const vector = await extract(text, { pooling: 'mean', normalize: true });
    return Array.from(vector.data as Float32Array);
  });
  pending = task.then(() => {}, () => {});
  return task;
}
