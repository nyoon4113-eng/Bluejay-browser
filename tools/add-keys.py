#!/usr/bin/env python3
"""Adds Jay's keys to a copy of Blue Jay: add-keys.py <blue-jay.exe> <out.exe>, with the keys file's text in $KEYS.

Only the private build runs this. Whoever has the finished program can read the keys out of it, so it must never be
put anywhere public. Prints how many keys it found, never the keys.
"""
import json, os, pathlib, re, struct, sys

program = pathlib.Path(sys.argv[1]).read_bytes()
if program.endswith(b"BJKEYS01"):
    sys.exit("this copy already has keys")
keys = list(dict.fromkeys(re.findall(r"\bgsk_[A-Za-z0-9]{20,}\b", os.environ.get("KEYS", ""))))
if not keys:
    sys.exit("no Groq keys found")
data = json.dumps(keys).encode()
pathlib.Path(sys.argv[2]).write_bytes(program + data + struct.pack("<Q", len(data)) + b"BJKEYS01")
print(len(keys), "keys added")
