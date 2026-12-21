"""Verschlüsselt _src/index.html nach assets/site.enc. Passwort aus der Umgebung: SITE_PW=... python3 scripts/lock.py"""
import base64, json, os, pathlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

root = pathlib.Path(__file__).resolve().parent.parent
pw = os.environ["SITE_PW"].encode()
salt, iv, it = os.urandom(16), os.urandom(12), 250_000
key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=it).derive(pw)
ct = AESGCM(key).encrypt(iv, (root / "_src/index.html").read_bytes(), None)
b = lambda x: base64.b64encode(x).decode()
(root / "assets/site.enc").write_text(json.dumps({"v": 1, "iter": it, "salt": b(salt), "iv": b(iv), "ct": b(ct)}))
print("assets/site.enc geschrieben")
