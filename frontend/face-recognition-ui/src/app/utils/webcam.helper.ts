export async function openWebcamStream(
  preferredConstraints: MediaTrackConstraints
): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      'Browser MediaDevices API is unavailable. Please open the app via http://localhost:4202 (or HTTPS).'
    );
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: preferredConstraints,
      audio: false
    });
  } catch (err) {
    const domErr = err as DOMException | undefined;
    if (domErr?.name === 'OverconstrainedError' || domErr?.name === 'ConstraintNotSatisfiedError') {
      return await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });
    }
    throw new Error(formatWebcamError(err));
  }
}

export async function attachStreamToVideo(
  video: HTMLVideoElement,
  stream: MediaStream
): Promise<void> {
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;

  try {
    await video.play();
  } catch (err) {
    const domErr = err as DOMException | undefined;
    // Autoplay attribute may already trigger playback; ignore benign AbortError race
    if (domErr?.name !== 'AbortError') {
      throw err;
    }
  }
}

export function formatWebcamError(err: unknown): string {
  const domErr = err as DOMException | undefined;
  switch (domErr?.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera permission denied. Allow camera access in your browser address bar and Windows Privacy settings.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No webcam found. Connect or enable your laptop camera and try again.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Webcam is already in use by another app (Zoom, Teams, Camera, etc.). Close that app and retry.';
    case 'OverconstrainedError':
      return 'Selected camera resolution is not supported by your webcam.';
    default:
      return err instanceof Error ? err.message : 'Unable to start webcam.';
  }
}
