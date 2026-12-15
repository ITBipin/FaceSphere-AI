import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  HealthStatus,
  IdentifyFaceResponse,
  RecognitionHistorySummary,
  RegisterFaceResponse,
  RegisteredProfile,
  RegistrationStatus,
  ResetRegistrationResponse
} from '../models/face-recognition.models';

@Injectable({ providedIn: 'root' })
export class FaceRecognitionApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private get clientKeyHeaders(): HttpHeaders {
    return new HttpHeaders({
      'X-Client-Key': environment.clientApiKey
    });
  }

  getHealth(): Observable<HealthStatus> {
    return this.http.get<HealthStatus>(`${this.baseUrl}/api/health`);
  }

  getRegistrationStatus(): Observable<RegistrationStatus> {
    return this.http.get<RegistrationStatus>(`${this.baseUrl}/api/registration/status`);
  }

  getRegisteredProfile(): Observable<RegisteredProfile> {
    return this.http.get<RegisteredProfile>(`${this.baseUrl}/api/registration/profile`);
  }

  getProfileImageUrl(cacheBuster?: number): string {
    const suffix = cacheBuster ? `?t=${cacheBuster}` : '';
    return `${this.baseUrl}/api/registration/profile-image${suffix}`;
  }

  registerFace(payload: {
    fullName: string;
    username?: string;
    biometricConsentAccepted: boolean;
    imageBlob: Blob;
    minFaceSize?: number;
    qualityThreshold?: number;
  }): Observable<RegisterFaceResponse> {
    const form = new FormData();
    form.append('FullName', payload.fullName);
    if (payload.username?.trim()) {
      form.append('Username', payload.username.trim());
    }
    form.append('BiometricConsentAccepted', String(payload.biometricConsentAccepted));
    form.append('Image', payload.imageBlob, 'registration.jpg');

    if (payload.minFaceSize !== undefined) {
      form.append('MinFaceSize', String(payload.minFaceSize));
    }
    if (payload.qualityThreshold !== undefined) {
      form.append('QualityThreshold', String(payload.qualityThreshold));
    }

    return this.http.post<RegisterFaceResponse>(`${this.baseUrl}/api/registration/register`, form, {
      headers: this.clientKeyHeaders
    });
  }

  resetRegistration(confirm: boolean, clearLogs = false): Observable<ResetRegistrationResponse> {
    const params = new HttpParams()
      .set('confirm', String(confirm))
      .set('clearLogs', String(clearLogs));

    return this.http.delete<ResetRegistrationResponse>(`${this.baseUrl}/api/registration/reset`, {
      headers: this.clientKeyHeaders,
      params
    });
  }

  identifyFrame(payload: {
    frameBlob: Blob;
    similarityThreshold: number;
    minFaceSize: number;
    qualityThreshold: number;
  }): Observable<IdentifyFaceResponse> {
    const form = new FormData();
    form.append('Frame', payload.frameBlob, 'frame.jpg');
    form.append('SimilarityThreshold', String(payload.similarityThreshold));
    form.append('MinFaceSize', String(payload.minFaceSize));
    form.append('QualityThreshold', String(payload.qualityThreshold));

    return this.http.post<IdentifyFaceResponse>(`${this.baseUrl}/api/recognition/identify`, form);
  }

  getRecognitionHistory(take = 50): Observable<RecognitionHistorySummary> {
    const params = new HttpParams().set('take', String(take));
    return this.http.get<RecognitionHistorySummary>(`${this.baseUrl}/api/recognition/history`, { params });
  }
}
