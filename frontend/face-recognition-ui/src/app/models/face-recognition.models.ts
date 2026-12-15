export interface RegistrationStatus {
  isRegistered: boolean;
  fullName: string | null;
  username: string | null;
  modelName: string | null;
  registeredAt: string | null;
}

export interface RegisteredProfile {
  id: number;
  fullName: string;
  username: string;
  modelName: string;
  profileImageUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface ImageQuality {
  isAcceptable: boolean;
  qualityScore: number;
  blurScore: number;
  brightnessScore: number;
  faceWidth: number;
  faceHeight: number;
  detectionConfidence: number;
  reasons: string[];
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  isMatch: boolean | null;
  label: string | null;
}

export interface RegisterFaceResponse {
  success: boolean;
  message: string;
  profile: RegisteredProfile | null;
  imageQuality: ImageQuality | null;
  boundingBox: BoundingBox | null;
  imageWidth: number;
  imageHeight: number;
  processingTimeMs: number;
}

export interface ResetRegistrationResponse {
  success: boolean;
  message: string;
}

export interface IdentifyFaceResponse {
  faceDetected: boolean;
  faceCount: number;
  matchStatus:
    | 'RECORD_MATCHED'
    | 'RECORD_UNMATCHED'
    | 'NO_FACE_DETECTED'
    | 'LOW_IMAGE_QUALITY'
    | 'MULTIPLE_FACES_DETECTED';
  isMatch: boolean;
  registeredFullName: string | null;
  profileImageUrl: string | null;
  similarityScore: number | null;
  cosineScorePercent: number | null;
  scoreDisclaimer: string;
  thresholdUsed: number;
  boundingBox: BoundingBox | null;
  boundingBoxes: BoundingBox[];
  imageQuality: ImageQuality | null;
  imageWidth: number;
  imageHeight: number;
  processingTimeMs: number;
  aiProcessingTimeMs: number;
  modelName: string;
  recognitionMessage: string;
  livenessNotice: string;
}

export interface RecognitionLogItem {
  id: number;
  recognitionStatus: string;
  similarityScore: number | null;
  processingTimeMs: number;
  createdAt: string;
}

export interface RecognitionHistorySummary {
  totalAttempts: number;
  matchedAttempts: number;
  unmatchedAttempts: number;
  noFaceAttempts: number;
  lastRecognitionAt: string | null;
  logs: RecognitionLogItem[];
}

export interface HealthStatus {
  status: string;
  databaseConnected: boolean;
  aiServiceHealthy: boolean;
  aiModelLoaded: boolean;
  aiModelName: string | null;
  timestampUtc: string;
}

export type CameraResolutionOption = '640x480' | '1280x720' | '1920x1080';

export interface AppSettings {
  similarityThreshold: number;
  cameraResolution: CameraResolutionOption;
  recognitionIntervalMs: number;
  voiceEnabled: boolean;
  voiceCooldownSeconds: number;
  minFaceSize: number;
  imageQualityThreshold: number;
}
