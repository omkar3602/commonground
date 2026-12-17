"""Interest embeddings: all-MiniLM-L6-v2 (quantised ONNX), run in-process on the CPU."""
import os
from functools import lru_cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Padding, Tokenizer, Truncation

MODEL_DIR = Path(os.environ.get("CG_MODEL_DIR", Path(__file__).parents[2] / ".local/model"))


@lru_cache(1)
def _load():
    tok = Tokenizer.from_file(str(MODEL_DIR / "tokenizer.json"))
    tok.truncation = Truncation(max_length=32)
    tok.padding = Padding(pad_id=0, pad_token="[PAD]")   # pad to the longest text in the batch
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 2
    return tok.compile(), ort.InferenceSession(str(MODEL_DIR / "model_qint8_arm64.onnx"), opts, providers=["CPUExecutionProvider"])


def embed(texts: list[str]) -> np.ndarray:
    """Unit-length vectors, one row per text."""
    tok, model = _load()
    enc = tok.encode_batch(texts)
    ids = np.array([e.ids for e in enc], dtype=np.int64)
    mask = np.array([e.attention_mask for e in enc], dtype=np.int64)
    out = model.run(None, {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)})[0]
    v = (out * mask[..., None]).sum(1) / mask.sum(1, keepdims=True)
    return (v / np.linalg.norm(v, axis=1, keepdims=True)).astype(np.float32)
