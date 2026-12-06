package main

import "errors"

var errAndroidUnsupported = errors.New("Android is not supported by this iOS-only fork; use an iOS loader command instead")
