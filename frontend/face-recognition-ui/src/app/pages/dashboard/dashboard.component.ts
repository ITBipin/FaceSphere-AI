import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  HealthStatus,
  RecognitionHistorySummary,
  RegistrationStatus
} from '../../models/face-recognition.models';
import { FaceRecognitionApiService } from '../../services/face-recognition-api.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatChipsModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Face Recognition Dashboard</h1>
          <p class="page-subtitle">Single-person biometric registration status, activity summary, and service health</p>
        </div>
        <div class="header-actions">
          <button mat-stroked-button (click)="loadDashboard()" [disabled]="loading()">
            <mat-icon>refresh</mat-icon>
            Refresh
          </button>
          @if (status()?.isRegistered) {
            <a mat-flat-button color="primary" routerLink="/live">
              <mat-icon>videocam</mat-icon>
              Start Live Recognition
            </a>
          } @else {
            <a mat-flat-button color="primary" routerLink="/register">
              <mat-icon>person_add</mat-icon>
              Register Face
            </a>
          }
        </div>
      </div>

      @if (loading()) {
        <div class="loading-box">
          <mat-spinner diameter="36"></mat-spinner>
          <span>Loading system status...</span>
        </div>
      } @else {
        <!-- Service Health Strip -->
        <mat-card class="card-surface health-strip">
          <div class="health-items">
            <div class="health-badge" [class.ok]="health()?.status === 'Healthy'" [class.warn]="health()?.status !== 'Healthy'">
              <mat-icon>{{ health()?.status === 'Healthy' ? 'check_circle' : 'warning' }}</mat-icon>
              <span>API: {{ health() ? health()!.status : 'Unreachable' }}</span>
            </div>
            <div class="health-badge" [class.ok]="health()?.databaseConnected" [class.warn]="!health()?.databaseConnected">
              <mat-icon>storage</mat-icon>
              <span>SQL Server: {{ health()?.databaseConnected ? 'Connected' : 'Disconnected' }}</span>
            </div>
            <div class="health-badge" [class.ok]="health()?.aiModelLoaded" [class.warn]="!health()?.aiModelLoaded">
              <mat-icon>psychology</mat-icon>
              <span>AI Model: {{ health()?.aiModelLoaded ? health()?.aiModelName : 'Not Loaded' }}</span>
            </div>
          </div>
        </mat-card>

        <!-- Primary Grid -->
        <div class="dashboard-grid">
          <!-- Registration Card -->
          <mat-card class="card-surface profile-card">
            <mat-card-header>
              <mat-icon mat-card-avatar class="section-icon">badge</mat-icon>
              <mat-card-title>Registration Status</mat-card-title>
              <mat-card-subtitle>Active single-person identity</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              @if (status()?.isRegistered) {
                <div class="registered-profile">
                  <img
                    [src]="profileImageUrl()"
                    alt="Registered profile face"
                    class="profile-avatar"
                  />
                  <div class="profile-meta">
                    <div class="status-pill registered">REGISTERED</div>
                    <h2>{{ status()?.fullName }}</h2>
                    <p class="meta-line">Username: <code>{{ status()?.username }}</code></p>
                    <p class="meta-line">Model: <code>{{ status()?.modelName }}</code></p>
                    <p class="meta-line">Registered: {{ status()?.registeredAt | date:'medium' }}</p>
                  </div>
                </div>
              } @else {
                <div class="empty-profile">
                  <div class="status-pill unregistered">NOT REGISTERED</div>
                  <p>No face has been registered yet. Complete one-time biometric registration using your laptop webcam.</p>
                  <a mat-flat-button color="primary" routerLink="/register">
                    <mat-icon>camera_alt</mat-icon>
                    Go to Face Registration
                  </a>
                </div>
              }
            </mat-card-content>
            @if (status()?.isRegistered) {
              <mat-card-actions align="end">
                <button mat-button color="warn" (click)="confirmReset()" [disabled]="resetting()">
                  <mat-icon>delete_forever</mat-icon>
                  {{ resetting() ? 'Deleting...' : 'Delete Registration' }}
                </button>
              </mat-card-actions>
            }
          </mat-card>

          <!-- KPI Cards -->
          <div class="kpi-grid">
            <mat-card class="card-surface kpi-card">
              <div class="kpi-label">Total Recognition Attempts</div>
              <div class="kpi-value">{{ history()?.totalAttempts ?? 0 }}</div>
              <mat-icon class="kpi-bg-icon">analytics</mat-icon>
            </mat-card>

            <mat-card class="card-surface kpi-card matched">
              <div class="kpi-label">Successful Matches</div>
              <div class="kpi-value">{{ history()?.matchedAttempts ?? 0 }}</div>
              <mat-icon class="kpi-bg-icon">verified_user</mat-icon>
            </mat-card>

            <mat-card class="card-surface kpi-card unmatched">
              <div class="kpi-label">Unmatched / Rejected</div>
              <div class="kpi-value">{{ history()?.unmatchedAttempts ?? 0 }}</div>
              <mat-icon class="kpi-bg-icon">gpp_bad</mat-icon>
            </mat-card>

            <mat-card class="card-surface kpi-card">
              <div class="kpi-label">Last Recognition Time</div>
              <div class="kpi-value small">
                {{ history()?.lastRecognitionAt ? (history()?.lastRecognitionAt | date:'short') : 'Never' }}
              </div>
              <mat-icon class="kpi-bg-icon">schedule</mat-icon>
            </mat-card>
          </div>
        </div>

        <div class="notice-banner info" style="margin-top: 20px;">
          <mat-icon>info</mat-icon>
          <div>
            <strong>Single-Person Prototype Notice:</strong> Unknown webcam frames are evaluated in memory and never saved to disk or database. This 2D RGB prototype does not provide reliable anti-spoofing against printed photos or phone displays.
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .header-actions {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .loading-box {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 36px;
      justify-content: center;
      color: var(--text-secondary);
    }
    .health-strip {
      padding: 12px 16px !important;
      margin-bottom: 20px;
    }
    .health-items {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
    }
    .health-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.85rem;
      font-weight: 500;
      padding: 6px 12px;
      border-radius: 999px;
      background: var(--neutral-bg);
      color: var(--text-secondary);
    }
    .health-badge.ok {
      background: var(--match-bg);
      color: #14532d;
    }
    .health-badge.warn {
      background: var(--warn-bg);
      color: #78350f;
    }
    .dashboard-grid {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 20px;
    }
    @media (max-width: 920px) {
      .dashboard-grid {
        grid-template-columns: 1fr;
      }
    }
    .section-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      background: #e0f2fe;
      color: #0369a1;
      border-radius: 10px;
    }
    .registered-profile {
      display: flex;
      gap: 20px;
      align-items: center;
      padding-top: 12px;
    }
    .profile-avatar {
      width: 112px;
      height: 112px;
      border-radius: 14px;
      object-fit: cover;
      border: 3px solid var(--match-green);
      background: #e2e8f0;
    }
    .profile-meta h2 {
      margin: 8px 0 6px;
      font-size: 1.35rem;
    }
    .meta-line {
      margin: 3px 0;
      font-size: 0.86rem;
      color: var(--text-secondary);
    }
    .status-pill {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
    }
    .status-pill.registered {
      background: var(--match-bg);
      color: #166534;
    }
    .status-pill.unregistered {
      background: var(--warn-bg);
      color: #92400e;
    }
    .empty-profile {
      padding: 16px 0 8px;
    }
    .empty-profile p {
      color: var(--text-secondary);
      margin: 12px 0 16px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
    }
    .kpi-card {
      position: relative;
      padding: 20px !important;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-height: 126px;
    }
    .kpi-label {
      font-size: 0.84rem;
      font-weight: 500;
      color: var(--text-secondary);
    }
    .kpi-value {
      font-size: 2rem;
      font-weight: 700;
      margin-top: 8px;
      color: var(--text-primary);
    }
    .kpi-value.small {
      font-size: 1.1rem;
      line-height: 1.35;
    }
    .kpi-card.matched .kpi-value {
      color: var(--match-green);
    }
    .kpi-card.unmatched .kpi-value {
      color: var(--unmatch-red);
    }
    .kpi-bg-icon {
      position: absolute;
      right: 12px;
      bottom: 12px;
      font-size: 42px;
      width: 42px;
      height: 42px;
      opacity: 0.09;
    }
  `]
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(FaceRecognitionApiService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly resetting = signal(false);
  readonly status = signal<RegistrationStatus | null>(null);
  readonly history = signal<RecognitionHistorySummary | null>(null);
  readonly health = signal<HealthStatus | null>(null);
  readonly imageVersion = signal(Date.now());

  ngOnInit(): void {
    this.loadDashboard();
  }

  profileImageUrl(): string {
    return this.api.getProfileImageUrl(this.imageVersion());
  }

  loadDashboard(): void {
    this.loading.set(true);
    forkJoin({
      status: this.api.getRegistrationStatus().pipe(catchError(() => of(null))),
      history: this.api.getRecognitionHistory(20).pipe(catchError(() => of(null))),
      health: this.api.getHealth().pipe(catchError(() => of(null)))
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        this.status.set(result.status);
        this.history.set(result.history);
        this.health.set(result.health);
        this.imageVersion.set(Date.now());
        this.loading.set(false);
      });
  }

  confirmReset(): void {
    const ok = window.confirm(
      'Delete your registered profile, face image, and facial embedding permanently?'
    );
    if (!ok) {
      return;
    }

    this.resetting.set(true);
    this.api
      .resetRegistration(true, false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.resetting.set(false);
          this.snackBar.open(res.message, 'Close', { duration: 4000 });
          this.loadDashboard();
        },
        error: (err) => {
          this.resetting.set(false);
          this.snackBar.open(err?.error?.error ?? 'Failed to delete registration.', 'Close', {
            duration: 4500
          });
        }
      });
  }
}
