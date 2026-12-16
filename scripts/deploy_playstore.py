#!/usr/bin/env python3
"""
Google Play Store Automation CLI for ArduinoLab 3D (com.royals.arduinolab3d)

Supports:
  - status        : Verify Play Console API access, tracks, bundles, and listings
  - build         : Build web app, sync Capacitor, build signed release AAB, verify signature
  - upload        : Upload signed release AAB to Play Console (internal/alpha/beta/production)
  - deploy        : End-to-end 1-click automation (auto-bump version -> build -> verify -> upload)
  - sync-listing  : Sync en-US store listing metadata from PLAY_STORE_LISTING.md
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Optional, Tuple

from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

PACKAGE_NAME = "com.royals.arduinolab3d"
APP_DISPLAY_NAME = "ArduinoLab 3D"
SCOPES = ["https://www.googleapis.com/auth/androidpublisher"]

ROOT_DIR = Path(__file__).resolve().parent.parent
ANDROID_DIR = ROOT_DIR / "android"
AAB_PATH = ANDROID_DIR / "app" / "build" / "outputs" / "bundle" / "release" / "app-release.aab"
GRADLE_FILE = ANDROID_DIR / "app" / "build.gradle"
WHATSNEW_FILE = ROOT_DIR / "distribution" / "whatsnew" / "whatsnew-en-US"
LISTING_MD = ROOT_DIR / "PLAY_STORE_LISTING.md"


def find_service_account_json(explicit_path: Optional[str] = None) -> Path:
    candidates = []
    if explicit_path:
        candidates.append(Path(explicit_path))
    env_path = os.environ.get("PLAY_STORE_JSON_PATH") or os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    if env_path:
        candidates.append(Path(env_path))
    candidates.extend([
        ROOT_DIR / "play-service-account.json",
        ROOT_DIR.parent / "Class11Physics" / "play-service-account.json",
    ])
    for path in candidates:
        if path.is_file():
            return path
    raise FileNotFoundError(
        "Service account JSON key not found. Place 'play-service-account.json' in the project root "
        "or pass --key / set PLAY_STORE_JSON_PATH."
    )


def detect_android_env() -> dict:
    env = os.environ.copy()

    # Auto-detect JAVA_HOME (Android Studio bundled JBR or standard JDKs)
    if not env.get("JAVA_HOME") or not Path(env["JAVA_HOME"]).exists():
        java_candidates = [
            Path(r"C:\Program Files\Android\Android Studio1\jbr"),
            Path(r"C:\Program Files\Android\Android Studio\jbr"),
            Path(r"C:\Program Files\Java\jdk-21"),
            Path(r"C:\Program Files\Eclipse Adoptium\jdk-21"),
        ]
        for candidate in java_candidates:
            if (candidate / "bin" / "java.exe").is_file() or (candidate / "bin" / "java").is_file():
                env["JAVA_HOME"] = str(candidate)
                env["PATH"] = f"{candidate / 'bin'}{os.pathsep}{env.get('PATH', '')}"
                break

    # Auto-detect ANDROID_HOME
    if not env.get("ANDROID_HOME") or not Path(env["ANDROID_HOME"]).exists():
        local_app_data = env.get("LOCALAPPDATA")
        if local_app_data:
            sdk_path = Path(local_app_data) / "Android" / "Sdk"
            if sdk_path.is_dir():
                env["ANDROID_HOME"] = str(sdk_path)
                env["ANDROID_SDK_ROOT"] = str(sdk_path)

    return env


def get_play_service(key_path: Path):
    creds = service_account.Credentials.from_service_account_file(str(key_path), scopes=SCOPES)
    return build("androidpublisher", "v3", credentials=creds, cache_discovery=False)


def get_highest_play_version_code(service) -> int:
    edit = service.edits().insert(body={}, packageName=PACKAGE_NAME).execute()
    edit_id = edit["id"]
    try:
        bundles_resp = service.edits().bundles().list(editId=edit_id, packageName=PACKAGE_NAME).execute()
        codes = [int(b["versionCode"]) for b in bundles_resp.get("bundles", [])]
        return max(codes) if codes else 0
    finally:
        service.edits().delete(editId=edit_id, packageName=PACKAGE_NAME).execute()


def read_local_gradle_version() -> Tuple[int, str]:
    text = GRADLE_FILE.read_text(encoding="utf-8")
    code_match = re.search(r"computedVersionCode.*?:\s*(\d+)\)", text)
    name_match = re.search(r'computedVersionName.*?:\s*"([^"]+)"\)', text)
    v_code = int(code_match.group(1)) if code_match else 3
    v_name = name_match.group(1) if name_match else "1.0.2"
    return v_code, v_name


def update_local_gradle_version(version_code: int, version_name: str) -> None:
    text = GRADLE_FILE.read_text(encoding="utf-8")
    text = re.sub(
        r"(computedVersionCode.*?:\s*)\d+(\))",
        rf"\g<1>{version_code}\g<2>",
        text,
        count=1,
    )
    text = re.sub(
        r'(computedVersionName.*?:\s*")[^"]+("\))',
        rf"\g<1>{version_name}\g<2>",
        text,
        count=1,
    )
    GRADLE_FILE.write_text(text, encoding="utf-8")


def run_step(cmd, cwd: Path, env: dict, label: str) -> None:
    print(f"\n==> {label}")
    print(f"    $ {' '.join(cmd) if isinstance(cmd, list) else cmd}")
    result = subprocess.run(cmd, cwd=str(cwd), env=env, shell=isinstance(cmd, str))
    if result.returncode != 0:
        raise RuntimeError(f"Step failed ({label}) with exit code {result.returncode}")


def verify_aab_signature(aab_path: Path, env: dict) -> None:
    if not aab_path.is_file():
        raise FileNotFoundError(f"Signed AAB not found at {aab_path}")
    java_home = env.get("JAVA_HOME", "")
    jarsigner = str(Path(java_home) / "bin" / ("jarsigner.exe" if os.name == "nt" else "jarsigner")) if java_home else "jarsigner"
    print(f"\n==> Verifying AAB signature ({aab_path.name})")
    proc = subprocess.run(
        [jarsigner, "-verify", str(aab_path)],
        capture_output=True,
        text=True,
        env=env,
    )
    output = (proc.stdout or "") + "\n" + (proc.stderr or "")
    if "jar verified" not in output.lower():
        raise RuntimeError(f"AAB signature verification failed:\n{output}")
    size_mb = aab_path.stat().st_size / (1024 * 1024)
    print(f"    OK: jar verified ({size_mb:.2f} MB)")


def cmd_status(args) -> None:
    key_path = find_service_account_json(args.key)
    print(f"Using service account: {key_path}")
    service = get_play_service(key_path)

    edit = service.edits().insert(body={}, packageName=PACKAGE_NAME).execute()
    edit_id = edit["id"]
    try:
        tracks = service.edits().tracks().list(editId=edit_id, packageName=PACKAGE_NAME).execute().get("tracks", [])
        bundles = service.edits().bundles().list(editId=edit_id, packageName=PACKAGE_NAME).execute().get("bundles", [])
        listings = service.edits().listings().list(editId=edit_id, packageName=PACKAGE_NAME).execute().get("listings", [])

        print(f"\n=== Google Play Console Status: {PACKAGE_NAME} ===")
        print("\nTracks:")
        for t in tracks:
            releases = t.get("releases", [])
            if not releases:
                print(f"  - {t['track']}: (empty)")
            for r in releases:
                codes = ", ".join(r.get("versionCodes", []))
                print(f"  - {t['track']}: name={r.get('name')} versionCodes=[{codes}] status={r.get('status')}")

        print("\nUploaded Bundles:")
        for b in bundles:
            print(f"  - versionCode={b.get('versionCode')} sha256={b.get('sha256', '')[:16]}...")

        print("\nStore Listings:")
        for l in listings:
            print(f"  - [{l.get('language')}] {l.get('title')} | {l.get('shortDescription')}")
    finally:
        service.edits().delete(editId=edit_id, packageName=PACKAGE_NAME).execute()
    print("\nAPI access verified cleanly.")


def cmd_build(args, resolved_version: Optional[Tuple[int, str]] = None) -> Tuple[int, str]:
    env = detect_android_env()
    if resolved_version:
        v_code, v_name = resolved_version
    else:
        cur_code, cur_name = read_local_gradle_version()
        v_code = args.version_code if args.version_code else cur_code
        v_name = args.version_name if args.version_name else (f"1.0.{v_code - 1}" if args.version_code else cur_name)

    if getattr(args, "persist_version", False):
        update_local_gradle_version(v_code, v_name)
        print(f"Updated android/app/build.gradle defaults -> versionCode={v_code}, versionName={v_name}")

    npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
    npx_cmd = "npx.cmd" if os.name == "nt" else "npx"
    gradle_cmd = "gradlew.bat" if os.name == "nt" else "./gradlew"

    if not getattr(args, "skip_web", False):
        run_step([npm_cmd, "run", "build"], ROOT_DIR, env, "Building web bundle (Vite + TypeScript)")
        run_step([npx_cmd, "cap", "sync", "android"], ROOT_DIR, env, "Syncing Capacitor Android assets")

    run_step(
        [
            str(ANDROID_DIR / gradle_cmd) if os.name == "nt" else gradle_cmd,
            "bundleRelease",
            f"-PversionCode={v_code}",
            f"-PversionName={v_name}",
            "--no-daemon",
        ],
        ANDROID_DIR,
        env,
        f"Building signed Android App Bundle (versionCode={v_code}, versionName={v_name})",
    )
    verify_aab_signature(AAB_PATH, env)
    return v_code, v_name


def read_release_notes(notes_override: Optional[str] = None) -> str:
    if notes_override:
        return notes_override.strip()[:500]
    if WHATSNEW_FILE.is_file():
        return WHATSNEW_FILE.read_text(encoding="utf-8").strip()[:500]
    return f"{APP_DISPLAY_NAME} update with stability and performance improvements."


def cmd_upload(args, version_info: Optional[Tuple[int, str]] = None) -> None:
    key_path = find_service_account_json(args.key)
    aab = Path(args.aab) if getattr(args, "aab", None) else AAB_PATH
    if not aab.is_file():
        raise FileNotFoundError(f"AAB file not found at {aab}. Run build first.")

    env = detect_android_env()
    verify_aab_signature(aab, env)

    service = get_play_service(key_path)
    edit = service.edits().insert(body={}, packageName=PACKAGE_NAME).execute()
    edit_id = edit["id"]
    print(f"\n==> Created Play Console edit: {edit_id}")

    try:
        print(f"==> Uploading {aab.name} to Google Play...")
        media = MediaFileUpload(str(aab), mimetype="application/octet-stream", resumable=True)
        bundle_resp = service.edits().bundles().upload(
            editId=edit_id,
            packageName=PACKAGE_NAME,
            media_body=media,
        ).execute()
        uploaded_code = int(bundle_resp["versionCode"])
        print(f"    Uploaded bundle versionCode={uploaded_code}")

        v_name = version_info[1] if version_info else (args.version_name or f"1.0.{max(uploaded_code - 1, 0)}")
        release_notes = read_release_notes(getattr(args, "notes", None))

        release_body = {
            "name": f"{uploaded_code} ({v_name})",
            "versionCodes": [str(uploaded_code)],
            "status": args.status,
            "releaseNotes": [{"language": "en-US", "text": release_notes}],
        }
        if args.status == "inProgress":
            release_body["userFraction"] = float(args.user_fraction)

        print(f"==> Assigning versionCode={uploaded_code} to track='{args.track}' (status='{args.status}')")
        service.edits().tracks().update(
            editId=edit_id,
            packageName=PACKAGE_NAME,
            track=args.track,
            body={"track": args.track, "releases": [release_body]},
        ).execute()

        if getattr(args, "dry_run", False):
            service.edits().validate(editId=edit_id, packageName=PACKAGE_NAME).execute()
            service.edits().delete(editId=edit_id, packageName=PACKAGE_NAME).execute()
            print("\n[DRY RUN] Edit validated successfully and discarded (not committed).")
        else:
            commit_resp = service.edits().commit(editId=edit_id, packageName=PACKAGE_NAME).execute()
            print(f"\nSUCCESS! Committed release to Play Store (edit={commit_resp['id']}, track={args.track}, versionCode={uploaded_code}).")
    except Exception:
        try:
            service.edits().delete(editId=edit_id, packageName=PACKAGE_NAME).execute()
        except Exception:
            pass
        raise


def cmd_deploy(args) -> None:
    key_path = find_service_account_json(args.key)
    service = get_play_service(key_path)

    if args.version_code:
        v_code = args.version_code
    else:
        highest_play = get_highest_play_version_code(service)
        local_code, _ = read_local_gradle_version()
        v_code = max(highest_play, local_code) + 1
        print(f"Auto-bumped versionCode: Play={highest_play}, Local={local_code} -> Next={v_code}")

    v_name = args.version_name if args.version_name else f"1.0.{max(v_code - 1, 0)}"
    built_version = cmd_build(args, resolved_version=(v_code, v_name))
    cmd_upload(args, version_info=built_version)


def parse_listing_markdown() -> Tuple[str, str, str]:
    text = LISTING_MD.read_text(encoding="utf-8")
    title_match = re.search(r"## App Name[^\n]*\n`([^`]+)`", text)
    short_match = re.search(r"## Short Description[^\n]*\n`([^`]+)`", text)
    full_match = re.search(r"## Full / Long Description[^\n]*\n+(.+)$", text, flags=re.DOTALL)

    if not (title_match and short_match and full_match):
        raise ValueError(f"Could not parse App Name / Short / Full Description from {LISTING_MD}")

    title = title_match.group(1).strip()
    short_desc = short_match.group(1).strip()
    full_desc = full_match.group(1).strip()
    # Strip markdown formatting for clean Play Store plain text
    full_desc = re.sub(r"^###\s+", "", full_desc, flags=re.MULTILINE)
    full_desc = full_desc.replace("**", "").replace("`", "")
    full_desc = re.sub(r"\*([^*]+)\*", r"\1", full_desc)
    return title, short_desc, full_desc


def cmd_sync_listing(args) -> None:
    key_path = find_service_account_json(args.key)
    title, short_desc, full_desc = parse_listing_markdown()
    print(f"Parsed listing from {LISTING_MD.name}:")
    print(f"  Title ({len(title)}/30): {title}")
    print(f"  Short ({len(short_desc)}/80): {short_desc}")
    print(f"  Full  ({len(full_desc)}/4000 chars)")

    service = get_play_service(key_path)
    edit = service.edits().insert(body={}, packageName=PACKAGE_NAME).execute()
    edit_id = edit["id"]
    try:
        service.edits().listings().update(
            editId=edit_id,
            packageName=PACKAGE_NAME,
            language="en-US",
            body={
                "language": "en-US",
                "title": title,
                "shortDescription": short_desc,
                "fullDescription": full_desc,
            },
        ).execute()
        if args.dry_run:
            service.edits().validate(editId=edit_id, packageName=PACKAGE_NAME).execute()
            service.edits().delete(editId=edit_id, packageName=PACKAGE_NAME).execute()
            print("[DRY RUN] Listing update validated and discarded.")
        else:
            service.edits().commit(editId=edit_id, packageName=PACKAGE_NAME).execute()
            print("SUCCESS! Updated en-US Play Store listing.")
    except Exception:
        try:
            service.edits().delete(editId=edit_id, packageName=PACKAGE_NAME).execute()
        except Exception:
            pass
        raise


def main() -> None:
    parser = argparse.ArgumentParser(description="Google Play Store Automation for ArduinoLab 3D")
    parser.add_argument("--key", help="Path to Google Play Service Account JSON key")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("status", help="Verify Play Console API connection & show current releases")

    p_build = sub.add_parser("build", help="Build web app, sync Capacitor & build signed AAB")
    p_build.add_argument("--version-code", type=int, help="Override Android versionCode")
    p_build.add_argument("--version-name", help="Override Android versionName")
    p_build.add_argument("--persist-version", action="store_true", help="Write version to android/app/build.gradle")
    p_build.add_argument("--skip-web", action="store_true", help="Skip npm build & cap sync")

    p_upload = sub.add_parser("upload", help="Upload built signed AAB to Google Play")
    p_upload.add_argument("--aab", help="Path to signed .aab file")
    p_upload.add_argument("--track", default="internal", choices=["internal", "alpha", "beta", "production"])
    p_upload.add_argument("--status", default="completed", choices=["completed", "draft", "inProgress", "halted"])
    p_upload.add_argument("--user-fraction", type=float, default=0.1, help="Rollout fraction if status=inProgress")
    p_upload.add_argument("--version-name", help="Release display version name")
    p_upload.add_argument("--notes", help="Release notes override (max 500 chars)")
    p_upload.add_argument("--dry-run", action="store_true", help="Validate edit without committing")

    p_deploy = sub.add_parser("deploy", help="1-click full release: auto-bump -> build -> verify -> upload")
    p_deploy.add_argument("--track", default="internal", choices=["internal", "alpha", "beta", "production"])
    p_deploy.add_argument("--status", default="completed", choices=["completed", "draft", "inProgress", "halted"])
    p_deploy.add_argument("--user-fraction", type=float, default=0.1, help="Rollout fraction if status=inProgress")
    p_deploy.add_argument("--version-code", type=int, help="Explicit versionCode (default: auto-bump above Play Console)")
    p_deploy.add_argument("--version-name", help="Explicit versionName (default: 1.0.<code-1>)")
    p_deploy.add_argument("--persist-version", action="store_true", default=True, help="Save bumped version to build.gradle")
    p_deploy.add_argument("--skip-web", action="store_true", help="Skip npm build & cap sync")
    p_deploy.add_argument("--notes", help="Release notes override (max 500 chars)")
    p_deploy.add_argument("--dry-run", action="store_true", help="Validate edit without committing")

    p_sync = sub.add_parser("sync-listing", help="Sync en-US store listing from PLAY_STORE_LISTING.md")
    p_sync.add_argument("--dry-run", action="store_true", help="Validate listing update without committing")

    args = parser.parse_args()
    handlers = {
        "status": cmd_status,
        "build": cmd_build,
        "upload": cmd_upload,
        "deploy": cmd_deploy,
        "sync-listing": cmd_sync_listing,
    }
    try:
        handlers[args.command](args)
    except Exception as exc:
        print(f"\nERROR: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
