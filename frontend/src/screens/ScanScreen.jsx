import { useRef, useState, useEffect } from "react";
import "./ScanScreen.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const STEPS = [
  { label: "이미지 분석 중...", delay: 0 },
  { label: "약품 정보 검색 중...", delay: 1500 },
  { label: "복용법 확인 중...", delay: 3000 },
  { label: "안내 준비 완료!", delay: 4500 },
];

export default function ScanScreen({ onComplete, onCancel }) {
  const fileInputRef = useRef(null);
  const [phase, setPhase] = useState("file"); // file | captured | uploading | error
  const [capturedImage, setCapturedImage] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [cameraWarning, setCameraWarning] = useState("");

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setCapturedImage(ev.target.result);
      setPhase("captured");
    };
    reader.readAsDataURL(file);
  };

  const retake = () => {
    setCapturedImage(null);
    setPhase("file");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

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
      onComplete(data);
    } catch (e) {
      setErrorMsg(`분석에 실패했습니다.\n${e.message}`);
      setPhase("error");
    }
  };

  return (
    <div className="scan-screen screen">

      {/* ── 파일 선택 ── */}
      {phase === "file" && (
  <>
    <header className="scan-header fade-up">
      <span className="scan-badge">촬영 단계</span>
      <h2 className="scan-title">약봉지 사진을<br />선택해주세요</h2>
      <p className="scan-subtitle">글자가 선명하게 보이는 사진을 올려주세요</p>
    </header>

    <div
      className="scan-upload-box fade-up"
      onClick={() => fileInputRef.current?.click()}
    >
      <div className="scan-upload-icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
          <circle cx="12" cy="13" r="4"/>
        </svg>
      </div>
      <div className="scan-upload-text">
        <strong>여기를 눌러 사진 선택</strong>
        <span>또는 사진을 여기로 끌어다 놓으세요</span>
      </div>
      <button className="scan-upload-btn" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>
        사진 불러오기
      </button>
      <span className="scan-upload-format">지원 형식 · JPG · PNG · HEIC</span>
    </div>

    <input
      ref={fileInputRef}
      type="file"
      accept="image/*"
      onChange={handleFileSelect}
      style={{ display: "none" }}
    />

    <div className="scan-tip-card fade-up">
      <div className="scan-tip-title">이렇게 찍으면 잘 돼요</div>
      <div className="scan-steps-row">
        <div className="scan-step-item">
          <div className="scan-step-icon">
            <span className="scan-step-num">1</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="5"/>
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
            </svg>
          </div>
          <div className="scan-step-label">밝은 곳에서</div>
          <div className="scan-step-desc">조명 아래서<br/>촬영하세요</div>
        </div>
        <div className="scan-step-arrow">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
        <div className="scan-step-item">
          <div className="scan-step-icon">
            <span className="scan-step-num">2</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="3" y="3" width="18" height="18" rx="3"/>
              <path d="M3 9h18M9 21V9"/>
            </svg>
          </div>
          <div className="scan-step-label">봉투 전체를</div>
          <div className="scan-step-desc">잘리지 않게<br/>맞춰주세요</div>
        </div>
        <div className="scan-step-arrow">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </div>
        <div className="scan-step-item">
          <div className="scan-step-icon">
            <span className="scan-step-num">3</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </div>
          <div className="scan-step-label">글자가 선명하게</div>
          <div className="scan-step-desc">흔들리지 않게<br/>고정해주세요</div>
        </div>
      </div>
    </div>

    <div className="scan-warn-card fade-up">
      <div className="scan-tip-title">이런 사진은 인식이 어려워요</div>
      <div className="scan-warn-list">
        <div className="scan-warn-item">
          <div className="scan-warn-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/></svg>
          </div>
          <div className="scan-warn-text">
            <strong>사진이 너무 어두운 경우</strong>
            <span>글자를 인식하기 어려워요</span>
          </div>
        </div>
        <div className="scan-warn-item">
          <div className="scan-warn-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 3l18 18M10.5 10.677a2 2 0 0 0 2.823 2.823"/><path d="M7.362 7.561C5.68 8.74 4.279 10.42 3 12c1.889 2.991 5.282 6 9 6 1.55 0 3.043-.523 4.395-1.35M12 6c3.518 0 6.783 2.768 9 6a15.3 15.3 0 0 1-1.773 2.894"/></svg>
          </div>
          <div className="scan-warn-text">
            <strong>글자가 가려지거나 흐린 경우</strong>
            <span>약봉지가 선명하게 나와야 해요</span>
          </div>
        </div>
        <div className="scan-warn-item">
          <div className="scan-warn-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>
          </div>
          <div className="scan-warn-text">
            <strong>봉투 일부만 찍힌 경우</strong>
            <span>봉투 전체가 나오게 찍어주세요</span>
          </div>
        </div>
      </div>
    </div>

    <button className="scan-back-btn" onClick={onCancel}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="15 18 9 12 15 6"/>
      </svg>
      돌아가기
    </button>
  </>
)}

      {/* ── 이미지 확인 ── */}
      {phase === "captured" && (
        <>
          <header className="scan-header fade-up">
            <span className="scan-badge">촬영 확인</span>
            <h2 className="scan-title">이 사진으로 분석할까요?</h2>
            <p className="scan-subtitle">선명하게 나왔다면 분석을 시작하세요</p>
          </header>

          {cameraWarning && (
            <div className="camera-warning-banner">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span>{cameraWarning}</span>
            </div>
          )}

          <div className="scan-preview-wrap fade-up">
            <div className="scan-captured-wrap">
              <img src={capturedImage} alt="선택된 이미지" className="scan-captured" />
            </div>
            <div className="scan-confirm-badge">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              사진 선택 완료
            </div>
          </div>

          <div className="scan-controls">
            <button className="btn-secondary" onClick={retake}>
              다시 선택
            </button>
            <button className="btn-primary" onClick={submit}>
              분석 시작 →
            </button>
          </div>
        </>
      )}

      {/* ── 로딩 ── */}
      {phase === "uploading" && <LoadingView />}

      {/* ── 에러 ── */}
      {phase === "error" && (
        <div className="scan-error">
          <div className="scan-error-card">
            <div className="error-icon">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <h2 className="error-title">인식에 실패했어요</h2>
            <p className="error-desc">{errorMsg}</p>
            <div className="error-actions">
              <button className="btn-primary" onClick={retake}>
                다시 시도하기
              </button>
              <button className="btn-secondary" onClick={onCancel}>
                홈으로
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LoadingView() {
  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timers = STEPS.map((step, i) =>
      setTimeout(() => setStepIndex(i + 1), step.delay)
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const pct = Math.round((stepIndex / STEPS.length) * 100);
    setProgress(pct);
  }, [stepIndex]);

  return (
    <div className="scan-loading">
      <div className="loading-spinner-wrap">
        <div className="loading-ring" />
        <div className="loading-ring-icon">
          <svg viewBox="0 0 24 24">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
            <circle cx="12" cy="13" r="4"/>
          </svg>
        </div>
      </div>

      <h2 className="loading-title">약 정보를 분석하고 있어요</h2>

      <div className="loading-card">
        {STEPS.map((step, i) => {
          const isDone = stepIndex > i + 1;
          const isActive = stepIndex === i + 1;
          return (
            <div
              key={i}
              className={`loading-step ${isDone ? "done" : isActive ? "active" : ""}`}
            >
              <span className="step-check">
                <svg viewBox="0 0 24 24">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </span>
              <span>{step.label}</span>
            </div>
          );
        })}
      </div>

      <div className="loading-progress-wrap">
        <div className="loading-progress-bar-bg">
          <div className="loading-progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <p className="loading-progress-text">{progress}% 완료</p>
      </div>
    </div>
  );
}
