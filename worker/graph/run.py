"""Offline graph build. No writes to site or production data."""
import json, pathlib, runpy, subprocess, sys, tempfile
base = pathlib.Path(__file__).resolve().parent
out = pathlib.Path(sys.argv[1]).resolve()
corpus = runpy.run_path(str(base.parents[1]/'scripts'/'research-index.py'))['collect']()
with tempfile.TemporaryDirectory() as tmp:
    data = pathlib.Path(tmp)/'corpus.json'
    data.write_text(json.dumps(corpus,ensure_ascii=False), encoding='utf8')
    subprocess.run(['node',str(base/'build.cjs'),str(data),str(out)],check=True)
    subprocess.run(['node',str(base/'test.cjs'),str(out)],check=True)
