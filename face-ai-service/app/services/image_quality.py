import cv2
import numpy as np

from app.schemas.recognition_schema import ImageQualityDto


def assess_face_quality(
    image_bgr: np.ndarray,
    bbox_xyxy: tuple[int, int, int, int],
    det_score: float,
    min_face_size: int = 80,
    blur_threshold: float = 45.0,
    quality_threshold: float = 0.40,
    min_brightness: float = 35.0,
    max_brightness: float = 235.0,
) -> ImageQualityDto:
    """Evaluate face crop sharpness, lighting, size, and detector confidence."""
    img_h, img_w = image_bgr.shape[:2]
    x1, y1, x2, y2 = bbox_xyxy

    cx1 = max(0, x1)
    cy1 = max(0, y1)
    cx2 = min(img_w, x2)
    cy2 = min(img_h, y2)

    face_w = max(0, cx2 - cx1)
    face_h = max(0, cy2 - cy1)

    reasons: list[str] = []

    if face_w <= 0 or face_h <= 0:
        return ImageQualityDto(
            is_acceptable=False,
            quality_score=0.0,
            blur_score=0.0,
            brightness_score=0.0,
            face_width=0,
            face_height=0,
            detection_confidence=round(float(det_score), 4),
            reasons=["Face bounding box is outside the frame."],
        )

    face_crop = image_bgr[cy1:cy2, cx1:cx2]
    gray = cv2.cvtColor(face_crop, cv2.COLOR_BGR2GRAY)

    # Normalize crop size slightly before Laplacian so score is less sensitive to resolution
    eval_size = 160
    if min(face_w, face_h) > 0:
        resized_gray = cv2.resize(gray, (eval_size, eval_size), interpolation=cv2.INTER_AREA)
    else:
        resized_gray = gray

    brightness_score = float(np.mean(gray))
    mean_resized = float(np.mean(resized_gray))
    if mean_resized > 10.0:
        norm_gray = np.clip(resized_gray.astype(np.float32) * (128.0 / mean_resized), 0, 255).astype(
            np.uint8
        )
    else:
        norm_gray = resized_gray

    blur_score = float(cv2.Laplacian(norm_gray, cv2.CV_64F).var())

    if face_w < min_face_size or face_h < min_face_size:
        reasons.append(
            f"Face is too small ({face_w}x{face_h}px; minimum {min_face_size}x{min_face_size}px required)."
        )

    if blur_score < blur_threshold:
        reasons.append(
            f"Image is too blurry (sharpness={blur_score:.1f}, minimum={blur_threshold:.1f})."
        )

    if brightness_score < min_brightness:
        reasons.append(
            f"Lighting is too dark (brightness={brightness_score:.1f}, minimum={min_brightness:.1f})."
        )
    elif brightness_score > max_brightness:
        reasons.append(
            f"Lighting is overexposed (brightness={brightness_score:.1f}, maximum={max_brightness:.1f})."
        )

    if det_score < 0.50:
        reasons.append(f"Low face detection confidence ({det_score:.2f}).")

    # Composite quality score in [0, 1]
    size_norm = min(1.0, min(face_w, face_h) / max(1, min_face_size * 1.5))
    blur_norm = min(1.0, blur_score / max(1.0, blur_threshold * 2.5))
    if brightness_score < min_brightness:
        bright_norm = max(0.0, brightness_score / min_brightness)
    elif brightness_score > max_brightness:
        bright_norm = max(0.0, (255.0 - brightness_score) / max(1.0, 255.0 - max_brightness))
    else:
        bright_norm = 1.0
    det_norm = min(1.0, max(0.0, float(det_score)))

    quality_score = round(
        0.35 * blur_norm + 0.25 * size_norm + 0.20 * bright_norm + 0.20 * det_norm,
        4,
    )

    if quality_score < quality_threshold and not reasons:
        reasons.append(
            f"Overall image quality score ({quality_score:.2f}) is below threshold ({quality_threshold:.2f})."
        )

    is_acceptable = len(reasons) == 0 and quality_score >= quality_threshold

    return ImageQualityDto(
        is_acceptable=is_acceptable,
        quality_score=quality_score,
        blur_score=round(blur_score, 2),
        brightness_score=round(brightness_score, 2),
        face_width=face_w,
        face_height=face_h,
        detection_confidence=round(float(det_score), 4),
        reasons=reasons,
    )
