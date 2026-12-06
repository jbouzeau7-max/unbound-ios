package main

import (
	"errors"
	"testing"
)

func fakeDoctorEnvironment(commands []string, env map[string]string, paths []string) doctorEnvironment {
	available := map[string]bool{}
	for _, command := range commands {
		available[command] = true
	}

	present := map[string]bool{}
	for _, path := range paths {
		present[path] = true
	}

	return doctorEnvironment{
		goos: "darwin",
		lookPath: func(name string) error {
			if available[name] {
				return nil
			}

			return errors.New("not found")
		},
		getenv: func(key string) string { return env[key] },
		exists: func(path string) bool { return present[path] },
		home:   "/home",
		ndk:    "27.3.13750724",
	}
}

func doctorResultFor(t *testing.T, results []doctorResult, name string) doctorResult {
	t.Helper()

	for _, result := range results {
		if result.check.name == name {
			return result
		}
	}

	t.Fatalf("no %s check", name)

	return doctorResult{}
}

func TestDoctorOnlyFailsOptionalChecksWhenStrict(t *testing.T) {
	required := []string{"git", "go", "unzip", "bun", "otool", "gmake", "ldid", "xcodebuild", "codesign"}
	environment := fakeDoctorEnvironment(required, nil, nil)

	results := runDoctorChecks(doctorChecks(environment), environment)
	if failures := doctorFailures(results, false); failures != 0 {
		t.Fatalf("%d failures without strict", failures)
	}

	if failures := doctorFailures(results, true); failures == 0 {
		t.Fatal("strict mode ignored missing optional tools")
	}
}
