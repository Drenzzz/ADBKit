package scrcpy

import (
	"ADBKit/internal/audit"
	"ADBKit/internal/binary"
	"ADBKit/internal/core"
	"ADBKit/internal/dialog"
	"context"
	"fmt"
	"os"
	"os/exec"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/wailsapp/wails/v3/pkg/application"
)

const (
	EventSessionStarted = "scrcpy_session_started"
	EventSessionStopped = "scrcpy_session_stopped"
	EventError          = "scrcpy_error"
)

type SessionStatus string

const (
	StatusStarting SessionStatus = "starting"
	StatusRunning  SessionStatus = "running"
	StatusStopping SessionStatus = "stopping"
	StatusStopped  SessionStatus = "stopped"
	StatusError    SessionStatus = "error"
)

type Options struct {
	MaxSize            int    `json:"max_size"`
	BitRate            int    `json:"bit_rate"`
	MaxFPS             int    `json:"max_fps"`
	AudioBitRate       int    `json:"audio_bit_rate"`
	AudioCodec         string `json:"audio_codec"`
	VideoCodec         string `json:"video_codec"`
	ShowTouches        bool   `json:"show_touches"`
	NoAudio            bool   `json:"no_audio"`
	NoVideo            bool   `json:"no_video"`
	NoControl          bool   `json:"no_control"`
	StayAwake          bool   `json:"stay_awake"`
	TurnScreenOff      bool   `json:"turn_screen_off"`
	PowerOffOnClose    bool   `json:"power_off_on_close"`
	Fullscreen         bool   `json:"fullscreen"`
	AlwaysOnTop        bool   `json:"always_on_top"`
	DisableScreensaver bool   `json:"disable_screensaver"`
	Rotation           int    `json:"rotation"`
	DisplayID          int    `json:"display_id"`
	TimeLimit          int    `json:"time_limit"`
	HwDec              string `json:"hw_dec"`
	VideoSource        string `json:"video_source"`
	WindowWidth        int    `json:"window_width"`
	WindowHeight       int    `json:"window_height"`
	WindowX            int    `json:"window_x"`
	WindowY            int    `json:"window_y"`
}

func (o Options) ToArgs() []string {
	args := []string{}
	if o.MaxSize > 0 {
		args = append(args, "--max-size", fmt.Sprintf("%d", o.MaxSize))
	}
	if o.BitRate > 0 {
		args = append(args, "--video-bit-rate", fmt.Sprintf("%d", o.BitRate))
	}
	if o.MaxFPS > 0 {
		args = append(args, "--max-fps", fmt.Sprintf("%d", o.MaxFPS))
	}
	if o.AudioBitRate > 0 {
		args = append(args, "--audio-bit-rate", fmt.Sprintf("%d", o.AudioBitRate))
	}
	if o.AudioCodec != "" {
		lc := strings.ToLower(o.AudioCodec)
		if !validAudioCodecs[lc] {
			// silently ignore invalid codec, keep default
		} else if lc != "opus" {
			args = append(args, "--audio-codec", lc)
		}
	}
	if o.VideoCodec != "" {
		lc := strings.ToLower(o.VideoCodec)
		if !validVideoCodecs[lc] {
			// ignore invalid
		} else if lc != "h264" {
			args = append(args, "--video-codec", lc)
		}
	}
	if o.ShowTouches {
		args = append(args, "--show-touches")
	}
	if o.NoAudio {
		args = append(args, "--no-audio")
	}
	if o.NoVideo {
		args = append(args, "--no-video")
	}
	if o.VideoSource != "" {
		lc := strings.ToLower(o.VideoSource)
		if !validVideoSources[lc] {
			// ignore invalid source
		} else if lc != "display" {
			args = append(args, "--video-source", lc)
		}
	}
	if o.WindowWidth > 0 {
		args = append(args, "--window-width", fmt.Sprintf("%d", o.WindowWidth))
	}
	if o.WindowHeight > 0 {
		args = append(args, "--window-height", fmt.Sprintf("%d", o.WindowHeight))
	}
	if o.WindowX > 0 {
		args = append(args, "--window-x", fmt.Sprintf("%d", o.WindowX))
	}
	if o.WindowY > 0 {
		args = append(args, "--window-y", fmt.Sprintf("%d", o.WindowY))
	}
	if o.NoControl {
		args = append(args, "--no-control")
	}
	if o.StayAwake {
		args = append(args, "--stay-awake")
	}
	if o.TurnScreenOff {
		args = append(args, "--turn-screen-off")
	}
	if o.PowerOffOnClose {
		args = append(args, "--power-off-on-close")
	}
	if o.Fullscreen {
		args = append(args, "--fullscreen")
	}
	if o.AlwaysOnTop {
		args = append(args, "--always-on-top")
	}
	if o.DisableScreensaver {
		args = append(args, "--disable-screensaver")
	}
	if o.Rotation > 0 {
		args = append(args, "--display-orientation", fmt.Sprintf("%d", o.Rotation))
	}
	if o.DisplayID > 0 {
		args = append(args, "--display-id", fmt.Sprintf("%d", o.DisplayID))
	}
	if o.TimeLimit > 0 {
		args = append(args, "--time-limit", fmt.Sprintf("%d", o.TimeLimit))
	}
	if o.HwDec != "" && o.HwDec != "auto" {
		args = append(args, "--hwdec="+o.HwDec)
	}
	return args
}

type Session struct {
	ID        string        `json:"id"`
	Serial    string        `json:"serial"`
	Status    SessionStatus `json:"status"`
	PID       int           `json:"pid"`
	StartedAt int64         `json:"startedAt"`
}

type SessionEvent struct {
	SessionID string        `json:"sessionId"`
	Serial    string        `json:"serial"`
	Status    SessionStatus `json:"status"`
	PID       int           `json:"pid,omitempty"`
	Message   string        `json:"message,omitempty"`
}

type scrcpyProcess struct {
	session Session
	cmd     *exec.Cmd
	cancel  context.CancelFunc
	once    sync.Once
}

type Service struct {
	ctx                 context.Context
	binSvc              *binary.Service
	getConfig           func() *core.AppConfig
	resolveActiveSerial func(context.Context) (string, error)
	diaSvc              *dialog.Service
	auditLog            *audit.Log

	mu      sync.Mutex
	process *scrcpyProcess

	recordingMu   sync.Mutex
	recordingCmd  *exec.Cmd
	recordingPath string
}

func New(
	ctx context.Context,
	binSvc *binary.Service,
	getConfig func() *core.AppConfig,
	resolveActiveSerial func(context.Context) (string, error),
	diaSvc *dialog.Service,
	auditLog *audit.Log,
) *Service {
	return &Service{
		ctx:                 ctx,
		binSvc:              binSvc,
		getConfig:           getConfig,
		resolveActiveSerial: resolveActiveSerial,
		diaSvc:              diaSvc,
		auditLog:            auditLog,
	}
}

// validHwDecModes lists the modes scrcpy 5.x accepts for --hwdec. "auto" is
// scrcpy's own default and is never sent.
var validHwDecModes = map[string]bool{
	"auto":         true,
	"disabled":     true,
	"vaapi":        true,
	"d3d11va":      true,
	"videotoolbox": true,
}

var validVideoCodecs = map[string]bool{
	"h264": true,
	"h265": true,
	"av1":  true,
}

var validAudioCodecs = map[string]bool{
	"opus": true,
	"aac":  true,
	"flac": true,
	"raw":  true,
}

var validVideoSources = map[string]bool{
	"display": true,
	"camera":  true,
}

func (s *Service) StartSession(ctx context.Context, serial string, opts Options) (*Session, error) {
	if opts.HwDec != "" && !validHwDecModes[strings.ToLower(opts.HwDec)] {
		return nil, core.NewOperationError(
			"start_scrcpy_session",
			"hardware decoding mode is not supported",
			fmt.Sprintf("unknown --hwdec mode %q; supported: auto, disabled, vaapi, d3d11va, videotoolbox", opts.HwDec),
			false,
		)
	}
	opts.HwDec = strings.ToLower(opts.HwDec)

	resolvedSerial, err := s.resolveSerial(ctx, serial)
	if err != nil {
		return nil, err
	}

	scrcpyPath, err := s.resolveBinaryPath()
	if err != nil {
		return nil, err
	}

	adbPath, _ := s.resolveADBPath()

	s.mu.Lock()
	if s.process != nil {
		active := s.process.session
		s.mu.Unlock()
		return nil, core.NewOperationError(
			"start_scrcpy_session",
			"Scrcpy session is already running",
			fmt.Sprintf("session '%s' is already active", active.ID),
			true,
		)
	}

	session := Session{
		ID:        uuid.NewString(),
		Serial:    resolvedSerial,
		Status:    StatusStarting,
		StartedAt: time.Now().UnixMilli(),
	}
	processCtx, cancel := context.WithCancel(context.Background())
	args := []string{"--serial", resolvedSerial}
	args = append(args, opts.ToArgs()...)

	cmd := exec.CommandContext(processCtx, scrcpyPath, args...)
	core.ConfigureChildProcess(cmd)
	if adbPath != "" {
		cmd.Env = append(os.Environ(), "ADB="+adbPath)
	}
	process := &scrcpyProcess{
		session: session,
		cmd:     cmd,
		cancel:  cancel,
	}
	s.process = process
	s.mu.Unlock()

	s.logAudit("start_scrcpy_session", resolvedSerial, true, "")

	if err := cmd.Start(); err != nil {
		cancel()
		s.mu.Lock()
		if s.process == process {
			s.process = nil
		}
		s.mu.Unlock()
		s.emitErrorEvent(session, err.Error())
		s.logAudit("start_scrcpy_session", resolvedSerial, false, err.Error())
		return nil, core.NewOperationError(
			"start_scrcpy_session",
			"Failed to start scrcpy session",
			err.Error(),
			true,
		)
	}

	process.session.PID = cmd.Process.Pid
	process.session.Status = StatusRunning

	s.mu.Lock()
	if s.process == process {
		s.process.session = process.session
	}
	active := process.session
	s.mu.Unlock()

	application.Get().Event.Emit(EventSessionStarted, SessionEvent{
		SessionID: active.ID,
		Serial:    active.Serial,
		Status:    active.Status,
		PID:       active.PID,
	})

	go s.waitForSessionExit(process)

	return &active, nil
}

func (s *Service) StopSession(sessionID string) error {
	process, err := s.getSession(sessionID)
	if err != nil {
		return err
	}
	s.closeSession(process, StatusStopped, true, "")
	s.logAudit("stop_scrcpy_session", process.session.Serial, true, "")
	return nil
}

func (s *Service) GetActiveSession() *Session {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.process == nil {
		return nil
	}
	snapshot := s.process.session
	return &snapshot
}

func (s *Service) Shutdown() {
	s.mu.Lock()
	process := s.process
	s.mu.Unlock()
	if process != nil {
		s.closeSession(process, StatusStopped, false, "")
	}
}

func (s *Service) waitForSessionExit(process *scrcpyProcess) {
	err := process.cmd.Wait()
	if err != nil {
		s.closeSession(process, StatusError, true, err.Error())
		return
	}
	s.closeSession(process, StatusStopped, true, "")
}

func (s *Service) closeSession(process *scrcpyProcess, status SessionStatus, emitEvent bool, message string) {
	process.once.Do(func() {
		s.mu.Lock()
		if s.process == process {
			updated := process.session
			updated.Status = status
			process.session = updated
			s.process = nil
		}
		s.mu.Unlock()

		if process.cancel != nil {
			process.cancel()
		}
		if process.cmd != nil && process.cmd.Process != nil {
			_ = process.cmd.Process.Kill()
		}

		if !emitEvent {
			return
		}

		event := SessionEvent{
			SessionID: process.session.ID,
			Serial:    process.session.Serial,
			Status:    status,
			PID:       process.session.PID,
			Message:   message,
		}

		if status == StatusError {
			application.Get().Event.Emit(EventError, event)
			return
		}
		application.Get().Event.Emit(EventSessionStopped, event)
	})
}

func (s *Service) getSession(sessionID string) (*scrcpyProcess, error) {
	trimmed := strings.TrimSpace(sessionID)
	if trimmed == "" {
		return nil, core.NewOperationError(
			"scrcpy_session",
			"Scrcpy session ID is required",
			"session ID must not be empty",
			false,
		)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.process == nil || s.process.session.ID != trimmed {
		return nil, core.NewOperationError(
			"scrcpy_session",
			"Scrcpy session was not found",
			fmt.Sprintf("session '%s' is not active", trimmed),
			true,
		)
	}
	return s.process, nil
}

func (s *Service) resolveSerial(ctx context.Context, serial string) (string, error) {
	trimmed := strings.TrimSpace(serial)
	if trimmed != "" {
		return trimmed, nil
	}
	if s.resolveActiveSerial == nil {
		return "", core.NewOperationError(
			"resolve_scrcpy_serial",
			"No active device resolver is available",
			"resolveActiveSerial callback is nil",
			false,
		)
	}
	return s.resolveActiveSerial(ctx)
}

func (s *Service) resolveBinaryPath() (string, error) {
	if s.binSvc == nil || s.getConfig == nil {
		return "", core.NewOperationError(
			"resolve_scrcpy_binary",
			"Required binary service is not available",
			"binary service is nil",
			false,
		)
	}
	status := s.binSvc.GetBinaryStatus(s.getConfig())
	if status == nil || status.Scrcpy == nil || status.Scrcpy.Status != binary.BinaryReady || status.Scrcpy.Path == "" {
		return "", core.NewOperationError(
			"resolve_scrcpy_binary",
			"Required binary is not ready",
			"binary 'scrcpy' is unavailable",
			true,
		)
	}
	return status.Scrcpy.Path, nil
}

func (s *Service) resolveADBPath() (string, error) {
	if s.binSvc == nil || s.getConfig == nil {
		return "", core.NewOperationError(
			"resolve_scrcpy_adb",
			"Required binary service is not available",
			"binary service is nil",
			false,
		)
	}
	status := s.binSvc.GetBinaryStatus(s.getConfig())
	if status == nil || status.Adb == nil || status.Adb.Status != binary.BinaryReady || status.Adb.Path == "" {
		return "", core.NewOperationError(
			"resolve_scrcpy_adb",
			"Required binary is not ready",
			"binary 'adb' is unavailable",
			true,
		)
	}
	return status.Adb.Path, nil
}

func (s *Service) emitErrorEvent(session Session, message string) {
	application.Get().Event.Emit(EventError, SessionEvent{
		SessionID: session.ID,
		Serial:    session.Serial,
		Status:    StatusError,
		PID:       session.PID,
		Message:   message,
	})
}

func (s *Service) logAudit(operation, serial string, success bool, details string) {
	if s.auditLog == nil {
		return
	}
	s.auditLog.LogOperationWithDetails(
		operation,
		fmt.Sprintf("serial=%s", serial),
		details,
		"",
		success,
	)
}
