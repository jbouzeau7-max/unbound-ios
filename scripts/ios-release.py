#!/usr/bin/env python3
"""Package only locally built iOS assets; never download or publish artifacts."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import zipfile


TAG = re.compile(r"ios-v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\Z")
COMMIT = re.compile(r"[0-9a-f]{40}\Z")


def read_json(path):
    with path.open(encoding="utf-8") as source:
        return json.load(source)


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def validate_tag(root, tag):
    if not TAG.fullmatch(tag):
        raise ValueError("Expected a stable tag ios-vMAJOR.MINOR.PATCH")
    version = read_json(root / "packages/loader/version.json")["version"]
    if tag != "ios-v" + version:
        raise ValueError(f"Tag {tag} does not match checked-in loader version {version}")
    manifest = read_json(root / "release-please-loader-manifest.json")
    if manifest.get("packages/loader") != version:
        raise ValueError(f"Release Please manifest does not match loader version {version}")
    control = (root / "packages/loader/ios/control").read_text(encoding="utf-8")
    control_versions = re.findall(r"^Version:[ \t]*([^\r\n]*)$", control, re.MULTILINE)
    if len(control_versions) != 1 or control_versions[0].strip() != version:
        raise ValueError(f"Native iOS control does not match loader version {version}")


def regular_files(root):
    files = sorted(root.rglob("*"))
    if any(path.is_symlink() for path in files):
        raise ValueError(f"Symlinks are not allowed in release inputs: {root}")
    return [path for path in files if path.is_file()]


def archive(path, entries):
    if not entries:
        raise ValueError(f"Refusing empty archive {path}")
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as target:
        for source, name in sorted(entries, key=lambda entry: entry[1]):
            if source.is_symlink() or not source.is_file():
                raise ValueError(f"Not a regular release input: {source}")
            target.write(source, name)


def bundles(root, output, commit):
    if not COMMIT.fullmatch(commit):
        raise ValueError("A full source commit is required")
    if output.exists():
        raise ValueError(f"Output must not exist: {output}")
    client = root / "packages/client/dist"
    manifest = read_json(client / "manifest.json")
    revision = manifest.get("revision")
    if not isinstance(revision, str) or len(revision) < 7 or not commit.startswith(revision):
        raise ValueError("Client manifest was not built from this commit")
    versions = read_json(root / "packages/client/scripts/build/hermes.json")["bytecodeVersions"]
    required = ["manifest.json", "unbound.js", "unbound-dev.js"]
    for version in versions:
        required.extend([f"unbound.{version}.bundle", f"unbound-dev.{version}.bundle", f"devtools.{version}.bundle"])
    for name in required:
        if not (client / name).is_file() or not (client / name).stat().st_size:
            raise ValueError(f"Missing client build output: {name}")
    hashes = manifest.get("sha512", {})
    for name in required[1:]:
        actual = hashlib.sha512((client / name).read_bytes()).hexdigest()
        if hashes.get(name) != actual:
            raise ValueError(f"Client manifest checksum mismatch: {name}")
    plugins = []
    entries = []
    for source_manifest in sorted((root / "packages/plugins").glob("*/manifest.json")):
        source = read_json(source_manifest)
        dist = source_manifest.parent / "dist"
        built = read_json(dist / "manifest.json")
        if built.get("id") != source.get("id") or built.get("version") != source.get("version"):
            raise ValueError(f"Plugin build manifest mismatch: {source_manifest.parent.name}")
        platforms = built.get("platforms")
        if platforms is not None and "ios" not in platforms:
            continue
        if not (dist / "index.js").is_file() or not (dist / "index.js").stat().st_size:
            raise ValueError(f"Missing plugin bundle: {source_manifest.parent.name}")
        name = source_manifest.parent.name
        entries.extend((path, f"{name}/{path.relative_to(dist).as_posix()}") for path in regular_files(dist))
        plugins.append({"directory": name, "id": built["id"], "version": built["version"]})
    if not plugins:
        raise ValueError("No iOS-compatible plugins were built")
    output.mkdir(parents=True)
    archive(output / "unbound-ios-client.zip", [(path, path.relative_to(client).as_posix()) for path in regular_files(client)])
    archive(output / "unbound-ios-plugins.zip", entries)
    loader_version = read_json(root / "packages/loader/version.json")["version"]
    notes_path = root / "docs/releases" / f"ios-v{loader_version}.md"
    write_json(output / "ios-build.json", {
        "repository": "jbouzeau7-max/unbound-ios",
        "commit": commit,
        "loaderVersion": loader_version,
        "releaseNotes": notes_path.read_text(encoding="utf-8") if notes_path.is_file() else "",
        "bytecodeVersions": versions,
        "plugins": plugins,
        "bundleSigning": "not-configured",
        "ipa": "not-included",
    })


def checksums(output):
    files = sorted(path for path in output.iterdir() if path.is_file() and path.name not in {"SHA256SUMS.txt", "SHA512SUMS.txt"})
    if not files:
        raise ValueError("No release assets")
    for algorithm in ("sha256", "sha512"):
        lines = [f"{hashlib.new(algorithm, path.read_bytes()).hexdigest()}  {path.name}\n" for path in files]
        (output / f"{algorithm.upper()}SUMS.txt").write_text("".join(lines), encoding="utf-8")


def finalize(output, commit):
    metadata = read_json(output / "ios-build.json")
    native = output / "native"
    if metadata.get("commit") != commit or (native / "commit.txt").read_text().strip() != commit:
        raise ValueError("Release inputs do not match this source commit")
    if not list(native.glob("*.deb")):
        raise ValueError("Native iOS loader package is missing")
    for path in regular_files(native):
        if path.parent != native:
            raise ValueError("Unexpected nested native release input")
        destination = output / path.name
        if destination.exists():
            raise ValueError(f"Duplicate release asset: {path.name}")
        shutil.move(str(path), destination)
    native.rmdir()
    for name in ("unbound-ios-client.zip", "unbound-ios-plugins.zip"):
        with zipfile.ZipFile(output / name) as package:
            if package.testzip() is not None or not package.namelist():
                raise ValueError(f"Invalid release archive: {name}")
    notes = (
        f"# Unbound iOS — loader {metadata['loaderVersion']}\n\n"
        f"Built from commit `{commit}` in `jbouzeau7-max/unbound-ios`. "
        "Client, iOS-compatible plugins and native rootless loader are built from this run's checkout; upstream release assets are never republished.\n\n"
        "The ZIP files contain client and plugin bundles; the `.deb` is for a compatible jailbroken iOS device. "
        "No decrypted Discord source IPA, Apple signing identity or installable IPA is supplied. "
        "Bundle signing and a trusted update feed are not configured by this workflow. SHA-256/SHA-512 files check download integrity, not runtime trust or automatic updates. "
        "The native loader has no upstream attestation signature and may show a runtime warning. "
        "A successful build is not an on-device compatibility certification.\n"
    )
    if metadata.get("releaseNotes"):
        notes += "\n" + metadata["releaseNotes"]
    (output / "RELEASE-NOTES.md").write_text(notes, encoding="utf-8")
    checksums(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("validate-tag", "bundles", "finalize"))
    parser.add_argument("tag", nargs="?")
    parser.add_argument("--output", type=Path, default=Path("ios-bundles"))
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    if args.command == "validate-tag":
        validate_tag(root, args.tag or "")
        return
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    if os.environ.get("GITHUB_SHA", commit) != commit:
        raise ValueError("Checkout does not match GITHUB_SHA")
    if args.command == "bundles":
        bundles(root, args.output, commit)
    else:
        finalize(args.output, commit)


if __name__ == "__main__":
    main()
