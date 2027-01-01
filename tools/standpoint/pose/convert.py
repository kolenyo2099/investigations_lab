# Makes joints.onnx, the model that finds the joints of a person, and checks it against Google's own file.
#   convert.py blazepose_pose_estimator_full.onnx pose_landmarker_full.task joints.onnx
# The first file is BlazePose (full) as ONNX: huggingface.co/michele-xilo/blazepose-onnx at 6815f34b37c88b353f94384596d2545a4db2b4df.
# The second is the original: huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full. Both are under the Apache License 2.0, by Google.
# Google's weights are numbers of 16 bits. The ONNX file holds the same ones as 32 bits, which only makes it twice as large, so they are stored as 16 bits again. Two answers that nobody needs here are left out: the outline and the heat maps.
# Needs: pip install onnx onnxruntime ai-edge-litert numpy
import sys, io, zipfile, numpy as np, onnx, onnxruntime as ort
from onnx import helper as H, numpy_helper as N, TensorProto as T, utils
from ai_edge_litert.interpreter import Interpreter
src, task, out = sys.argv[1:4]; m = onnx.load(src); sizes = {o.name: [d.dim_value for d in o.type.tensor_type.shape.dim] for o in m.graph.output}; name = {195: 'joints', 1: 'person', 117: 'space'}; keep = [o for o, s in sizes.items() if len(s) == 2]
m = utils.Extractor(m).extract_model([m.graph.input[0].name], keep); g = m.graph; cast = []; changed = 0
for w in g.initializer:
    if w.data_type != T.FLOAT: continue
    a = N.to_array(w); b = a.astype(np.float16)
    if a.size < 16: continue
    changed = max(changed, float(np.abs(b.astype(np.float32) - a).max())); n = w.name; w.CopyFrom(N.from_array(b, n + '_16')); cast.append(H.make_node('Cast', [n + '_16'], [n], to=T.FLOAT))
for c in reversed(cast): g.node.insert(0, c)
for v in list(g.input) + list(g.output): # plain names
    new = 'picture' if v.name == g.input[0].name else name[sizes[v.name][1]]
    for n in g.node:
        for l in (n.input, n.output):
            for i, x in enumerate(l):
                if x == v.name: l[i] = new
    v.name = new
del g.value_info[:]; m.producer_name = ''; m.doc_string = 'BlazePose GHUM full, by Google, Apache License 2.0'; onnx.checker.check_model(m); onnx.save(m, out); print('weights moved by at most', changed)
t = Interpreter(model_content=zipfile.ZipFile(task).read('pose_landmarks_detector.tflite')); t.allocate_tensors(); s = ort.InferenceSession(out, providers=['CPUExecutionProvider']); r = np.random.default_rng(1)
for k in range(4):
    x = np.clip(np.kron(r.random((1, 2 ** k * 4, 2 ** k * 4, 3)), np.ones((1, 64 // 2 ** k, 64 // 2 ** k, 1))), 0, 1).astype(np.float32); t.set_tensor(t.get_input_details()[0]['index'], x); t.invoke(); a = {o['shape'][-1]: t.get_tensor(o['index']) for o in t.get_output_details() if len(o['shape']) == 2}
    print('largest difference to the original:', {n: f'{np.abs(a[v.shape[-1]] - v).max():.2g} of {np.abs(v).max():.3g}' for n, v in zip([o.name for o in s.get_outputs()], s.run(None, {'picture': x}))})
