/* Which model, pinned, and how it is fed. Shared by the page and the worker. */
export const MODEL = 'onnx-community/embeddinggemma-2-ONNX';
export const REVISION = 'daa72c51243991dfcaf9f9137d2c573d8f7790c0';
export const MODEL_NAME = 'EmbeddingGemma 2';
// Same weights (the files are identical), with two operations rewritten that browsers cannot run on the processor.
export const CPU_GRAPH = { id: 'sjenit/embeddinggemma-2-ONNX-wasm', revision: 'ab555affbccc7008117901588dbdc6baf19a7fa1' };
export const DIM = 256;
export const PREFIX = { item: 'task: clustering | query: ', search: 'task: search result | query: ' };
export const BUDGET = { gpu: 280, gpuFrame: 140, cpu: 70 }; // how finely a picture or video frame is read, in the model's units
export const SIZE = { text: 207, photo: 109, sound: 189 }; // MB to download
