#!/usr/bin/env python3
"""Regression tests for iOS-only release packaging; no network or dependencies."""

import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location("ios_release", Path(__file__).with_name("ios-release.py"))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)
COMMIT = "a" * 40


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.output = self.root / "output"
        self.write("packages/loader/version.json", {"version": "1.13.1"})
        self.write("release-please-loader-manifest.json", {"packages/loader": "1.13.1"})
        self.write("packages/loader/ios/control", "Name: Unbound\nVersion: 1.13.1\n")
        self.write("packages/client/scripts/build/hermes.json", {"bytecodeVersions": [98]})
        hashes = {}
        for name in ("unbound.js", "unbound-dev.js", "unbound.98.bundle", "unbound-dev.98.bundle", "devtools.98.bundle"):
            self.write("packages/client/dist/" + name, "built " + name)
            hashes[name] = hashlib.sha512(("built " + name).encode()).hexdigest()
        self.write("packages/client/dist/manifest.json", {"revision": COMMIT[:7], "sha512": hashes})
        for name, platforms in (("ios-plugin", {"ios": {}}), ("portable-plugin", None), ("excluded-plugin", {"android": {}})):
            manifest = {"id": "unbound." + name, "version": "1.0.0"}
            self.write(f"packages/plugins/{name}/manifest.json", manifest)
            built = dict(manifest)
            if platforms is not None:
                built["platforms"] = platforms
            self.write(f"packages/plugins/{name}/dist/manifest.json", built)
            self.write(f"packages/plugins/{name}/dist/index.js", "plugin code")

    def write(self, name, content):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(content) if isinstance(content, dict) else content)

    def build(self):
        release.bundles(self.root, self.output, COMMIT)

    def test_only_ios_compatible_plugins_ship(self):
        self.build()
        with zipfile.ZipFile(self.output / "unbound-ios-plugins.zip") as package:
            names = package.namelist()
        self.assertIn("ios-plugin/index.js", names)
        self.assertIn("portable-plugin/index.js", names)
        self.assertFalse(any(name.startswith("excluded-plugin/") for name in names))

    def test_source_identity_is_required(self):
        self.write("packages/client/dist/manifest.json", {"revision": "bbbbbbb"})
        with self.assertRaisesRegex(ValueError, "commit"):
            self.build()

    def test_missing_bytecode_fails_closed(self):
        (self.root / "packages/client/dist/unbound.98.bundle").unlink()
        with self.assertRaisesRegex(ValueError, "Missing client"):
            self.build()

    def test_changed_bundle_fails_closed(self):
        self.write("packages/client/dist/unbound.js", "tampered")
        with self.assertRaisesRegex(ValueError, "checksum mismatch"):
            self.build()

    def test_missing_plugin_is_not_silently_skipped(self):
        (self.root / "packages/plugins/ios-plugin/dist/index.js").unlink()
        with self.assertRaisesRegex(ValueError, "Missing plugin"):
            self.build()

    def test_stale_output_is_rejected(self):
        self.output.mkdir()
        with self.assertRaisesRegex(ValueError, "must not exist"):
            self.build()

    def test_symlink_input_is_rejected(self):
        (self.root / "packages/client/dist/link.js").symlink_to("unbound.js")
        with self.assertRaisesRegex(ValueError, "Symlinks"):
            self.build()

    def test_only_exact_ios_version_tag_is_valid(self):
        release.validate_tag(self.root, "ios-v1.13.1")
        for tag in ("v1.13.1", "ios-v1.13.2", "ios-v1.13.1\n", "ios-v1.13.1-rc.1", "ios-v01.13.1"):
            with self.subTest(tag=tag), self.assertRaises(ValueError):
                release.validate_tag(self.root, tag)

    def test_stale_release_manifest_fails_before_building(self):
        for manifest in ({"packages/loader": "1.13.0"}, {}):
            self.write("release-please-loader-manifest.json", manifest)
            with self.subTest(manifest=manifest), self.assertRaisesRegex(ValueError, "Release Please"):
                release.validate_tag(self.root, "ios-v1.13.1")

    def test_stale_missing_or_duplicate_native_version_is_rejected(self):
        for control in ("Version: 1.13.0\n", "Name: Unbound\n", "Version: 1.13.1\nVersion: 1.13.1\n"):
            self.write("packages/loader/ios/control", control)
            with self.subTest(control=control), self.assertRaisesRegex(ValueError, "Native iOS control"):
                release.validate_tag(self.root, "ios-v1.13.1")

    def test_finalize_checks_source_and_writes_verifiable_checksums(self):
        self.build()
        self.write("output/native/commit.txt", COMMIT + "\n")
        self.write("output/native/loader.deb", "current native package")
        release.finalize(self.output, COMMIT)
        self.assertFalse((self.output / "native").exists())
        for algorithm in ("sha256", "sha512"):
            for line in (self.output / f"{algorithm.upper()}SUMS.txt").read_text().splitlines():
                digest, name = line.split("  ")
                self.assertEqual(digest, hashlib.new(algorithm, (self.output / name).read_bytes()).hexdigest())
        self.assertIn("No decrypted Discord", (self.output / "RELEASE-NOTES.md").read_text())

    def test_release_notes_come_from_the_versioned_sources(self):
        self.write("docs/releases/ios-v1.13.1.md", "## Correctifs\n\nNettoyage des plugins.\n")
        self.build()
        self.write("output/native/commit.txt", COMMIT)
        self.write("output/native/loader.deb", "current native package")
        release.finalize(self.output, COMMIT)
        self.assertIn("Nettoyage des plugins.", (self.output / "RELEASE-NOTES.md").read_text())

    def test_finalize_rejects_another_native_commit(self):
        self.build()
        self.write("output/native/commit.txt", "b" * 40)
        self.write("output/native/loader.deb", "old native package")
        with self.assertRaisesRegex(ValueError, "source commit"):
            release.finalize(self.output, COMMIT)

    def test_finalize_requires_native_loader(self):
        self.build()
        self.write("output/native/commit.txt", COMMIT)
        with self.assertRaisesRegex(ValueError, "missing"):
            release.finalize(self.output, COMMIT)


if __name__ == "__main__":
    unittest.main()
