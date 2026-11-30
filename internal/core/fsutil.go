package core

import (
	"os"
	"path/filepath"
)

func WriteFileAtomic(path string, data []byte) error {
	return WriteFileAtomicWithMode(path, data, 0o644)
}

func WriteFileAtomicWithMode(path string, data []byte, mode os.FileMode) error {
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return NewOperationError("fsutil", "failed to create directory", err.Error(), true)
	}

	f, err := os.CreateTemp(dir, ".tmp-*")
	if err != nil {
		return NewOperationError("fsutil", "failed to create temp file", err.Error(), true)
	}
	tmpName := f.Name()
	if _, err := f.Write(data); err != nil {
		f.Close()
		os.Remove(tmpName)
		return NewOperationError("fsutil", "failed to write temp file", err.Error(), true)
	}
	if err := f.Chmod(mode); err != nil {
		f.Close()
		os.Remove(tmpName)
		return NewOperationError("fsutil", "failed to chmod temp file", err.Error(), true)
	}
	f.Close()

	if err := os.Rename(tmpName, path); err != nil {
		os.Remove(tmpName)
		return NewOperationError("fsutil", "failed to rename temp file", err.Error(), true)
	}

	return nil
}
