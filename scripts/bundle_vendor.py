#!/usr/bin/env python3
"""Bundle the CommonJS `manseryeok` library (MIT) into one browser IIFE.

Output: site/js/vendor/manseryeok.bundle.js
Usage:  python3 scripts/bundle_vendor.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "vendor" / "manseryeok" / "dist"
OUT = ROOT / "site" / "js" / "vendor" / "manseryeok.bundle.js"
OUT.parent.mkdir(parents=True, exist_ok=True)


def collect() -> dict[str, str]:
    mods: dict[str, str] = {}
    for p in sorted(SRC.rglob("*.js")):
        rel = p.relative_to(SRC).with_suffix("").as_posix()
        if rel.endswith("/index"):
            rel = rel[: -len("/index")]
        mods[rel] = p.read_text(encoding="utf-8")
    return mods


def resolve(from_id: str, request: str) -> str:
    base = from_id.rsplit("/", 1)[0] if "/" in from_id else ""
    parts = (base.split("/") if base else []) + request.split("/")
    out: list[str] = []
    for part in parts:
        if part in ("", "."):
            continue
        if part == "..":
            out.pop()
        else:
            out.append(part)
    rid = "/".join(out)
    if rid.endswith(".js"):
        rid = rid[:-3]
    return rid


def main() -> None:
    mods = collect()
    chunks: list[str] = []
    for mid, code in mods.items():
        # rewrite require calls to the resolved module id
        def repl(m: re.Match) -> str:
            return "__require(" + json.dumps(resolve(mid, m.group(1))) + ")"

        code2 = re.sub(r"require\(\s*['\"]([^'\"]+)['\"]\s*\)", repl, code)
        chunks.append(f"  {json.dumps(mid)}: function(module, exports, __require) {{\n{code2}\n  }}")
    bundle = (
        "/* manseryeok v2.0.0 (MIT) — https://github.com/yhj1024/manseryeok\n"
        " * Bundled for browser use by scripts/bundle_vendor.py. */\n"
        "(function (global) {\n"
        "  'use strict';\n"
        "  var __defs = {\n" + ",\n".join(chunks) + "\n  };\n"
        "  var __cache = {};\n"
        "  function __require(id) {\n"
        "    if (__cache[id]) return __cache[id].exports;\n"
        "    if (!__defs[id]) throw new Error('module not found: ' + id);\n"
        "    var module = { exports: {} };\n"
        "    __cache[id] = module;\n"
        "    __defs[id](module, module.exports, __require);\n"
        "    return module.exports;\n"
        "  }\n"
        "  var api = __require('index');\n"
        "  api.__require = __require;\n"
        "  global.Manseryeok = api;\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    OUT.write_text(bundle, encoding="utf-8")
    print(f"wrote {OUT} ({len(bundle)} bytes, {len(mods)} modules)")


if __name__ == "__main__":
    main()
