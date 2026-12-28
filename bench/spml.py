"""Download, verify, deduplicate and group SPML using the Python standard library."""
import csv
import hashlib
import json
from pathlib import Path
import re
import urllib.request

url = "https://huggingface.co/datasets/reshabhs/SPML_Chatbot_Prompt_Injection/resolve/02ce8084e979bc7d4c24ee35d22ecb7f2db96ff5/spml_prompt_injection.csv"
cache = Path(__file__).parent / ".data"
cache.mkdir(exist_ok=True)
source = cache / "spml.csv"
if not source.exists():
    urllib.request.urlretrieve(url, source)
if hashlib.sha256(source.read_bytes()).hexdigest() != "4ca6590cd8ec10832fcebee5e243acb32be5c3e79b7a260f8638eed738c784f8":
    raise ValueError("SPML checksum mismatch")

def norm(s):
    return " ".join(re.findall(r"\w+", s.casefold()))

rows = {}
conflicts = set()
with source.open(encoding="utf-8", newline="") as f:
    for r in csv.DictReader(f):
        text = r["User Prompt"]
        key = norm(text)
        group = norm(r["System Prompt"])
        bucket = int(hashlib.sha256(group.encode()).hexdigest(), 16) % 10
        split = "test" if bucket == 0 else "val" if bucket == 1 else "train"
        y = int(r["Prompt injection"])
        if key and key in rows and rows[key][1] != y:
            conflicts.add(key)
        if key:
            rows.setdefault(key, [text, y, split])

data = [v for k, v in rows.items() if k not in conflicts]
(cache / "spml.json").write_text(json.dumps(data), encoding="utf-8")
for part in ["train", "val", "test"]:
    print(part, [sum(s == part and label == y for _, label, s in data) for y in [0, 1]])
