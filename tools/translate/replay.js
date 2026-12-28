// Stands in for worker.js in the step-by-step example (?learn), so that nobody has to download 900 MB for it. It sends what
// worker.js sent for the texts of the example, unchanged (samples/recorded.json), only faster.
const recorded = fetch('samples/recorded.json').then(r => r.json()); let run = 0;
onmessage = async ({ data: m }) => {
  if (m.type === 'abort') run = 0;
  if (m.type === 'load') recorded.then(() => postMessage({ status: 'ready' }), () => postMessage({ status: 'error', data: 'the recorded translations did not load' }));
  if (m.type !== 'translate') return;
  const { text, src_lang, tgt_lang } = m.data, r = (await recorded).find(r => r.text === text && r.src_lang === src_lang && r.tgt_lang === tgt_lang); run = m.abortId;
  if (!r) return postMessage({ status: 'error', data: 'the example only brings along the translations of its own texts. Press “Use my own files” to translate others.' });
  for (const x of r.messages) { if (x.status === 'chunk_progress') await new Promise(ok => setTimeout(ok, 70)); if (run !== m.abortId) return postMessage({ status: 'aborted' }); postMessage(x); }
};
