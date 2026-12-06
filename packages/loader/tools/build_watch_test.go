package main

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func buildWatchFilteredPushFixture(t *testing.T) []pathFilter {
	t.Helper()

	// A filtered workflow fixture exercises inclusion order and exclusions;
	// the current iOS CI intentionally runs on every main push instead.
	filters, err := pushPathFilters(`on:
    push:
        paths:
            - 'packages/loader/**'
            - '.github/workflows/ios-*.yml'
            - '.github/actions/**'
            - '!**/*.md'
            - '!**/*.mdx'
    workflow_dispatch:
`)
	if err != nil {
		t.Fatal(err)
	}

	return filters
}

func TestBuildWatchReportsCurrentIOSCIHasNoPushPathFilters(t *testing.T) {
	data, err := os.ReadFile(filepath.Join("..", "..", "..", ".github", "workflows", "ios-ci.yml"))
	if err != nil {
		t.Fatal(err)
	}

	// build-watch only accepts path-filtered workflows. Do not silently reuse
	// retired loader-build filters for the fork's unconditional main-push CI.
	if _, err := pushPathFilters(string(data)); err == nil || !strings.Contains(err.Error(), "no push paths") {
		t.Fatalf("unfiltered iOS CI must report no push paths, got %v", err)
	}
}

func TestBuildWatchReadsFilteredPushPaths(t *testing.T) {
	filters := buildWatchFilteredPushFixture(t)
	for files, want := range map[string]bool{
		"packages/loader/tools/smoke_faults.go":     true,
		".github/workflows/ios-ci.yml":              true,
		".github/workflows/ios-loader.yml":          true,
		".github/workflows/loader-android.yml":      false,
		".github/actions/setup-go-tools/action.yml": true,
		"packages/loader/README.md":                 false,
		"packages/loader/README.mdx":                false,
		"packages/client/src/core/index.ts":         false,
	} {
		if got := triggersBuild(filters, []string{files}); got != want {
			t.Errorf("%s triggers a build: %v, want %v", files, got, want)
		}
	}
}

func TestBuildWatchFlagsOnlyOldEnoughCommitsWithoutRuns(t *testing.T) {
	now := time.Date(2026, 10, 31, 12, 0, 0, 0, time.UTC)
	log := "\x1eaaa " + itoa(now.Add(-2*time.Hour)) + "\n\npackages/loader/tools/a.go\n" +
		"\x1ebbb " + itoa(now.Add(-2*time.Hour)) + "\n\npackages/loader/tools/b.go\n" +
		"\x1eccc " + itoa(now.Add(-5*time.Minute)) + "\n\npackages/loader/tools/c.go\n" +
		"\x1eddd " + itoa(now.Add(-3*time.Hour)) + "\n\npackages/client/src/x.ts\n"

	missing := commitsWithoutBuilds(parseMainCommits(log), buildWatchFilteredPushFixture(t), map[string]bool{"bbb": true}, now, 30*time.Minute)
	if len(missing) != 1 || missing[0].SHA != "aaa" {
		t.Fatalf("missing builds %+v, want only aaa", missing)
	}
}

func itoa(at time.Time) string {
	return strconv.FormatInt(at.Unix(), 10)
}
