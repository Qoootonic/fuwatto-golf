//go:build !windows

package main

import (
	"errors"
	"fmt"
	"os"
)

func alert(s string)             { fmt.Fprintln(os.Stderr, s) }
func show(url, dir string) error { return errors.New("Windows 用です") }
