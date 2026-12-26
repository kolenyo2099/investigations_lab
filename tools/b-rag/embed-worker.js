// Turns passages into vectors away from the page, so that the page stays usable while a large file is read.
let pipe = null;
onmessage = async ({ data: { n, url, model, rev, dtype, texts } }) => {
  try {
    pipe ||= import(url).then(({ pipeline }) => pipeline('feature-extraction', model, { revision: rev, device: 'wasm', dtype,
      progress_callback: (e) => { if (e.status === 'progress' && e.total > 1e7) postMessage({ load: e.loaded / e.total }); } }));
    const out = await (await pipe)(texts, { pooling: 'mean', normalize: true });
    postMessage({ n, dim: out.dims[1], data: out.data }, [out.data.buffer]);
  } catch (e) { pipe = null; postMessage({ n, error: e?.message || String(e) }); }
};
