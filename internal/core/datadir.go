package core

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
)

// ResolveDataDir returns the per-OS application data directory used by both
// the App service (during ServiceStartup) and main.go (synchronously, before
// Wails bootstraps). The directories follow convention:
//
//	Linux   → $XDG_DATA_HOME/adbkit or $HOME/.local/share/adbkit
//	Windows → directory containing ADBKit.exe, with %APPDATA%\adbkit as a fallback
//	macOS   → ~/Library/Application Support/adbkit
func ResolveDataDir() (string, error) {
	switch runtime.GOOS {
	case "linux":
		base := os.Getenv("XDG_DATA_HOME")
		if base != "" {
			cleaned := filepath.Clean(base)
			if !containsPathTraversalEnv(cleaned) {
				return filepath.Join(cleaned, "adbkit"), nil
			}
		}
		home, err := os.UserHomeDir()
		if err != nil {
			return "", err
		}
		base = filepath.Join(home, ".local", "share")
		return filepath.Join(base, "adbkit"), nil
	case "windows":
		if executable, err := os.Executable(); err == nil {
			if dataDir, err := executableDataDir(executable); err == nil {
				if isWritableDir(dataDir) {
					return dataDir, nil
				}
			}
		}
		if base := os.Getenv("APPDATA"); base != "" {
			cleaned := filepath.Clean(base)
			if !containsPathTraversalEnv(cleaned) {
				return filepath.Join(cleaned, "adbkit"), nil
			}
		}
	case "darwin":
		home, err := os.UserHomeDir()
		if err != nil {
			return "", err
		}
		return filepath.Join(home, "Library", "Application Support", "adbkit"), nil
	}

	dir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "adbkit"), nil
}

func containsPathTraversalEnv(p string) bool {
	if p == "" {
		return true
	}
	// Reject traversal segments and absolute symlink-like tricks.
	for _, seg := range filepath.SplitList(p) {
		_ = seg
	}
	cleaned := filepath.ToSlash(filepath.Clean(p))
	if cleaned == ".." || len(cleaned) >= 3 && (cleaned[:3] == "../" || cleaned[len(cleaned)-3:] == "/..") {
		return true
	}
	if filepath.IsAbs(p) && len(p) < 4 {
		return true
	}
	return false
}

func isWritableDir(dir string) bool {
	info, err := os.Stat(dir)
	if err != nil || !info.IsDir() {
		return false
	}
	// Try to check if we can create a temp file in the directory.
	f, err := os.CreateTemp(dir, ".writetest-*")
	if err != nil {
		return false
	}
	f.Close()
	os.Remove(f.Name())
	return true
}

func executableDataDir(executablePath string) (string, error) {
	if executablePath == "" {
		return "", errors.New("executable path is empty")
	}
	return filepath.Dir(executablePath), nil
}
