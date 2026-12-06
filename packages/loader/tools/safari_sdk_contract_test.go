package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSafariExtensionAPIsAreResolvedAtRuntime(t *testing.T) {
	data, err := os.ReadFile(filepath.Join("..", "ios", "sources", "Sideloading.xm"))
	if err != nil {
		t.Fatal(err)
	}
	source := string(data)
	for _, class := range []string{"SFSafariSettings", "SFSafariExtensionManager"} {
		if !strings.Contains(source, `NSClassFromString(@"`+class+`")`) {
			t.Errorf("%s must be resolved without requiring a newer SDK declaration", class)
		}
		if strings.Contains(source, "["+class) {
			t.Errorf("direct %s reference prevents compiling against older SafariServices headers", class)
		}
	}
	for _, guard := range []string{"[settings respondsToSelector:selector]", "[manager respondsToSelector:selector]", "[state respondsToSelector:enabledSelector]", "@available(iOS 26.2, *)"} {
		if !strings.Contains(source, guard) {
			t.Errorf("missing runtime availability guard %s", guard)
		}
	}
}
