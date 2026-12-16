import base64
import os
import shutil
import sys


def extract_alias(data: bytes) -> str:
    """Attempt to read PKCS12 friendlyName alias from keystore bytes."""
    oid = bytes([0x06, 0x09, 0x2A, 0x86, 0x48, 0x86, 0xF7, 0x0D, 0x01, 0x09, 0x14])
    pos = data.find(oid)
    if pos != -1:
        bmp_pos = data.find(b"\x1e", pos + len(oid))
        if bmp_pos != -1 and bmp_pos + 2 < len(data):
            length = data[bmp_pos + 1]
            alias_bytes = data[bmp_pos + 2 : bmp_pos + 2 + length]
            extracted = alias_bytes.decode("utf-16-be", errors="ignore").strip("\x00")
            if extracted:
                return extracted
    return "key0"


def set_github_env(alias: str) -> None:
    github_env = os.environ.get("GITHUB_ENV")
    if github_env and os.path.exists(github_env):
        with open(github_env, "a", encoding="utf-8") as f:
            f.write(f"ACTUAL_KEY_ALIAS={alias}\n")
            f.write("HAS_KEYSTORE=true\n")


def main() -> None:
    target_path = os.path.join("android", "app", "release.jks")
    os.makedirs(os.path.dirname(target_path), exist_ok=True)

    # Strategy 1: Base64 keystore from CI secret (preferred for CI security)
    raw = os.environ.get("KEYSTORE_BASE64", "").strip()
    if raw:
        clean = "".join(raw.split()).replace('"', "").replace("'", "")
        missing = len(clean) % 4
        if missing:
            clean += "=" * (4 - missing)
        try:
            data = base64.b64decode(clean)
            with open(target_path, "wb") as f:
                f.write(data)
            alias = extract_alias(data)
            print(f"Decoded keystore from KEYSTORE_BASE64 ({len(data)} bytes). Alias: {alias}")
            set_github_env(alias)
            return
        except Exception as e:
            print(f"Error decoding KEYSTORE_BASE64: {e}", file=sys.stderr)
            sys.exit(1)

    # Strategy 2: Local/repo keystore fallback (arduinolab3d.jks)
    for candidate in (
        "arduinolab3d.jks",
        os.path.join("android", "app", "arduinolab3d.jks"),
    ):
        if os.path.exists(candidate) and os.path.getsize(candidate) > 0:
            shutil.copyfile(candidate, target_path)
            with open(target_path, "rb") as f:
                data = f.read()
            alias = extract_alias(data)
            print(f"Using keystore from {candidate} ({len(data)} bytes). Alias: {alias}")
            set_github_env(alias)
            return

    print("No keystore found (neither KEYSTORE_BASE64 nor arduinolab3d.jks). Proceeding unsigned.")


if __name__ == "__main__":
    main()
