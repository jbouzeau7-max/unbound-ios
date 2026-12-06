package workflowtests

import (
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"

	"gopkg.in/yaml.v3"
)

type workflowNeeds []string

type job struct {
	Needs       workflowNeeds     `yaml:"needs"`
	If          string            `yaml:"if"`
	Uses        string            `yaml:"uses"`
	Timeout     int               `yaml:"timeout-minutes"`
	Permissions map[string]string `yaml:"permissions"`
	Steps       []step            `yaml:"steps"`
}

type step struct {
	Uses string            `yaml:"uses"`
	Run  string            `yaml:"run"`
	With map[string]string `yaml:"with"`
	Env  map[string]string `yaml:"env"`
}

func (needs *workflowNeeds) UnmarshalYAML(node *yaml.Node) error {
	if node.Kind == yaml.ScalarNode {
		*needs = []string{node.Value}
		return nil
	}
	var values []string
	if err := node.Decode(&values); err != nil {
		return err
	}
	*needs = values
	return nil
}

type workflow struct {
	On          map[string]yaml.Node `yaml:"on"`
	Permissions map[string]string    `yaml:"permissions"`
	Jobs        map[string]job       `yaml:"jobs"`
}

func root(t *testing.T) string {
	t.Helper()
	path, err := filepath.Abs("../../..")
	if err != nil {
		t.Fatal(err)
	}
	return path
}

func load(t *testing.T, name string) (workflow, string) {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(root(t), ".github/workflows", name))
	if err != nil {
		t.Fatal(err)
	}
	var parsed workflow
	if err := yaml.Unmarshal(data, &parsed); err != nil {
		t.Fatal(err)
	}
	return parsed, string(data)
}

func TestOnlyForkWorkflowsAreActive(t *testing.T) {
	files, err := filepath.Glob(filepath.Join(root(t), ".github/workflows/*"))
	if err != nil {
		t.Fatal(err)
	}
	if len(files) != 3 {
		t.Fatalf("want exactly three audited workflows, found %v", files)
	}
	for _, file := range files {
		parsed, text := load(t, filepath.Base(file))
		for _, forbidden := range []string{"android", "marioparaschiv/unbound", "unbound.rip", "S3_", "DKRYPT", "UNBOUND_API_KEY", "secrets:", "continue-on-error", "workflow_run", "pull_request_target"} {
			if strings.Contains(strings.ToLower(text), strings.ToLower(forbidden)) {
				t.Errorf("%s contains forbidden active configuration %q", file, forbidden)
			}
		}
		if _, ok := parsed.On["schedule"]; ok {
			t.Errorf("%s schedules background infrastructure", file)
		}
		if parsed.Permissions["contents"] != "read" {
			t.Errorf("%s must default to read-only contents", file)
		}
		for name, j := range parsed.Jobs {
			if j.Uses == "" && (j.Timeout <= 0 || j.Timeout > 45) {
				t.Errorf("%s %s needs a bounded timeout", file, name)
			}
			for _, s := range j.Steps {
				if s.Uses != "" && !strings.HasPrefix(s.Uses, "./") && !regexp.MustCompile(`@[a-f0-9]{40}$`).MatchString(s.Uses) {
					t.Errorf("%s uses unpinned action %s", file, s.Uses)
				}
			}
		}
	}
}

func TestReleaseNeedsEveryCurrentBuildAndUsesOnlyDefaultToken(t *testing.T) {
	parsed, text := load(t, "ios-release.yml")
	publish := parsed.Jobs["publish"]
	for _, need := range []string{"validate", "checks", "native"} {
		if !slices.Contains(publish.Needs, need) {
			t.Errorf("publish must need %s", need)
		}
	}
	if publish.Permissions["contents"] != "write" {
		t.Fatal("only publish needs release write permission")
	}
	for _, required := range []string{"GH_TOKEN: ${{ github.token }}", "github.repository == 'jbouzeau7-max/unbound-ios'", "--verify-tag", "--draft", "--draft=false", "ios-bundles-${{ github.sha }}", "ios-native-${{ github.sha }}", "python3 scripts/ios-release.py finalize"} {
		if !strings.Contains(text, required) {
			t.Errorf("missing release guard %s", required)
		}
	}
	for _, s := range publish.Steps {
		if strings.HasPrefix(s.Uses, "actions/download-artifact@") && (s.With["run-id"] != "" || s.With["repository"] != "") {
			t.Fatal("release must only download its own run's builds")
		}
	}
}

func TestTestsAndBuildsAreNotSoftFailures(t *testing.T) {
	ci, text := load(t, "ios-ci.yml")
	for _, command := range []string{"bun run typecheck", "bun run client:test", "bun run plugins:validate", "bun run plugins:test", "bun run plugins:build", "bun run --cwd packages/client build", "go -C packages/loader test -count=1 ./tools"} {
		if !strings.Contains(text, command) {
			t.Errorf("missing required gate %s", command)
		}
	}
	var core step
	for _, s := range ci.Jobs["loader"].Steps {
		if strings.Contains(s.Run, "ctest --test-dir") {
			core = s
		}
	}
	var executable []string
	for _, line := range strings.Split(core.Run, "\n") {
		if trimmed := strings.TrimSpace(line); trimmed != "" && !strings.HasPrefix(trimmed, "#") {
			executable = append(executable, trimmed)
		}
	}
	commands := strings.Join(executable, "\n")
	for _, command := range []string{
		"set -euo pipefail",
		"cmake -S core -B build/ios-ci-core -DUNBOUND_CORE_TESTS=ON",
		"-DCMAKE_BUILD_TYPE=Debug",
		"-DCMAKE_CXX_FLAGS=-fsanitize=address,undefined",
		"cmake --build build/ios-ci-core --parallel 4",
		"ctest --test-dir build/ios-ci-core --output-on-failure --no-tests=error --timeout 60 --parallel 4",
	} {
		if !strings.Contains(commands, command) {
			t.Errorf("missing executable native test command %s", command)
		}
	}
	if core.Env["UNBOUND_FUZZ_ITERATIONS"] != "5" || core.Env["CMAKE_BUILD_PARALLEL_LEVEL"] != "4" {
		t.Error("native tests must bound fuzz iterations and build parallelism")
	}
	if strings.Contains(commands, " -E ") || strings.Contains(commands, "--exclude-regex") {
		t.Error("native test gate must include fuzz smoke coverage")
	}
	_, native := load(t, "ios-loader.yml")
	for _, required := range []string{"runs-on: macos-15", "submodules: recursive", "unbound-tools build tweak --configuration release --non-interactive", "--set", "No IPA"} {
		if !strings.Contains(native, required) {
			t.Errorf("missing native build contract %s", required)
		}
	}
}

func TestBunIsPinnedAndLockfileFrozen(t *testing.T) {
	data, err := os.ReadFile(filepath.Join(root(t), ".github/actions/setup-bun-deps/action.yml"))
	if err != nil {
		t.Fatal(err)
	}
	var action struct {
		Inputs map[string]struct {
			Default string `yaml:"default"`
		} `yaml:"inputs"`
	}
	if err := yaml.Unmarshal(data, &action); err != nil {
		t.Fatal(err)
	}
	if action.Inputs["bun-version"].Default != "1.4.5" || action.Inputs["frozen-lockfile"].Default != "true" {
		t.Fatal("fork must pin Bun 1.4.5 and reject lockfile drift")
	}
}

func TestReleasePackagingRegressions(t *testing.T) {
	command := exec.Command("python3", filepath.Join(root(t), "scripts/ios-release-test.py"))
	if output, err := command.CombinedOutput(); err != nil {
		t.Fatalf("%v\n%s", err, output)
	}
}
