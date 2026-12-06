package main

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

func TestSideloadingLogosDirectivesAreIntact(t *testing.T) {
	data, err := os.ReadFile(filepath.Join("..", "ios", "sources", "Sideloading.xm"))
	if err != nil {
		t.Fatal(err)
	}
	source := string(data)
	broken := regexp.MustCompile(`%\s+(hook|end|ctor|dtor|group|subclass|new|property|hookf|config|orig|init|c)\b`)
	if matches := broken.FindAllString(source, -1); len(matches) != 0 {
		t.Errorf("invalid spaced Logos directives; use the loader's Logos-aware formatter: %q", matches)
	}
	for _, directive := range []string{"%hook NSUserDefaults", "%hook NSFileManager", "%end", "%orig(", "%ctor", "%init()"} {
		if !strings.Contains(source, directive) {
			t.Errorf("missing required Logos directive %q", directive)
		}
	}
}
