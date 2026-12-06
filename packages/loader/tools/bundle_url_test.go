package main

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestDefaultBundleURLCanBeOverriddenAtBuildTime(t *testing.T) {
	_, filename, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("could not locate test source")
	}

	root := filepath.Dir(filepath.Dir(filename))
	for path, required := range map[string][]string{
		"core/src/LoaderUpdater.cpp": {
			"#ifndef UNBOUND_DEFAULT_BUNDLE_URL\n#define UNBOUND_DEFAULT_BUNDLE_URL \"https://builds.unbound.rip/\"\n#endif",
			"kDefaultBundleBaseURL = UNBOUND_DEFAULT_BUNDLE_URL;",
		},
		"core/CMakeLists.txt": {
			"if(UNBOUND_DEFAULT_BUNDLE_URL)",
			`set_source_files_properties(${CMAKE_CURRENT_LIST_DIR}/src/LoaderUpdater.cpp PROPERTIES`,
			`COMPILE_DEFINITIONS UNBOUND_DEFAULT_BUNDLE_URL="${UNBOUND_DEFAULT_BUNDLE_URL}")`,
		},
		"ios/Makefile": {
			"ifneq ($(strip $(UNBOUND_BUNDLE_URL)),)",
			`../core/src/LoaderUpdater.cpp_CFLAGS = -DUNBOUND_DEFAULT_BUNDLE_URL='"$(UNBOUND_BUNDLE_URL)"'`,
		},
	} {
		data, err := os.ReadFile(filepath.Join(root, path))
		if err != nil {
			t.Fatal(err)
		}

		for _, snippet := range required {
			if !strings.Contains(string(data), snippet) {
				t.Errorf("%s is missing %q", path, snippet)
			}
		}
	}
}
