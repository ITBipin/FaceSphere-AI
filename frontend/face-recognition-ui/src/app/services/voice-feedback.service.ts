import { Injectable, inject, signal } from '@angular/core';
import { AppSettingsService } from './app-settings.service';

export type SpokenOutcome = 'MATCHED' | 'UNMATCHED' | 'NONE';

@Injectable({ providedIn: 'root' })
export class VoiceFeedbackService {
  private readonly settingsService = inject(AppSettingsService);

  private lastSpokenOutcome: SpokenOutcome = 'NONE';
  private lastSpokenTimestamp = 0;

  readonly isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  readonly isSpeaking = signal(false);
  readonly lastAnnouncement = signal<string>('Idle');

  announceRecognitionResult(status: string, registeredName?: string | null): void {
    const settings = this.settingsService.settings();
    if (!settings.voiceEnabled || !this.isSupported) {
      return;
    }

    if (status === 'RECORD_MATCHED') {
      const name = registeredName?.trim() || 'User';
      this.speakIfAllowed('MATCHED', `Hello ${name}, your record matched successfully.`);
      return;
    }

    if (status === 'RECORD_UNMATCHED' || status === 'MULTIPLE_FACES_DETECTED') {
      this.speakIfAllowed('UNMATCHED', 'Record unmatched. User not found.');
      return;
    }

    // Reset state on NO_FACE_DETECTED without speaking so returning user gets greeted again
    if (status === 'NO_FACE_DETECTED') {
      this.lastSpokenOutcome = 'NONE';
    }
  }

  testVoice(sampleName = 'User'): void {
    if (!this.isSupported) {
      this.lastAnnouncement.set('SpeechSynthesis API is not supported in this browser.');
      return;
    }
    this.speakNow(`Hello ${sampleName}, voice recognition feedback is active.`);
  }

  stop(): void {
    if (this.isSupported) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking.set(false);
  }

  resetCooldown(): void {
    this.lastSpokenOutcome = 'NONE';
    this.lastSpokenTimestamp = 0;
  }

  private speakIfAllowed(outcome: SpokenOutcome, text: string): void {
    const now = Date.now();
    const cooldownMs = this.settingsService.settings().voiceCooldownSeconds * 1000;

    // Speak only when recognition status changes and cooldown elapsed
    if (outcome === this.lastSpokenOutcome) {
      return;
    }
    if (now - this.lastSpokenTimestamp < cooldownMs) {
      return;
    }

    this.lastSpokenOutcome = outcome;
    this.lastSpokenTimestamp = now;
    this.speakNow(text);
  }

  private speakNow(text: string): void {
    if (!this.isSupported) {
      return;
    }

    // Avoid overlapping speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const englishVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    utterance.onstart = () => {
      this.isSpeaking.set(true);
      this.lastAnnouncement.set(text);
    };
    utterance.onend = () => this.isSpeaking.set(false);
    utterance.onerror = () => this.isSpeaking.set(false);

    window.speechSynthesis.speak(utterance);
  }
}
