import { Injectable, signal } from '@angular/core';
import { AppSettings, CameraResolutionOption } from '../models/face-recognition.models';

const STORAGE_KEY = 'facesphere_mvp_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  similarityThreshold: 0.45,
  cameraResolution: '640x480',
  recognitionIntervalMs: 750,
  voiceEnabled: true,
  voiceCooldownSeconds: 5,
  minFaceSize: 80,
  imageQualityThreshold: 0.4
};

@Injectable({ providedIn: 'root' })
export class AppSettingsService {
  readonly settings = signal<AppSettings>(this.loadFromStorage());

  updateSettings(partial: Partial<AppSettings>): void {
    const next: AppSettings = {
      ...this.settings(),
      ...partial
    };
    this.settings.set(next);
    this.saveToStorage(next);
  }

  resetDefaults(): void {
    this.settings.set({ ...DEFAULT_SETTINGS });
    this.saveToStorage(DEFAULT_SETTINGS);
  }

  getVideoConstraints(resolution: CameraResolutionOption = this.settings().cameraResolution): MediaTrackConstraints {
    switch (resolution) {
      case '1920x1080':
        return { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: 'user' };
      case '1280x720':
        return { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' };
      default:
        return { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' };
    }
  }

  private loadFromStorage(): AppSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_SETTINGS };
      }
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return { ...DEFAULT_SETTINGS, ...parsed };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private saveToStorage(value: AppSettings): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      // Ignore storage errors in restricted browser modes
    }
  }
}
