export interface CameraDeviceOption {
  deviceId: string;
  label: string;
}

export function isCameraSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

/** Stops every audio/video track on a MediaStream so the OS camera LED turns off immediately. */
export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped track errors
    }
  }
}

export async function listVideoInputDevices(): Promise<CameraDeviceOption[]> {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices?.enumerateDevices
  ) {
    return [];
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  const cameras = devices.filter((d) => d.kind === "videoinput");
  return cameras.map((cam, index) => ({
    deviceId: cam.deviceId,
    label: cam.label?.trim() || `Camera ${index + 1}`,
  }));
}

export function mapCameraError(error: unknown): string {
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name: unknown }).name)
      : "";

  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Camera permission was denied. Allow camera access in your browser's site settings (lock icon near the address bar) and try again.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No webcam was detected. Connect a built-in or USB camera and refresh the device list.";
    case "NotReadableError":
    case "TrackStartError":
      return "Your camera appears to be in use by another app (such as Zoom, Teams, or Photo Booth). Close that app and retry.";
    case "OverconstrainedError":
      return "The selected camera could not match the requested video constraints. Try choosing another camera.";
    case "SecurityError":
      return "Browser security settings blocked camera access. Open the app over HTTPS or http://localhost.";
    default:
      if (typeof window !== "undefined" && !window.isSecureContext) {
        return "Camera access requires HTTPS or http://localhost. Open the app over a secure connection.";
      }
      return error instanceof Error
        ? error.message
        : "Unable to access your webcam. Your study timer continues normally.";
  }
}
