# Unbound Loader

[![Build](https://github.com/marioparaschiv/unbound/actions/workflows/loader-build.yml/badge.svg)](https://github.com/marioparaschiv/unbound/actions/workflows/loader-build.yml)
[![iOS](https://github.com/marioparaschiv/unbound/actions/workflows/loader-ios.yml/badge.svg)](https://github.com/marioparaschiv/unbound/actions/workflows/loader-ios.yml)

Unbound Loader injects [Unbound](https://github.com/marioparaschiv/unbound) into Discord on iOS only. A shared C++ core handles bundle loading, settings, addon lifecycle and runtime scheduling; the iOS adapter connects those services to Theos/ElleKit. Android runtime and Obtainium distributions are not supported by this fork. Historical Go parsers and shared ABI enums remain for fixture coverage and compatibility; Android commands reject requests explicitly.

## Layout

| Path         | What it is                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/`      | Shared C++20 core: settings store, addon scanning, bundle updater, load pipeline, `NativePlatform` and `UnboundNative` JSI bridges, native plugin async runtime |
| `ios/`       | The Theos tweak (ElleKit, rootless) and its iOS app-extension submodules                                                                                        |
| `bootstrap/` | Small JavaScript helpers the loader evaluates on iOS                                                                                                            |
| `vendor/`    | Third-party code: the pinned libffi submodule, nlohmann/json, the React Native JSI headers, Monocypher and a BearSSL subset                                     |
| `apt-repo/`  | Debian package and SideStore-compatible iOS distribution feeds                                                                                                  |
| `tools/`     | Go build, test, validation and packaging commands for the monorepo                                                                                              |

`manifest.json` is the workspace catalog for the package roots and their dependencies. The Go manager validates the catalog against the checkout and lists packages without requiring a second runtime or package manager.

## Installation

### iOS

Builds are in the [Releases](https://github.com/marioparaschiv/unbound/releases/tag/loader-latest) tab.

**Jailbroken:** add the apt repo <https://builds.unbound.rip/repo> to your package manager, or install the `.deb` directly.

**Jailed:** add <https://builds.unbound.rip/repo/app-repo.json> to your sideloading tool, or install [Unbound.ipa](https://github.com/marioparaschiv/unbound/releases/download/loader-latest/Unbound.ipa).

<div>
    <a href="https://intradeus.github.io/http-protocol-redirector?r=sidestore://source?url=https://builds.unbound.rip/repo/app-repo.json"><img src="../../.github/resources/sidestore-badge.png" alt="Add to SideStore" height="60"></a>
    &nbsp;
    <a href="https://intradeus.github.io/http-protocol-redirector?r=feather://source/https://builds.unbound.rip/repo/app-repo.json"><img src="../../.github/resources/feather-badge.png" alt="Add to Feather" height="60"></a>
    &nbsp;
    <a href="https://intradeus.github.io/http-protocol-redirector?r=altstore://source?url=https://builds.unbound.rip/repo/app-repo.json"><img src="../../.github/resources/altstore-badge.png" alt="Add to AltStore" height="60"></a>
    &nbsp;
    <a href="https://github.com/marioparaschiv/unbound/releases/download/loader-latest/Unbound.ipa"><img src="../../.github/resources/github-badge.png" alt="Download from GitHub" height="60"></a>
</div>

> [!WARNING]
> Non-ElleKit tweak runtimes will likely break functionality. When sideloading, use the pre-patched IPA.

## Release pipeline

This fork targets iOS assets in GitHub Releases. Native builds require a macOS runner with Xcode and Theos. Decrypted Discord IPAs must be supplied by the user or fetched with an authorized dkrypt API key; no IPA or successful device validation is implied by a source-only release. The stable and TestFlight release candidates are independent of Android trackers.

Publishing a fork release does not change the client bundle service or signing trust automatically. Configure and test fork-owned endpoints and signing keys before distributing updates. Do not publish to the upstream website API with the legacy dual-platform tooling.

<details>
<summary>Building and validation</summary>

The root Go tool coordinates common validation and platform-specific builds:

```bash
go run ./tools deps
go run ./tools packages list
go run ./tools packages validate
go run ./tools validate
go run ./tools platform test ios
go run ./tools platform build ios --configuration debug
```

`validate` runs Go and shared-core tests and, on macOS, the iOS tweak build. On other hosts it explicitly skips the native iOS build. No JDK, Gradle, Android SDK or NDK is required.

### Formatting and linting

Every part of the loader is formatted and linted by one command each:

```bash
go run ./tools format
go run ./tools format --check
go run ./tools lint
```

`format` runs clang-format 23.1 over the shared core and the iOS tweak, including Logos files, whose `%hook`/`%orig` syntax is protected before formatting and checked afterwards so only whitespace changes; a final pass puts a blank line after each closing brace that a statement follows. It also runs [wsl](https://github.com/bombsimon/wsl), which spaces statements into readable groups, and gofumpt over the tools. `lint` adds `go vet`, [anti-slop-go](https://github.com/JacobJNilsson/anti-slop-go) (every rule but `errsemantics` and `fullstructcomp`), [aislop](https://github.com/scanaislop/aislop)'s AI-slop rules over the native sources (configured in `.aislop/`), actionlint, then checks formatting. From the repository root, `bun run fmt` and `bun run lint` cover the loader together with the TypeScript packages, and the pre-commit hook formats staged files automatically. Install clang-format with `pipx install clang-format==23.1.3` or Homebrew, actionlint with `brew install actionlint`, antislop with `go install github.com/JacobJNilsson/anti-slop-go/cmd/antislop@v1.4.1`, and aislop with `bun install` from the repository root.

JavaScript the loader runs inside Discord lives in `bootstrap/` and is formatted and linted with the rest of the TypeScript packages; native code never embeds JavaScript.

<details>
<summary>Shared core</summary>

```bash
cmake -S core -B build/shared-core -DUNBOUND_CORE_TESTS=ON
cmake --build build/shared-core
ctest --test-dir build/shared-core --output-on-failure
```

</details>

<details>
<summary>iOS</summary>

> These steps assume macOS.

1. Install Xcode, then `brew install make ldid`, and put GNU make first on your path:

```bash
export PATH="$(brew --prefix make)/libexec/gnubin:$PATH"
```

2. Install [Theos](https://theos.dev/docs/installation-macos):

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/theos/theos/master/bin/install-theos)"
```

3. Clone the repository with its submodules, then build from the repository root:

```bash
go run ./tools build tweak --configuration debug
go run ./tools build all
```

`go run ./tools doctor` checks host dependencies. Pass `--ipa /path/to/Discord.ipa` when building IPAs, and `--simulator` for the simulator archive. The tweak can also be built with `make package` inside `ios/`. Packages are written to `ios/packages/`.

Scheduled and manual builds use the `DKRYPT_API_KEY` Actions secret to fetch decrypted IPAs. The build workflow defaults to `https://ipa.dylib.dev`; set `DKRYPT_BASE_URL` to use another dkrypt deployment.

</details>

</details>

<details>
<summary>Development</summary>

### Development targets

`go run ./tools dev status` checks the iOS-only workspace. `go run ./tools doctor` checks host dependencies without probing or configuring Android devices.

For iOS, `xcrun simctl list devices available` shows installable runtimes and devices; boot one with `xcrun simctl boot <UDID>`. `go run ./tools build all --simulator --ipa <Discord.ipa>` produces the Simulator app archive. Install the extracted `Payload/Discord.app` with `xcrun simctl install booted <path>`, and launch it with `xcrun simctl launch booted com.hammerandchisel.discord`. The simulator target is useful for packaging and UI smoke tests; private Discord runtime behavior still requires an actual device.

For physical jailbroken-device testing, install jb-p1lot and check pairing and bridge status with `jb-p1lot device_list` and `jb-p1lot device_status --device <UDID>`. The vphone path remains available through `vphone-cli vm list`, `vphone-cli vm launch`, and `vphone-cli vm stop`; its VM bundles and firmware are kept outside this repository.

### Live reload (HMR)

1. Run the client's dev server (`bun run serve` in `packages/client`). It serves the bundle and a Server-Sent Events stream at `/__hot`.
2. Set `loader.update.url` to the dev server, e.g. `http://<your-LAN-ip>:3000/`, and `loader.update.hmr` to `true`.
3. Launch Discord. Every rebuild re-fetches the bundle and reloads the app.

On the iOS vphone, the loader can find a dev server on the host when `loader.update.url` is unset. For a physical iPhone, configure the reachable LAN address explicitly.

### Debugger

Point `debugger.address` at a running `ub-debugger` bridge to evaluate JavaScript on a device. Configure the host address reachable from the iPhone or iOS simulator.

`ubd device logs --ios` tails the loader's and client's output from a jailbroken iPhone over USB through `idevicesyslog`. The SE has neither `log` nor a working `oslog`, so jb-p1lot only picks the device. The loader also writes its own log, the JavaScript console included, to `Unbound/Logs/unbound.log` in Discord's data, and React Native's and the native runtime's output to `native.log` beside it, as JSON lines (`{"t","src","lvl","scope","msg"}`; older loaders wrote plain `<ISO> <L> [category] message` lines), keeping three files of up to 1 MiB each per log; `ubd device logs --native` also reads `native.log` on an iPhone, and `ubd device logs --pull [--out <folder>]` copies them all off the device as root, so history from before a crash or a restart survives without a tail running. Native view inspection is available through the debugger bridge.

</details>

## Addon crash protection

The client asks the loader to write `addon-starting.json` in the Unbound data directory before it starts each plugin or theme, and the loader removes the file once that start returns. The file is replaced atomically, so it survives a native crash.

At the next launch, the shared core reads any marker that was left behind before the client runs. It records the addon in `addon-crashes.json`, and a clean launch clears that count. If Discord dies while starting the same addon on two consecutive launches, the core logs it, shows the native notice "Disabled <name> because Discord crashed while starting it." (an alert on iOS), and reports the addon through `NativePlatform.crashGuard.disabled()`. The client then saves the addon as disabled and skips its start. To try the addon again, enable it in settings. Recovery mode skips the markers because it starts no addon code.

## Crypto

`core/include/LoaderCrypto.h` is the one crypto interface for both platforms. It provides SHA-256, HMAC-SHA256, AES-256-CBC with PKCS#7 padding, a constant-time compare, random bytes and Ed25519 verification:

- SHA-256, HMAC and AES come from `vendor/bearssl`, the hash, HMAC and constant-time `aes_ct64` CBC modules of [BearSSL](https://bearssl.org) 0.6 (MIT, `bearssl-0.6.tar.gz` SHA-256 `6705bba1714961b41a728dfc5debbe348d2966c117649392f8c8139efc83ff14`). To update it, copy the same files from a newer release.
- Ed25519 comes from `vendor/monocypher`.
- Random bytes come from `arc4random_buf` on iOS, and from `getrandom` on Linux hosts.

Browser login (`LoaderBrowserLogin`) and the loader's attestation digest (`LoaderAttestation`, for the iOS Mach-O and the Android ELF library) use this interface. Only the P-256 check of the attestation signature stays on the platform: the Security framework on iOS and `java.security` on Android. `core/tests/vectors/crypto-cross-check.txt` holds vectors made with OpenSSL and with WebCrypto, the way the Safari extension seals a login. The core tests, a CommonCrypto test on macOS and the module's `javax.crypto` unit test all check them.

## Signed client bundles

### What the build signs

`bun run --cwd packages/client build` writes `manifest.json` next to the bundles:

```json
{
	"revision": "b53f3860",
	"channel": "beta",
	"buildTime": "2026-10-27T12:06:15.507Z",
	"bytecodeVersions": [98],
	"nativeBridge": { "api": "1.0.0", "abi": "1.0.0" },
	"sha512": {
		"unbound.98.bundle": "<128 hex digits>",
		"unbound.js": "<128 hex digits>"
	}
}
```

`channel` comes from `UNBOUND_CHANNEL` (`build-bundle.yml` sets `beta` for pushes to main and `stable` for releases; local builds write `local`, dev builds `dev`). `buildTime` is ISO 8601 in UTC. `sha512` holds the lowercase hex SHA-512 of every bundle in the build. `nativeBridge` holds the native bridge `api` and `abi` versions from `core/include/NativePluginVersion.h` that the bundle was built against. `minLoaderVersion` is the oldest loader that runs the bundle, from `unbound.minLoaderVersion` in `packages/client/package.json`.

When `UNBOUND_BUNDLE_SIGNING_KEY` holds a PEM PKCS#8 Ed25519 key, the build refreshes `sha512` and writes a base64 Ed25519 signature of the manifest's exact bytes to `manifest.json.sig`. The bundles are covered by their SHA-512 in the signed manifest. Without the key, the build writes no signatures and still succeeds, so local and fork builds keep working.

To sign a build that already exists, run `bun run --cwd packages/client sign [--dir <dist>] [--pr <n>] [--key-env <VAR>]`. It reads the key from `UNBOUND_BUNDLE_SIGNING_KEY`, or from `UNBOUND_PR_BUNDLE_SIGNING_KEY` with `--pr`; `--key-env` names another variable. `bun run --cwd packages/client verify-signatures [--dir <dist>] [--pr <n>]` and `go run ./tools bundle-key verify --dir <dist> [--pr <n>]` check a build against the committed public key: every signature, the manifest's fields, and that the manifest hashes exactly the bundles in the build.

### Trust model

The loader compiles in `core/keys/bundle-signing.pub`, the production public keys (raw 32 bytes as base64, one per line), and accepts a bundle signed by any of them. To rotate the key, add the new public key on its own line, release a loader, wait until most installs run it, switch `UNBOUND_BUNDLE_SIGNING_KEY` to the new private key, and later drop the old line. CMake and the iOS Makefile log at configure time whether verification is on. Every update check then works like this:

1. Fetch `manifest.json` and `manifest.json.sig` from the update URL and verify the signature with the vendored Monocypher Ed25519 implementation (`vendor/monocypher`).
2. Refuse the manifest if it lacks `buildTime`, `revision`, `channel` or a hash for the bundle the loader picked, if anti-rollback (below) rejects it, if its `minLoaderVersion` is newer than the loader, or if its `nativeBridge` needs a different ABI major version or a newer API than the loader provides. A refused update keeps the current bundle running; the log names the version to update the loader to. A manifest without `nativeBridge` is accepted. A `minLoaderVersion` refusal also writes that version to `unbound.required-loader` in the documents folder, which `UnboundNative.getLoader().requiredVersion` reports to the client until a bundle fits again. A `nativeBridge` refusal is only logged, so a bundle built against a newer API must name the loader that provides it in `minLoaderVersion`: raising the native bridge API needs a loader release that ships it and a client `minLoaderVersion` naming that release; `tools/native_bridge_version_test.go` fails until both follow. The first launch after the loader version changes waits for the update check, so a bundle the new loader unlocks runs without a second restart.
3. Download the bundle and compare its SHA-512 with the manifest. A mismatch rejects the candidate, and the current bundle keeps running. When the manifest's `patches` lists the active bundle's SHA-512 for the same file, the loader first downloads `patches/<file>/<first 32 hex of that SHA-512>.br`, decodes it with brotli using the active bundle as a raw dictionary, and checks the result against the same signed SHA-512. If the patch is missing, fails to decode or does not match, the loader downloads the full bundle instead. CI writes patches from the last eight published builds (`packages/client/scripts/build/patches.ts`), leaving out any patch over half the bundle's size.
4. Store the signed manifest and its signature beside the candidate as `<candidate>.trust`.

The candidate is verified again from `<candidate>.trust` before it runs (every `resolveBundlePath`) and before it is promoted. A candidate that fails, or has no `.trust` file, is discarded and downloaded again at the same update check. On promotion, the record moves to `unbound.<ext>.trust`, and the manifest becomes the anti-rollback baseline.

The active bundle is not re-verified at launch, so a bundle verified at install keeps running offline. An active bundle without a `.trust` file keeps running, but the next update check skips `If-None-Match` and downloads a verified copy, which replaces it on the next launch.

### Anti-rollback

A signature alone would let a server replay an older, legitimately signed build. The loader therefore keeps a baseline in its settings, `loader.update.baseline`: the update URL, `channel`, `buildTime` and `revision` of the manifest the active bundle was installed from. For the same update URL, a manifest is refused when its `buildTime` is older than the baseline or its `channel` differs from it. An equal `buildTime` is accepted.

The baseline resets when:

- the update URL changes (`loader.update.url`, a custom bundle from the toolbox, or the default URL again). A channel is served from its own URL, so switching channels switches URLs.
- a bundle is promoted without a signed manifest: from a dev server, with `loader.update.unsigned`, or from a loader built without a key.

### Exempt from the checks

Signature, hash and anti-rollback checks are all skipped when:

- no key file existed at build time, as in forks without a key,
- the bundle comes from a dev server over plain `http://` on localhost, a `.local` name or a private address (this covers the dev-server auto-discovery on `10.0.2.2` and live reload), or
- `loader.update.unsigned` is set to `true`.

The `.trust` record of such a candidate names the exemption, and the candidate is discarded if the exemption no longer applies when it is about to run.

### Signed manifests only

A bundle is only accepted through a signed manifest that lists its SHA-512. A bundle with only its own signature is refused, and a stored `.trust` record of the old `bundle` kind counts as unverified, so that bundle is downloaded again through a signed manifest.

### Signed plugins

`plugins-publish.yml` signs every first-party plugin it publishes with the same production key. The signature covers `unbound-addon/v1`, the manifest `id`, the `version` and the lowercase hex SHA-512 of the built bundle, one per line, and is stored in the published `manifest.json`:

```json
{ "signature": { "version": 1, "ed25519": "<base64>" } }
```

At startup the loader checks every plugin under `Unbound/Plugins` that has a `signature`. A plugin whose signature does not match its bundle is skipped and logged; every other plugin reaches the client with `trust` set to `signed` or `unsigned`. Third-party plugins have no signature and load as `unsigned`.

`NativePlatform.addons.verify(manifest, bundle)` runs the same check for the client. Installs and updates refuse a bundle whose signature does not match, and refuse an unsigned update for an installed plugin that was signed. A loader built without a key reports every plugin as `unsigned`.

### Pull request builds

Every pull request that runs the loader build (`loader-ci.yml`), forks included, also gets its latest build in the public bucket, so it can be tested with no settings changes:

| Prefix                 | Contents                                                                                                                                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unbound/pr/<number>/` | the pull request's client build: the signed `manifest.json` with `bytecodeVersions`, `channel` `pr-<number>` and each bundle's SHA-512, every `unbound.<bytecode>.bundle` and `unbound.js` it emits, and `manifest.json.sig` |
| `loader/pr/<number>/`  | the rootless `.deb`, `Unbound.ipa`, the iOS simulator archive                                                                                                                                                                |

Each push overwrites both prefixes and deletes files the new build no longer has, so the links stay the same for the life of the pull request. The client is built with `TMPDIR` on the runner disk so hermesc emits every bytecode version and with `UNBOUND_CHANNEL=pr-<number>`, so a pull request loader never takes another channel's manifest at that URL. It is then signed with the pull request key through `bun run --cwd packages/client sign --dir dist --pr <number>` and checked with `verify-signatures --dir dist --pr <number>` before anything is uploaded. Pull request bundles are never signed with the production key, so only that pull request's loader accepts them. The pull request comment lists the bundle base URL and each loader build under **S3**, next to the artifact links.

Pull request loader builds already get `UNBOUND_PR_NUMBER` through `loader-build.yml`, which makes them trust `core/keys/pr-bundle-signing.pub` for that number. When the `CDN_URL` variable is set, the build jobs also export `UNBOUND_BUNDLE_URL=<CDN_URL>/unbound/pr/<number>/`, and the loader compiles it in as its default update URL, so installing it loads the pull request's client. A `loader.update.url` in settings still wins. `core/include/LoaderUpdater.h` falls back to `https://builds.unbound.rip/` unless `UNBOUND_DEFAULT_BUNDLE_URL` is defined. The iOS Makefile defines it from `UNBOUND_BUNDLE_URL`; use a trusted endpoint ending in `/`:

```bash
UNBOUND_PR_NUMBER=42 UNBOUND_BUNDLE_URL=https://cdn.example.com/unbound/pr/42/ go run ./tools build tweak --configuration release --non-interactive
```

Release, scheduled and `main` builds have no pull request number and keep the default. Pull request loaders never point at the stable or beta bucket paths. Set `CDN_URL` together with the bucket variables and secrets, since a pull request loader built against it expects its bundle there.

The `pr-builds` job decides with `bun scripts/pr-builds-plan.ts plan`, and the uploads stay inert, with the reason in the job summary and the comment, until all of these exist:

- variables `S3_ENDPOINT`, `S3_REGION`, `S3_PUBLIC_BUCKET` and `CDN_URL` (the public `https` base URL the bucket is served from)
- secrets `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` and `UNBOUND_PR_BUNDLE_SIGNING_KEY`

Pull requests from forks are published without ever giving the fork's code a secret:

1. The fork's `pull_request` run builds everything secret-free. Its `stage-fork-pr-builds` job builds the client unsigned and uploads it as the `pr client bundle` artifact, with the pull request number in the `pr number` artifact.
2. When that run succeeds, `pr-builds-publish.yml` starts on `workflow_run` in the base repository. It checks out the default branch and only reads the fork's artifacts as data. `bun scripts/pr-builds-fork.ts` takes the claimed number, or the one GitHub linked to the run, and accepts it only if the API shows an open pull request into this repository whose head is exactly the run's commit and fork. `bun scripts/pr-builds-fork.ts check-manifest` refuses a manifest whose channel is not `pr-<number>`.
3. It signs the manifest with the pull request key, which replaces any `.sig` the fork supplied, verifies them, uploads the client and loader builds to the same prefixes, and posts the S3 links on the pull request.

The publisher needs the same variables and secrets, and writes why it did nothing to its job summary otherwise.

When any pull request closes, forks included, `pr-builds-cleanup.yml` runs on `pull_request_target` from the default branch and deletes both prefixes with `bun scripts/pr-builds.ts delete <number>`. It needs the bucket variables and the two S3 secrets, and does nothing without them.

`bun run test:s3` runs the pull request upload against a throwaway MinIO in podman. The `s3` job in `ci.yml` does the same on every push.

## Discord compatibility scan

Scan a decrypted IPA on macOS with an iOS SDK and, when available, an iOS simulator runtime:

```bash
go run ./tools compat-scan --ipa Discord.ipa --results compat.json --report compat.md --fail-on-breakage
```

`--channel stable` and `--channel testflight` download only an IPA and require `DKRYPT_API_KEY`. Without credentials or a usable IPA, the scan fails rather than reporting success with no target. Android input flags are rejected. The scanner checks the shared client and iOS-native references; SDK-dependent references may stay unverified without the matching SDK/runtime.

### Hermes bytecode

The client ships one bundle per Hermes bytecode version. The loader loads the one that matches the bytecode Discord runs, and falls back to the uncompiled `unbound.js` when none does. The versions it builds are listed in [`hermes.json`](../client/scripts/build/hermes.json). A release build fails when the bundles it compiled differ from that list, so the list always matches what ships.

The scan reads the bytecode version from the header of Discord's `main.jsbundle` and compares it with that list. A version the client does not build is a warning, listed under "Warnings" at the top of the report: Unbound still loads, only with a slower startup, so it does not count as a breakage, does not fail `--fail-on-breakage` and does not stop a release. It shows up in the channel's `discord-compat` issue when that issue is open for other reasons. When Discord moves to a new bytecode version, add it to `hermes.json` once [hermesc](https://github.com/unbound-app/hermesc) publishes it.

A bundle whose header or string table the scan cannot read is a broken finding, because none of its lookups could be checked. It is listed at the top of the report and stops a release like any other breakage.

### Supported Discord versions

[`compat-policy.json`](compat-policy.json) sets the oldest Discord version Unbound supports on iOS:

```json
{
	"minimumDiscordVersion": {
		"ios": "350.0"
	},
	"raiseReminderDays": 30
}
```

Supported means every build from that minimum up to the newest supported iOS build. Lookups keep fallbacks for every supported build, and the scans and the release gate check them. On a Discord older than the minimum, the client logs a warning and shows a toast once per Discord version, as the policy is bundled into the client at build time.

The minimum follows the App Store releases. Once the scheduled stable scan has seen a stable build newer than the minimum for more than `raiseReminderDays` days, it opens one `discord-support-policy` issue proposing to raise the minimum to the current stable build, and lists the legacy names raising it would let the team remove. Each scan's `compat.json` carries the date stable first moved past the minimum into the next scan, and raising the minimum restarts it. The issue closes once the minimum is raised.

Legacy code is removed against the minimum, not against stable. When the scanned stable build is the minimum, or older than it, every supported build lacks the legacy names stable lacks, so the stable scan keeps one `discord-compat-cleanup` issue listing them and where the code uses them, and closes it once there is nothing left to remove. While stable is newer than the minimum, the scan cannot tell what the minimum build still has, so nothing more becomes removable until the minimum is raised. To clean up, raise the minimum in `compat-policy.json`, wait for the next stable scan to list the names, and remove them together with their `HostClass.legacy`, `legacyMethod` or `legacyJavaClass` marks.

## Smoke tests

A native iOS build is not runtime verification. On macOS, test a supported Discord simulator app with the matching client and plugins:

```bash
bun run --cwd ../client build && bun run --cwd ../.. plugins:build
go run ./tools smoke ios --app Payload/Discord.app --client ../client/dist
```

For an authorized paired jailbroken iPhone with jb-p1lot, use `go run ./tools smoke ios-device --udid <udid> --bridge-port 9092`. The tool backs up and restores the Unbound folder, including on failure. The app must load the bundle, start each compatible plugin and remain responsive. Unsupported Discord versions can be skipped by the smoke tool; a skipped test is not a passing runtime test. Android smoke commands are rejected.

## Symbolicating native crashes

Keep the iOS dSYMs from the exact build beside its release assets. Match the crash UUID and architecture to those symbols before using Xcode or `atos`; symbols from a different build cannot validate a crash diagnosis. Android symbolication commands are not supported by this fork.

## Unbound's Info.plist changes

cyan makes every change while it injects the tweak; the IPA is not rewritten beforehand. `-n Unbound` names the app, `-u` drops the supported-device list, `-d` enables file sharing, and the Unbound alternate icon's PNGs go in with `-f`. cyan's `-l` replaces each top-level key it merges, so the build writes a merge plist from the IPA's own `CFBundleIcons`, `CFBundleIcons~ipad` and `CFBundleURLTypes` with the `UnboundIcon` alternate icon and the `unbound://` scheme added.

On a jailbroken device Discord keeps its App Store signature, so the deb never edits Discord.app; editing it makes iOS refuse the launch. The hidden `UnboundLink.app` claims `unbound://`, and `UnboundSpringBoard.dylib` hands those opens straight to Discord as `com.hammerandchisel.discord://unbound/…` in one app switch. If that hook stops matching, `UnboundLink.app` relays the link itself. The deb's `unbound-bundle` tool only restores Discord.app on installs that an older deb patched. A sideloaded app cannot gain icons after install, since iOS checks icon names against the Info.plist on disk.

The alternate icon is compiled from `tools/assets/ipa-icons/AppIcon.icon`. After editing it, regenerate the bundled PNGs on macOS with Xcode installed:

```bash
go run ./tools ipa-icons
```

## Contributors

[![Contributors](https://contrib.rocks/image?repo=marioparaschiv/unbound)](https://github.com/marioparaschiv/unbound/graphs/contributors)
