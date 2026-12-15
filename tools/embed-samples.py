"""Встраивает samples/*.wav в index.html как base64 (между маркерами SAMPLES)."""
import base64, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
smp = {p.stem: base64.b64encode(p.read_bytes()).decode() for p in sorted((root / "samples").glob("*.wav"))}
body = "const SMP={" + ",".join(f'{k}:"{v}"' for k, v in smp.items()) + "};"
block = f"<!--SAMPLES--><script>{body}</script><!--/SAMPLES-->"
html = (root / "index.html").read_text(encoding="utf-8")
if "<!--SAMPLES-->" in html:
    html = re.sub(r"<!--SAMPLES-->.*?<!--/SAMPLES-->", lambda m: block, html, flags=re.S)
else:
    html = html.replace("<script>\n{", block + "\n<script>\n{", 1)
(root / "index.html").write_text(html, encoding="utf-8")
print("samples:", ", ".join(smp), "| index.html", len(html.encode()), "bytes")
