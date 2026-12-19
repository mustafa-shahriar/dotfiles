package main

import (
	"bytes"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "desktop-tools:", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	if len(args) == 0 {
		return errors.New("usage: desktop-tools <night-light|screenshot [region|screen]>")
	}

	switch args[0] {
	case "night-light":
		if len(args) != 1 {
			return errors.New("usage: desktop-tools night-light")
		}
		return startNightLight()
	case "screenshot":
		if len(args) != 2 || (args[1] != "region" && args[1] != "screen") {
			return errors.New("usage: desktop-tools screenshot <region|screen>")
		}
		return takeScreenshot(args[1] == "region")
	default:
		return fmt.Errorf("unknown command %q; expected night-light or screenshot", args[0])
	}
}

func startNightLight() error {
	var name string
	var args []string
	switch {
	case os.Getenv("HYPRLAND_INSTANCE_SIGNATURE") != "":
		name = "hyprsunset"
		args = []string{"--temperature", "4000", "--gamma", "90"}
	case os.Getenv("SWAYSOCK") != "":
		name = "wlsunset"
		args = []string{"-l", "23.810331", "-L", "90.4125", "-t", "4000", "-T", "6500"}
	default:
		return errors.New("night-light must be started inside a Hyprland or Sway session")
	}

	path, err := exec.LookPath(name)
	if err != nil {
		return fmt.Errorf("%s is required for night light: %w", name, err)
	}
	cmd := exec.Command(path, args...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("run %s: %w", name, err)
	}
	return nil
}

func takeScreenshot(region bool) error {
	home := os.Getenv("HOME")
	if home == "" {
		return errors.New("HOME is not set")
	}

	var geometry string
	if region {
		output, err := exec.Command("slurp").CombinedOutput()
		if err != nil {
			return fmt.Errorf("select screenshot region: %w: %s", err, strings.TrimSpace(string(output)))
		}
		geometry = strings.TrimSpace(string(output))
		if geometry == "" {
			return errors.New("region selection returned no geometry")
		}
	}

	args := []string{}
	if region {
		args = append(args, "-g", geometry)
	}
	args = append(args, "-")
	image, err := exec.Command("grim", args...).Output()
	if err != nil {
		return fmt.Errorf("capture screenshot: %w", err)
	}
	if !bytes.HasPrefix(image, []byte("\x89PNG\r\n\x1a\n")) {
		return errors.New("grim returned invalid PNG data")
	}

	directory := filepath.Join(home, "Pictures", "Screenshots")
	if err := os.MkdirAll(directory, 0o755); err != nil {
		return fmt.Errorf("create screenshot directory: %w", err)
	}
	filename := "Screenshot-" + time.Now().Format("2006-01-02_15-04-05.000000000") + ".png"
	path := filepath.Join(directory, filename)
	if err := os.WriteFile(path, image, 0o644); err != nil {
		return fmt.Errorf("save screenshot: %w", err)
	}

	copyCommand := exec.Command("wl-copy", "--type", "image/png")
	copyCommand.Stdin = bytes.NewReader(image)
	copyCommand.Stdout, copyCommand.Stderr = os.Stdout, os.Stderr
	if err := copyCommand.Run(); err != nil {
		return fmt.Errorf("copy screenshot to clipboard: %w", err)
	}
	if output, err := exec.Command("notify-send", "Screenshot saved", path).CombinedOutput(); err != nil {
		return fmt.Errorf("notify screenshot saved: %w: %s", err, strings.TrimSpace(string(output)))
	}
	return nil
}
