import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import {
  BoundingBox,
  IdentifyFaceResponse,
  RegistrationStatus
} from '../../models/face-recognition.models';
import { AppSettingsService } from '../../services/app-settings.service';
import { FaceRecognitionApiService } from '../../services/face-recognition-api.service';
import { VoiceFeedbackService } from '../../services/voice-feedback.service';
import { attachStreamToVideo, openWebcamStream } from '../../utils/webcam.helper';

@Component({
  selector: 'app-live-recognition',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Live Face Recognition</h1>
          <p class="page-subtitle">Real-time single-person facial verification via InsightFace & Cosine Similarity</p>
        </div>
        <div class="voice-toolbar">
          <mat-slide-toggle
            [checked]="settings().voiceEnabled"
            (change)="toggleVoice($event.checked)"
            color="primary"
          >
            Voice Feedback ({{ settings().voiceEnabled ? 'Enabled' : 'Muted' }})
          </mat-slide-toggle>
          <button mat-stroked-button (click)="testVoice()">
            <mat-icon>volume_up</mat-icon>
            Test Voice
          </button>
        </div>
      </div>

      @if (registrationChecked() && !registrationStatus()?.isRegistered) {
        <div class="notice-banner warning" style="margin-bottom: 20px;">
          <mat-icon>person_off</mat-icon>
          <div style="flex: 1;">
            <strong>No Registered Person Found:</strong> Register your face first before starting live recognition.
          </div>
          <a mat-flat-button color="primary" routerLink="/register">Go to Registration</a>
        </div>
      }

      <div class="live-grid">
        <!-- Left: Large Webcam + Bounding Box Overlay -->
        <mat-card class="card-surface video-card">
          <div class="video-stage">
            <video #videoEl autoplay playsinline muted></video>
            <canvas #overlayCanvas class="overlay-canvas"></canvas>

            @if (!cameraRunning()) {
              <div class="video-idle-overlay">
                <mat-icon>videocam</mat-icon>
                <p>Click <strong>Start Camera</strong> to begin live facial recognition</p>
              </div>
            }
          </div>

          @if (cameraError()) {
            <div class="notice-banner error" style="margin-top: 12px;">
              <mat-icon>videocam_off</mat-icon>
              <span>{{ cameraError() }}</span>
            </div>
          }

          <div class="camera-bar">
            <div class="camera-buttons">
              <button
                mat-flat-button
                color="primary"
                [disabled]="cameraRunning()"
                (click)="startCamera()"
              >
                <mat-icon>play_arrow</mat-icon>
                Start Camera
              </button>
              <button
                mat-stroked-button
                color="warn"
                [disabled]="!cameraRunning()"
                (click)="stopCamera()"
              >
                <mat-icon>stop</mat-icon>
                Stop Camera
              </button>
            </div>
            <div class="interval-chip">
              Interval: <strong>{{ settings().recognitionIntervalMs }} ms</strong> ·
              Threshold: <strong>{{ settings().similarityThreshold | number:'1.2-2' }}</strong>
            </div>
          </div>

          <div class="notice-banner warning" style="margin-top: 14px;">
            <mat-icon>security</mat-icon>
            <span>
              <strong>Liveness Limitation:</strong> This 2D RGB MVP verifies facial geometry only and does not include hardware depth/IR anti-spoofing against printed photos or phone screens.
            </span>
          </div>
        </mat-card>

        <!-- Right: Status Panel -->
        <div class="status-column">
          <mat-card class="card-surface status-card" [ngClass]="statusPanelClass()">
            <div class="status-header">
              <span class="status-dot"></span>
              <span class="status-title">
                @switch (lastResult()?.matchStatus) {
                  @case ('RECORD_MATCHED') { STATUS: RECORD MATCHED }
                  @case ('RECORD_UNMATCHED') { STATUS: RECORD UNMATCHED }
                  @case ('MULTIPLE_FACES_DETECTED') { STATUS: RECORD UNMATCHED (MULTIPLE FACES) }
                  @case ('LOW_IMAGE_QUALITY') { STATUS: LOW IMAGE QUALITY }
                  @case ('NO_FACE_DETECTED') { STATUS: NO FACE DETECTED }
                  @default { STATUS: STANDBY }
                }
              </span>
            </div>

            @if (lastResult(); as res) {
              @if (res.matchStatus === 'RECORD_MATCHED') {
                <div class="matched-hero">
                  <img [src]="profileImageUrl()" alt="Matched profile" class="matched-avatar" />
                  <div>
                    <div class="welcome-line">Welcome, {{ res.registeredFullName }}</div>
                    <div class="confidence-line">
                      Face Match Confidence: <strong>{{ res.cosineScorePercent | number:'1.0-1' }}%</strong>
                    </div>
                    <div class="disclaimer-note">{{ res.scoreDisclaimer }}</div>
                  </div>
                </div>
              } @else if (res.matchStatus === 'RECORD_UNMATCHED' || res.matchStatus === 'MULTIPLE_FACES_DETECTED') {
                <div class="unmatched-hero">
                  <mat-icon>person_alert</mat-icon>
                  <div>
                    <div class="unknown-title">Unknown Person</div>
                    <div class="unknown-sub">{{ res.recognitionMessage }}</div>
                  </div>
                </div>
              } @else if (res.matchStatus === 'NO_FACE_DETECTED') {
                <div class="neutral-hero">
                  <mat-icon>face_retouching_off</mat-icon>
                  <div>No face detected. Please look at the camera.</div>
                </div>
              } @else {
                <div class="neutral-hero">
                  <mat-icon>blur_on</mat-icon>
                  <div>{{ res.recognitionMessage }}</div>
                </div>
              }

              <div class="metrics-grid">
                <div class="metric-box">
                  <span>Cosine Similarity</span>
                  <strong>{{ res.similarityScore !== null ? (res.similarityScore | number:'1.3-3') : 'N/A' }}</strong>
                </div>
                <div class="metric-box">
                  <span>Processing Latency</span>
                  <strong>{{ res.processingTimeMs }} ms (AI: {{ res.aiProcessingTimeMs }} ms)</strong>
                </div>
                <div class="metric-box">
                  <span>Faces Detected</span>
                  <strong>{{ res.faceCount }}</strong>
                </div>
                <div class="metric-box">
                  <span>Quality Score</span>
                  <strong>{{ res.imageQuality ? ((res.imageQuality.qualityScore * 100) | number:'1.0-0') + '%' : 'N/A' }}</strong>
                </div>
              </div>
            } @else {
              <div class="neutral-hero">
                <mat-icon>sensors</mat-icon>
                <div>Waiting for camera stream...</div>
              </div>
            }
          </mat-card>

          <!-- Voice Feedback Indicator -->
          <mat-card class="card-surface voice-card">
            <div class="voice-row">
              <mat-icon [class.speaking]="voiceService.isSpeaking()">
                {{ settings().voiceEnabled ? (voiceService.isSpeaking() ? 'record_voice_over' : 'volume_up') : 'volume_off' }}
              </mat-icon>
              <div>
                <div class="voice-title">Voice Feedback Indicator</div>
                <div class="voice-sub">
                  {{ voiceService.isSpeaking() ? 'Speaking now...' : voiceService.lastAnnouncement() }}
                </div>
              </div>
            </div>
          </mat-card>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .voice-toolbar {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
    }
    .live-grid {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 980px) {
      .live-grid {
        grid-template-columns: 1fr;
      }
    }
    .video-card {
      padding: 18px !important;
    }
    .video-stage {
      position: relative;
      width: 100%;
      aspect-ratio: 4 / 3;
      background: #020617;
      border-radius: 12px;
      overflow: hidden;
    }
    video, .overlay-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .overlay-canvas {
      pointer-events: none;
    }
    .video-idle-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #cbd5e1;
      background: rgba(15, 23, 42, 0.8);
      text-align: center;
      padding: 20px;
    }
    .video-idle-overlay mat-icon {
      font-size: 52px;
      width: 52px;
      height: 52px;
      margin-bottom: 10px;
    }
    .camera-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 14px;
    }
    .camera-buttons {
      display: flex;
      gap: 10px;
    }
    .interval-chip {
      font-size: 0.84rem;
      color: var(--text-secondary);
      background: var(--neutral-bg);
      padding: 6px 12px;
      border-radius: 999px;
    }
    .status-column {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .status-card {
      padding: 20px !important;
      border-left: 6px solid var(--neutral-slate) !important;
      transition: border-color 0.2s ease, background-color 0.2s ease;
    }
    .status-card.matched {
      border-left-color: var(--match-green) !important;
      background: linear-gradient(180deg, #f0fdf4 0%, #ffffff 45%);
    }
    .status-card.unmatched {
      border-left-color: var(--unmatch-red) !important;
      background: linear-gradient(180deg, #fef2f2 0%, #ffffff 45%);
    }
    .status-card.warning {
      border-left-color: var(--warn-amber) !important;
      background: linear-gradient(180deg, #fffbeb 0%, #ffffff 45%);
    }
    .status-header {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 0.95rem;
      letter-spacing: 0.03em;
      margin-bottom: 16px;
    }
    .status-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--neutral-slate);
    }
    .status-card.matched .status-dot {
      background: var(--match-green);
      box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.2);
    }
    .status-card.unmatched .status-dot {
      background: var(--unmatch-red);
      box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.2);
    }
    .status-card.warning .status-dot {
      background: var(--warn-amber);
    }
    .matched-hero {
      display: flex;
      gap: 16px;
      align-items: center;
      margin-bottom: 16px;
    }
    .matched-avatar {
      width: 78px;
      height: 78px;
      border-radius: 12px;
      object-fit: cover;
      border: 2px solid var(--match-green);
    }
    .welcome-line {
      font-size: 1.25rem;
      font-weight: 700;
      color: #14532d;
    }
    .confidence-line {
      font-size: 0.95rem;
      margin-top: 4px;
      color: #166534;
    }
    .disclaimer-note {
      font-size: 0.75rem;
      color: var(--text-secondary);
      margin-top: 4px;
    }
    .unmatched-hero {
      display: flex;
      gap: 12px;
      align-items: center;
      color: #991b1b;
      margin-bottom: 16px;
    }
    .unmatched-hero mat-icon {
      font-size: 36px;
      width: 36px;
      height: 36px;
    }
    .unknown-title {
      font-size: 1.2rem;
      font-weight: 700;
    }
    .unknown-sub {
      font-size: 0.88rem;
      margin-top: 2px;
    }
    .neutral-hero {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--text-secondary);
      margin-bottom: 16px;
      font-size: 0.95rem;
    }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .metric-box {
      background: var(--neutral-bg);
      border-radius: 8px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.82rem;
    }
    .metric-box span {
      color: var(--text-secondary);
    }
    .voice-card {
      padding: 16px !important;
    }
    .voice-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .voice-row mat-icon.speaking {
      color: var(--match-green);
    }
    .voice-title {
      font-weight: 600;
      font-size: 0.9rem;
    }
    .voice-sub {
      font-size: 0.82rem;
      color: var(--text-secondary);
      margin-top: 2px;
    }
  `]
})
export class LiveRecognitionComponent implements OnInit, AfterViewInit {
  @ViewChild('videoEl') private videoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('overlayCanvas') private canvasRef?: ElementRef<HTMLCanvasElement>;

  private readonly api = inject(FaceRecognitionApiService);
  private readonly settingsService = inject(AppSettingsService);
  readonly voiceService = inject(VoiceFeedbackService);
  private readonly destroyRef = inject(DestroyRef);

  private mediaStream: MediaStream | null = null;
  private captureCanvas: HTMLCanvasElement | null = null;
  private intervalHandle: ReturnType<typeof setInterval> | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private stopRequests$ = new Subject<void>();
  private isRequestInFlight = false;
  private activeSessionId = 0;

  readonly settings = this.settingsService.settings;
  readonly registrationStatus = signal<RegistrationStatus | null>(null);
  readonly registrationChecked = signal(false);
  readonly cameraRunning = signal(false);
  readonly cameraError = signal<string | null>(null);
  readonly lastResult = signal<IdentifyFaceResponse | null>(null);
  private readonly profileImageTimestamp = Date.now();

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopCamera();
      this.resizeObserver?.disconnect();
      this.voiceService.stop();
    });
  }

  ngOnInit(): void {
    this.api
      .getRegistrationStatus()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (s) => {
          this.registrationStatus.set(s);
          this.registrationChecked.set(true);
        },
        error: () => {
          this.registrationChecked.set(true);
        }
      });
  }

  ngAfterViewInit(): void {
    const video = this.videoRef?.nativeElement;
    if (video && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncOverlayDimensions());
      this.resizeObserver.observe(video);
    }
  }

  profileImageUrl(): string {
    return this.api.getProfileImageUrl(this.profileImageTimestamp);
  }

  statusPanelClass(): string {
    const status = this.lastResult()?.matchStatus;
    if (status === 'RECORD_MATCHED') return 'matched';
    if (status === 'RECORD_UNMATCHED' || status === 'MULTIPLE_FACES_DETECTED') return 'unmatched';
    if (status === 'LOW_IMAGE_QUALITY') return 'warning';
    return '';
  }

  toggleVoice(enabled: boolean): void {
    this.settingsService.updateSettings({ voiceEnabled: enabled });
    if (!enabled) {
      this.voiceService.stop();
    }
  }

  testVoice(): void {
    this.voiceService.testVoice(this.registrationStatus()?.fullName ?? 'User');
  }

  async startCamera(): Promise<void> {
    if (this.cameraRunning()) {
      return;
    }
    if (!this.registrationStatus()?.isRegistered) {
      this.cameraError.set(
        'No registered face found yet. Please go to Face Registration and register your face first.'
      );
      return;
    }
    this.cameraError.set(null);
    this.lastResult.set(null);
    this.voiceService.resetCooldown();

    try {
      const stream = await openWebcamStream(this.settingsService.getVideoConstraints());

      this.mediaStream = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          this.stopCamera();
          this.cameraError.set('Camera disconnected. Please reconnect your webcam and click Start Camera.');
        };
      }

      const video = this.videoRef?.nativeElement;
      if (video) {
        await attachStreamToVideo(video, stream);
      }

      this.activeSessionId++;
      this.cameraRunning.set(true);
      this.syncOverlayDimensions();

      const intervalMs = Math.max(250, this.settings().recognitionIntervalMs);
      this.intervalHandle = setInterval(() => this.captureAndRecognize(), intervalMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start webcam.';
      this.cameraError.set(msg);
      this.stopCamera();
    }
  }

  stopCamera(): void {
    this.activeSessionId++;
    this.stopRequests$.next();
    this.isRequestInFlight = false;

    if (this.intervalHandle !== null) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }

    if (this.videoRef?.nativeElement) {
      this.videoRef.nativeElement.srcObject = null;
    }

    this.cameraRunning.set(false);
    this.clearOverlay();
  }

  private captureAndRecognize(): void {
    if (!this.cameraRunning() || this.isRequestInFlight) {
      return;
    }

    const video = this.videoRef?.nativeElement;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }

    if (!this.captureCanvas) {
      this.captureCanvas = document.createElement('canvas');
    }
    this.captureCanvas.width = video.videoWidth;
    this.captureCanvas.height = video.videoHeight;

    const ctx = this.captureCanvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);

    const requestSessionId = this.activeSessionId;
    this.isRequestInFlight = true;

    this.captureCanvas.toBlob(
      (blob) => {
        if (!blob || !this.cameraRunning() || requestSessionId !== this.activeSessionId) {
          this.isRequestInFlight = false;
          return;
        }

        const currentSettings = this.settings();
        this.api
          .identifyFrame({
            frameBlob: blob,
            similarityThreshold: currentSettings.similarityThreshold,
            minFaceSize: currentSettings.minFaceSize,
            qualityThreshold: currentSettings.imageQualityThreshold
          })
          .pipe(
            takeUntil(this.stopRequests$),
            takeUntilDestroyed(this.destroyRef)
          )
          .subscribe({
            next: (res) => {
              this.isRequestInFlight = false;
              if (!this.cameraRunning() || requestSessionId !== this.activeSessionId) {
                return;
              }
              this.lastResult.set(res);
              this.drawBoundingBoxes(res);
              this.voiceService.announceRecognitionResult(res.matchStatus, res.registeredFullName);
            },
            error: (err) => {
              this.isRequestInFlight = false;
              if (!this.cameraRunning() || requestSessionId !== this.activeSessionId) {
                return;
              }
              this.cameraError.set(
                err?.error?.error ?? 'Recognition request failed. Check backend and AI service.'
              );
            }
          });
      },
      'image/jpeg',
      0.85
    );
  }

  private syncOverlayDimensions(): void {
    const video = this.videoRef?.nativeElement;
    const canvas = this.canvasRef?.nativeElement;
    if (!video || !canvas) {
      return;
    }
    const w = video.clientWidth;
    const h = video.clientHeight;
    if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  private clearOverlay(): void {
    const canvas = this.canvasRef?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  private drawBoundingBoxes(res: IdentifyFaceResponse): void {
    this.syncOverlayDimensions();
    const canvas = this.canvasRef?.nativeElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) {
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!res.faceDetected || res.imageWidth <= 0 || res.imageHeight <= 0) {
      return;
    }

    const boxes: BoundingBox[] =
      res.boundingBoxes.length > 0
        ? res.boundingBoxes
        : res.boundingBox
          ? [res.boundingBox]
          : [];

    const scaleX = canvas.width / res.imageWidth;
    const scaleY = canvas.height / res.imageHeight;

    for (const box of boxes) {
      const x = box.x * scaleX;
      const y = box.y * scaleY;
      const w = box.width * scaleX;
      const h = box.height * scaleY;

      let strokeColor = '#dc2626'; // red
      let labelText = 'Unknown Person';

      if (res.matchStatus === 'RECORD_MATCHED' && box.isMatch !== false) {
        strokeColor = '#16a34a';
        labelText = `RECORD MATCHED · ${res.registeredFullName ?? ''}`.trim();
      } else if (res.matchStatus === 'LOW_IMAGE_QUALITY') {
        strokeColor = '#d97706';
        labelText = 'Low Quality';
      } else if (res.matchStatus === 'MULTIPLE_FACES_DETECTED') {
        strokeColor = '#dc2626';
        labelText = 'Ambiguous (Multiple Faces)';
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);

      ctx.font = '600 13px Inter, sans-serif';
      const textWidth = ctx.measureText(labelText).width;
      const labelY = Math.max(24, y);

      ctx.fillStyle = strokeColor;
      ctx.fillRect(x, labelY - 24, textWidth + 16, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(labelText, x + 8, labelY - 7);
    }
  }
}
