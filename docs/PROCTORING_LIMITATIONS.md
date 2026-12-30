# Proctoring Capabilities & Browser Limitations

- **Best-Effort Deterrence**: Browser APIs (`fullscreenchange`, `visibilitychange`, `blur`, clipboard events, `MediaStream`) provide deterrence and audit signals, but cannot prevent OS-level screenshots, external cameras, virtual machines, or remote desktop tools.
- **Phone Detection**: Browser JavaScript alone cannot reliably detect a physical phone. Phone detection is marked as unavailable unless a real computer-vision object-detection pipeline is configured.
- **Privacy**: Webcam video is previewed locally with explicit user consent; audio is not recorded and raw video frames are not stored by default.
- **Accommodations**: Admins can enable `accommodatedProctoring` per user for accessibility accommodations.
