import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import {
  ImageQuality,
  RegisterFaceResponse,
  RegistrationStatus
} from '../../models/face-recognition.models';
import { AppSettingsService } from '../../services/app-settings.service';
import { FaceRecognitionApiService } from '../../services/face-recognition-api.service';
import { attachStreamToVideo, openWebcamStream } from '../../utils/webcam.helper';

@Component({
  selector: 'app-registration',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatProgressSpinnerModule
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Face Registration</h1>
          <p class="page-subtitle">One-time biometric enrollment for single-person recognition</p>
        </div>
        @if (existingStatus()?.isRegistered) {
          <a mat-flat-button color="primary" routerLink="/live">
            <mat-icon>videocam</mat-icon>
            Go to Live Recognition
          </a>
        }
      </div>

      @if (existingStatus()?.isRegistered && !registrationResult()?.success) {
        <div class="notice-banner warning" style="margin-bottom: 20px;">
          <mat-icon>info</mat-icon>
          <div style="flex: 1;">
            <strong>Single-Person Profile Already Registered:</strong>
            Active profile belongs to <strong>{{ existingStatus()?.fullName }}</strong>. Reset registration first if you want to enroll a different face.
          </div>
          <button mat-stroked-button color="warn" (click)="resetExisting()" [disabled]="submitting()">
            Reset Profile
          </button>
        </div>
      }

      <div class="reg-grid">
        <!-- Left: Camera & Capture -->
        <mat-card class="card-surface camera-card">
          <div class="viewport-wrapper">
            <video
              #videoEl
              autoplay
              playsinline
              muted
              [class.hidden]="capturedPreviewUrl() !== null"
            ></video>
            @if (capturedPreviewUrl()) {
              <img [src]="capturedPreviewUrl()" alt="Captured face preview" class="captured-img" />
            }
            @if (!cameraActive() && !capturedPreviewUrl()) {
              <div class="camera-placeholder">
                <mat-icon>videocam_off</mat-icon>
                <p>Webcam is inactive. Click <strong>Start Webcam</strong> below.</p>
              </div>
            }
          </div>

          @if (cameraError()) {
            <div class="notice-banner error" style="margin-top: 12px;">
              <mat-icon>error</mat-icon>
              <span>{{ cameraError() }}</span>
            </div>
          }

          <div class="camera-controls">
            @if (!cameraActive()) {
              <button mat-flat-button color="primary" (click)="startCamera()">
                <mat-icon>videocam</mat-icon>
                Start Webcam
              </button>
            } @else {
              <button mat-stroked-button color="warn" (click)="stopCamera()">
                <mat-icon>videocam_off</mat-icon>
                Stop Webcam
              </button>
            }

            @if (cameraActive() && !capturedPreviewUrl()) {
              <button mat-flat-button color="accent" (click)="capturePhoto()">
                <mat-icon>photo_camera</mat-icon>
                Capture Photo
              </button>
            }

            @if (capturedPreviewUrl()) {
              <button mat-stroked-button (click)="retakePhoto()">
                <mat-icon>replay</mat-icon>
                Retake Photo
              </button>
            }
          </div>
        </mat-card>

        <!-- Right: Form & Quality Validation -->
        <mat-card class="card-surface form-card">
          <mat-card-title style="margin-bottom: 16px;">Identity Details & Biometric Consent</mat-card-title>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Full Name</mat-label>
            <input matInput [(ngModel)]="fullName" placeholder="e.g., Bipin Kumar" maxlength="150" required />
          </mat-form-field>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Username (optional)</mat-label>
            <input matInput [(ngModel)]="username" placeholder="Auto-generated if left blank" maxlength="100" />
          </mat-form-field>

          <div class="consent-box">
            <mat-checkbox [(ngModel)]="biometricConsentAccepted" color="primary">
              I explicitly consent to storing my reference facial image and 512-D facial embedding locally in SQL Server for single-person recognition. I can delete it anytime.
            </mat-checkbox>
          </div>

          <button
            mat-flat-button
            color="primary"
            class="register-btn"
            [disabled]="!canSubmit() || submitting()"
            (click)="registerFace()"
          >
            @if (submitting()) {
              <mat-spinner diameter="20"></mat-spinner>
              <span>Validating & Generating Embedding...</span>
            } @else {
              <ng-container>
                <mat-icon>how_to_reg</mat-icon>
                <span>Register Face</span>
              </ng-container>
            }
          </button>

          @if (registrationResult(); as res) {
            <div
              class="notice-banner"
              [class.success]="res.success"
              [class.error]="!res.success"
              style="margin-top: 16px;"
            >
              <mat-icon>{{ res.success ? 'check_circle' : 'error' }}</mat-icon>
              <div>
                <strong>{{ res.success ? 'Registration Successful' : 'Registration Rejected' }}</strong>
                <div>{{ res.message }}</div>
                @if (res.success) {
                  <div style="margin-top: 8px;">
                    <a mat-stroked-button color="primary" routerLink="/live">Proceed to Live Recognition</a>
                  </div>
                }
              </div>
            </div>
          }

          @if (errorMessage()) {
            <div class="notice-banner error" style="margin-top: 16px;">
              <mat-icon>error_outline</mat-icon>
              <span>{{ errorMessage() }}</span>
            </div>
          }

          @if (lastQuality(); as q) {
            <div class="quality-panel">
              <h3>Image Quality Validation</h3>
              <div class="quality-grid">
                <div><span>Quality Score:</span> <strong>{{ (q.qualityScore * 100) | number:'1.0-0' }}%</strong></div>
                <div><span>Sharpness (Blur):</span> <strong>{{ q.blurScore | number:'1.1-1' }}</strong></div>
                <div><span>Brightness:</span> <strong>{{ q.brightnessScore | number:'1.1-1' }}</strong></div>
                <div><span>Face Size:</span> <strong>{{ q.faceWidth }}x{{ q.faceHeight }}px</strong></div>
                <div><span>Detector Conf.:</span> <strong>{{ (q.detectionConfidence * 100) | number:'1.0-1' }}%</strong></div>
                <div>
                  <span>Status:</span>
                  <strong [style.color]="q.isAcceptable ? '#16a34a' : '#dc2626'">
                    {{ q.isAcceptable ? 'Acceptable' : 'Rejected' }}
                  </strong>
                </div>
              </div>
              @if (q.reasons.length > 0) {
                <ul class="quality-reasons">
                  @for (reason of q.reasons; track reason) {
                    <li>{{ reason }}</li>
                  }
                </ul>
              }
            </div>
          }
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .reg-grid {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 960px) {
      .reg-grid {
        grid-template-columns: 1fr;
      }
    }
    .camera-card, .form-card {
      padding: 20px !important;
    }
    .viewport-wrapper {
      position: relative;
      width: 100%;
      aspect-ratio: 4 / 3;
      background: #0f172a;
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    video, .captured-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    video.hidden {
      display: none;
    }
    .camera-placeholder {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #cbd5e1;
      text-align: center;
      padding: 16px;
    }
    .camera-placeholder mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: 8px;
      opacity: 0.7;
    }
    .camera-controls {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 16px;
    }
    .full-width {
      width: 100%;
    }
    .consent-box {
      padding: 12px;
      background: var(--neutral-bg);
      border-radius: 10px;
      margin-bottom: 16px;
      font-size: 0.85rem;
    }
    .register-btn {
      width: 100%;
      height: 46px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .quality-panel {
      margin-top: 18px;
      padding: 14px;
      border-radius: 10px;
      background: var(--neutral-bg);
      border: 1px solid var(--border-subtle);
    }
    .quality-panel h3 {
      margin: 0 0 10px;
      font-size: 0.95rem;
    }
    .quality-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px 14px;
      font-size: 0.84rem;
    }
    .quality-grid span {
      color: var(--text-secondary);
    }
    .quality-reasons {
      margin: 10px 0 0;
      padding-left: 18px;
      color: #b91c1c;
      font-size: 0.84rem;
    }
  `]
})
export class RegistrationComponent implements OnInit {
  @ViewChild('videoEl') private videoRef?: ElementRef<HTMLVideoElement>;

  private readonly api = inject(FaceRecognitionApiService);
  private readonly settingsService = inject(AppSettingsService);
  private readonly destroyRef = inject(DestroyRef);

  private mediaStream: MediaStream | null = null;
  private capturedBlob: Blob | null = null;

  fullName = '';
  username = '';
  biometricConsentAccepted = false;

  readonly cameraActive = signal(false);
  readonly cameraError = signal<string | null>(null);
  readonly capturedPreviewUrl = signal<string | null>(null);
  readonly submitting = signal(false);
  readonly registrationResult = signal<RegisterFaceResponse | null>(null);
  readonly lastQuality = signal<ImageQuality | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly existingStatus = signal<RegistrationStatus | null>(null);

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.stopCamera();
      this.revokeCapturedUrl();
    });
  }

  ngOnInit(): void {
    this.loadStatus();
  }

  loadStatus(): void {
    this.api
      .getRegistrationStatus()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (s) => this.existingStatus.set(s),
        error: () => this.existingStatus.set(null)
      });
  }

  async startCamera(): Promise<void> {
    this.cameraError.set(null);

    try {
      const constraints = this.settingsService.getVideoConstraints();
      const stream = await openWebcamStream(constraints);

      this.mediaStream = stream;
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          this.cameraActive.set(false);
          this.cameraError.set('Camera disconnected. Please reconnect your webcam and restart.');
        };
      }

      if (this.videoRef?.nativeElement) {
        await attachStreamToVideo(this.videoRef.nativeElement, stream);
      }
      this.cameraActive.set(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to access webcam.';
      this.cameraError.set(msg);
      this.stopCamera();
    }
  }

  stopCamera(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.videoRef?.nativeElement) {
      this.videoRef.nativeElement.srcObject = null;
    }
    this.cameraActive.set(false);
  }

  capturePhoto(): void {
    const video = this.videoRef?.nativeElement;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      this.cameraError.set('Webcam frame is not ready yet.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          this.cameraError.set('Failed to encode captured frame.');
          return;
        }
        this.revokeCapturedUrl();
        this.capturedBlob = blob;
        this.capturedPreviewUrl.set(URL.createObjectURL(blob));
        this.registrationResult.set(null);
        this.errorMessage.set(null);
      },
      'image/jpeg',
      0.92
    );
  }

  retakePhoto(): void {
    this.revokeCapturedUrl();
    this.capturedBlob = null;
    this.registrationResult.set(null);
    this.lastQuality.set(null);
    this.errorMessage.set(null);
    if (!this.cameraActive()) {
      void this.startCamera();
    }
  }

  canSubmit(): boolean {
    return (
      this.fullName.trim().length >= 2 &&
      this.biometricConsentAccepted &&
      this.capturedBlob !== null &&
      !this.existingStatus()?.isRegistered
    );
  }

  registerFace(): void {
    if (!this.capturedBlob) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.registrationResult.set(null);

    const s = this.settingsService.settings();
    this.api
      .registerFace({
        fullName: this.fullName.trim(),
        username: this.username.trim() || undefined,
        biometricConsentAccepted: this.biometricConsentAccepted,
        imageBlob: this.capturedBlob,
        minFaceSize: s.minFaceSize,
        qualityThreshold: s.imageQualityThreshold
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.registrationResult.set(res);
          this.lastQuality.set(res.imageQuality);
          if (res.success) {
            this.stopCamera();
            this.loadStatus();
          }
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMessage.set(
            err?.error?.error ?? 'Registration failed. Ensure the backend and AI service are running.'
          );
        }
      });
  }

  resetExisting(): void {
    const ok = window.confirm('Delete the existing registered person so you can register again?');
    if (!ok) {
      return;
    }

    this.submitting.set(true);
    this.api
      .resetRegistration(true, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.loadStatus();
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMessage.set(err?.error?.error ?? 'Failed to reset existing registration.');
        }
      });
  }

  private revokeCapturedUrl(): void {
    const current = this.capturedPreviewUrl();
    if (current) {
      URL.revokeObjectURL(current);
      this.capturedPreviewUrl.set(null);
    }
  }
}
