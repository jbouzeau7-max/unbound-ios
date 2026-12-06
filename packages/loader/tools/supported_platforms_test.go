package main

import (
	"context"
	"errors"
	"io"
	"strings"
	"testing"
)

func TestIOSOnlyCommandsRejectAndroidBeforeDoingWork(t *testing.T) {
	commands := [][]string{
		{"discord-version"},
		{"discord-apk"},
		{"patch-apk"},
		{"android-app-icon"},
		{"check-page-alignment"},
		{"publish-android-build"},
		{"release-pairing"},
		{"publish-loader-build"},
		{"android-version"},
		{"released-android-code"},
		{"symbolicate-android"},
		{"smoke", "android"},
		{"platform", "build", "android", "--root", "/missing"},
		{"platform", "test", "android", "--root", "/missing"},
		{"dev", "android-avd"},
		{"release-names", "--release-version", "355.10-android-beta"},
		{"release-names", "--android-version", "355.10"},
		{"release-candidate", "--channel", "android-beta"},
		{"release-candidate", "--channel", "android-alpha"},
		{"publish-loader-releases", "--android-url", "https://example.com/app.apk"},
		{"compat-scan", "--apk", "missing.apk"},
		{"compat-scan", "--android-version", "355.10"},
	}
	for _, args := range commands {
		t.Run(strings.Join(args, " "), func(t *testing.T) {
			if err := run(args); !errors.Is(err, errAndroidUnsupported) {
				t.Fatalf("expected explicit Android rejection, got %v", err)
			}
		})
	}
}

func TestPlatformAndroidNeverInvokesRunner(t *testing.T) {
	runner := func(string, string, []string, []string, io.Writer, io.Writer) error {
		t.Fatal("Android invoked a build tool")
		return nil
	}
	for _, action := range []string{"build", "test"} {
		if err := runPlatformWithRunner(action, "android", "/missing", "release", runner); !errors.Is(err, errAndroidUnsupported) {
			t.Fatalf("expected explicit Android rejection, got %v", err)
		}
	}
}

func TestDoctorDoesNotRequireAndroidTools(t *testing.T) {
	environment := fakeDoctorEnvironment(nil, nil, nil)
	for _, check := range doctorChecks(environment) {
		if strings.Contains(check.name, "Android") || check.name == "adb" || check.name == "java" {
			t.Fatalf("iOS-only doctor still checks %s", check.name)
		}
	}
}

func TestIOSOnlyCompatFetchRequiresCredentials(t *testing.T) {
	t.Setenv("DKRYPT_API_KEY", "")
	for _, channel := range []string{"stable", "testflight"} {
		if _, err := fetchIOSCompatBuild(context.Background(), channel, t.TempDir()); err == nil {
			t.Fatal("an IPA scan without credentials must fail, not scan zero targets")
		}
	}
}
