import { useRef, useState, useCallback, useEffect } from "react";
import "./ScanScreen.css";

// 백엔드 주소 (.env의 VITE_API_URL, 없으면 localhost)
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function ScanScreen({ onComplete, onCancel }) {
  const videoRef = useRef(null);   // 카메라 미리보기 video 요소
  const canvasRef = useRef(null);  // 캡처용 canvas (화면에 안 보임)
  const streamRef = useRef(null);  // 카메라 스트림 (종료 시 사용)
  // phase: preview(카메라 켜짐) → captured(찍힘) → uploading(분석중) → error
  const [phase, setPhase] = useState("preview");
  const [capturedImage, setCapturedImage] = useState(null); // base64 이미지
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    startCamera();
    return () => stopCamera(); // 화면 나갈 때 카메라 끄기
  }, []);

  // 후면 카메라 켜기
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (e) {
      setErrorMsg("카메라를 사용할 수 없습니다.\n파일을 직접 선택해 주세요.");
      setPhase("error");
    }
  };

  // 카메라 끄기
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
    }
  };

  // 셔터 버튼 → canvas에 현재 프레임 캡처
  const capture = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setCapturedImage(dataUrl);
    setPhase("captured");
    stopCamera();
  }, []);

  // 다시 찍기
  const retake = () => {
    setCapturedImage(null);
    setPhase("preview");
    startCamera();
  };

  // 백엔드 /scan API에 이미지 전송
  const submit = async () => {
    setPhase("uploading");
    try {
      const res = await fetch(capturedImage);
      const blob = await res.blob();
      const formData = new FormData();
      formData.append("file", blob, "scan.jpg");

      const response = await fetch(`${API_BASE}/scan`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error(`서버 오류 (${response.status})`);
      const data = await response.json();
      onComplete(data); // 결과를 App.jsx로 전달
    } catch (e) {
      setErrorMsg(`분석에 실패했습니다.\n${e.message}`);
      setPhase("error");
    }
  };

  // 파일 직접 선택 (카메라 없을 때 대체)
  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCapturedImage(ev.target.result);
      setPhase("captured");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="scan-screen screen">
      {/* 카메라 미리보기 / 촬영된 이미지 */}
      {(phase === "preview" || phase === "captured") && (
        <>
          <div className="scan-viewport">
            {phase === "preview" && (
              <video ref={videoRef} autoPlay playsInline muted className="scan-video" />
            )}
            {phase === "captured" && capturedImage && (
              <img src={capturedImage} alt="촬영된 이미지" className="scan-captured" />
            )}

            {/* 약봉지 위치 가이드 박스 */}
            {phase === "preview" && (
              <div className="scan-guide">
                <div className="scan-guide-box">
                  <span className="scan-guide-corner tl" />
                  <span className="scan-guide-corner tr" />
                  <span className="scan-guide-corner bl" />
                  <span className="scan-guide-corner br" />
                  <p className="scan-guide-text">약봉지를 이 안에 맞춰주세요</p>
                </div>
              </div>
            )}

            {phase === "captured" && (
              <div className="scan-confirm-overlay">
                <div className="scan-confirm-badge">✓ 촬영 완료</div>
              </div>
            )}
          </div>

          {/* 화면에 안 보이는 캡처용 canvas */}
          <canvas ref={canvasRef} style={{ display: "none" }} />

          <div className="scan-controls">
            {phase === "preview" && (
              <>
                <button className="btn-ghost" onClick={onCancel}>← 돌아가기</button>
                {/* 셔터 버튼 */}
                <button className="shutter-btn" onClick={capture}>
                  <span className="shutter-inner" />
                </button>
                {/* 파일 선택 대체 버튼 */}
                <label className="btn-ghost file-label">
                  파일 선택
                  <input type="file" accept="image/*" onChange={handleFileSelect} style={{ display: "none" }} />
                </label>
              </>
            )}

            {phase === "captured" && (
              <>
                <button className="btn-secondary" onClick={retake}>다시 찍기</button>
                <button className="btn-primary" onClick={submit} style={{ flex: 2 }}>분석 시작 →</button>
              </>
            )}
          </div>
        </>
      )}

      {/* 분석 중 로딩 화면 */}
      {phase === "uploading" && (
        <div className="scan-loading">
          <div className="loading-animation">
            <div className="loading-ring" />
            <div className="loading-icon">💊</div>
          </div>
          <h2 className="loading-title">약 정보를 분석하고 있어요</h2>
          <div className="loading-steps">
            <LoadingStep label="약봉지 텍스트 인식 중" delay={0} />
            <LoadingStep label="약 이름 확인 중" delay={1500} />
            <LoadingStep label="복약 정보 조회 중" delay={3000} />
          </div>
        </div>
      )}

      {/* 오류 화면 */}
      {phase === "error" && (
        <div className="scan-error">
          <div className="error-icon">⚠️</div>
          <h2 className="error-title">인식에 실패했어요</h2>
          <p className="error-desc">{errorMsg}</p>
          <div className="error-actions">
            <button className="btn-primary" onClick={retake}>다시 시도하기</button>
            <button className="btn-secondary" onClick={onCancel}>홈으로</button>
            <label className="btn-secondary" style={{ cursor: "pointer" }}>
            파일 선택하기
            <input type="file" accept="image/*" onChange={handleFileSelect} style={{ display: "none" }} />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

// 분석 중 단계별로 순서대로 켜지는 로딩 항목
function LoadingStep({ label, delay }) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setActive(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div className={`loading-step ${active ? "active" : ""}`}>
      <span className="step-dot">{active ? "✓" : "·"}</span>
      <span className="step-label">{label}</span>
    </div>
  );
}