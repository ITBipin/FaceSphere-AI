import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSliderModule } from '@angular/material/slider';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CameraResolutionOption } from '../../models/face-recognition.models';
import { AppSettingsService } from '../../services/app-settings.service';
import { VoiceFeedbackService } from '../../services/voice-feedback.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSliderModule,
    MatSelectModule,
    MatFormFieldModule,
    MatSlideToggleModule,
    MatSnackBarModule
  ],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1>Application Settings</h1>
          <p class="page-subtitle">Configure recognition threshold, webcam quality gates, and voice feedback</p>
        </div>
        <button mat-stroked-button (click)="resetDefaults()">
          <mat-icon>restart_alt</mat-icon>
          Reset to Defaults
        </button>
      </div>

      <div class="settings-grid">
        <mat-card class="card-surface settings-card">
          <h2>Recognition & Quality Thresholds</h2>

          <div class="setting-row">
            <div class="setting-label">
              <span>Face Similarity Threshold</span>
              <strong>{{ settings().similarityThreshold | number:'1.2-2' }}</strong>
            </div>
            <mat-slider min="0.25" max="0.80" step="0.01" discrete>
              <input
                matSliderThumb
                [value]="settings().similarityThreshold"
                (valueChange)="update({ similarityThreshold: $event })"
              />
            </mat-slider>
            <p class="hint">
              Minimum ArcFace cosine similarity required to report RECORD MATCHED. Validate with both genuine and impostor samples; never lower blindly when recognition fails.
            </p>
          </div>

          <div class="setting-row">
            <div class="setting-label">
              <span>Minimum Face Size (px)</span>
              <strong>{{ settings().minFaceSize }} px</strong>
            </div>
            <mat-slider min="40" max="240" step="10" discrete>
              <input
                matSliderThumb
                [value]="settings().minFaceSize"
                (valueChange)="update({ minFaceSize: $event })"
              />
            </mat-slider>
          </div>

          <div class="setting-row">
            <div class="setting-label">
              <span>Image Quality Threshold</span>
              <strong>{{ settings().imageQualityThreshold | number:'1.2-2' }}</strong>
            </div>
            <mat-slider min="0.15" max="0.85" step="0.05" discrete>
              <input
                matSliderThumb
                [value]="settings().imageQualityThreshold"
                (valueChange)="update({ imageQualityThreshold: $event })"
              />
            </mat-slider>
          </div>
        </mat-card>

        <mat-card class="card-surface settings-card">
          <h2>Webcam & Voice Feedback</h2>

          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Camera Resolution</mat-label>
            <mat-select
              [value]="settings().cameraResolution"
              (selectionChange)="update({ cameraResolution: $event.value })"
            >
              @for (res of resolutions; track res) {
                <mat-option [value]="res">{{ res }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <div class="setting-row">
            <div class="setting-label">
              <span>Recognition Interval (ms)</span>
              <strong>{{ settings().recognitionIntervalMs }} ms</strong>
            </div>
            <mat-slider min="300" max="2000" step="50" discrete>
              <input
                matSliderThumb
                [value]="settings().recognitionIntervalMs"
                (valueChange)="update({ recognitionIntervalMs: $event })"
              />
            </mat-slider>
          </div>

          <div class="toggle-row">
            <mat-slide-toggle
              [checked]="settings().voiceEnabled"
              (change)="update({ voiceEnabled: $event.checked })"
              color="primary"
            >
              Enable English Voice Feedback
            </mat-slide-toggle>
            <button mat-stroked-button (click)="voiceService.testVoice()">
              <mat-icon>volume_up</mat-icon>
              Test Voice
            </button>
          </div>

          <div class="setting-row" style="margin-top: 16px;">
            <div class="setting-label">
              <span>Voice Cooldown (seconds)</span>
              <strong>{{ settings().voiceCooldownSeconds }} s</strong>
            </div>
            <mat-slider min="1" max="15" step="1" discrete>
              <input
                matSliderThumb
                [value]="settings().voiceCooldownSeconds"
                (valueChange)="update({ voiceCooldownSeconds: $event })"
              />
            </mat-slider>
          </div>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .settings-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
    }
    @media (max-width: 900px) {
      .settings-grid {
        grid-template-columns: 1fr;
      }
    }
    .settings-card {
      padding: 22px !important;
    }
    .settings-card h2 {
      margin: 0 0 18px;
      font-size: 1.15rem;
    }
    .setting-row {
      margin-bottom: 18px;
    }
    .setting-label {
      display: flex;
      justify-content: space-between;
      font-size: 0.9rem;
      margin-bottom: 4px;
    }
    mat-slider {
      width: 100%;
    }
    .hint {
      margin: 4px 0 0;
      font-size: 0.8rem;
      color: var(--text-secondary);
    }
    .full-width {
      width: 100%;
      margin-bottom: 8px;
    }
    .toggle-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
  `]
})
export class SettingsComponent {
  private readonly settingsService = inject(AppSettingsService);
  readonly voiceService = inject(VoiceFeedbackService);
  private readonly snackBar = inject(MatSnackBar);

  readonly settings = this.settingsService.settings;
  readonly resolutions: CameraResolutionOption[] = ['640x480', '1280x720', '1920x1080'];

  update(partial: Record<string, unknown>): void {
    this.settingsService.updateSettings(partial);
  }

  resetDefaults(): void {
    this.settingsService.resetDefaults();
    this.snackBar.open('Settings restored to recommended defaults.', 'Close', { duration: 3000 });
  }
}
