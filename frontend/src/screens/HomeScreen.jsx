import "./HomeScreen.css";

export default function HomeScreen({ onStart }) {
  return (
    <div className="home-screen screen">
      {/* 상단 로고 + 타이틀 */}
      <div className="home-hero fade-up">
        <div className="home-logo">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <rect width="64" height="64" rx="20" fill="#3d7a4a"/>
            <path d="M32 14C32 14 18 22 18 34C18 41.7 24.3 48 32 48C39.7 48 46 41.7 46 34C46 22 32 14Z" fill="white" opacity="0.9"/>
            <rect x="29" y="26" width="6" height="16" rx="3" fill="#1976D2"/>
            <rect x="24" y="31" width="16" height="6" rx="3" fill="#1976D2"/>
          </svg>
        </div>
        <h1 className="home-title fade-up fade-up-1">복약 도우미</h1>
        <p className="home-subtitle fade-up fade-up-2">
          약봉지를 찍으면<br />복약 정보를 쉽게 알려드립니다
        </p>
      </div>

      {/* 메인 촬영 버튼 */}
      <div className="home-main fade-up fade-up-2">
        <button className="scan-button" onClick={onStart}>
          <div className="scan-button-icon">
            <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
              <circle cx="28" cy="24" r="13" stroke="white" strokeWidth="3"/>
              <circle cx="28" cy="24" r="6" fill="white" opacity="0.8"/>
              <path d="M8 40 C8 36 11 34 14 34 L18 34" stroke="white" strokeWidth="3" strokeLinecap="round"/>
              <path d="M48 40 C48 36 45 34 42 34 L38 34" stroke="white" strokeWidth="3" strokeLinecap="round"/>
              <rect x="12" y="46" width="32" height="3" rx="1.5" fill="white" opacity="0.4"/>
              <rect x="16" y="50" width="24" height="2" rx="1" fill="white" opacity="0.2"/>
            </svg>
          </div>
          <span className="scan-button-text">약봉지 촬영 시작</span>
          <span className="scan-button-sub">카메라로 약봉지를 비춰주세요</span>
        </button>
      </div>

      {/* 제공 기능 4가지 미리보기 */}
      <div className="home-features fade-up fade-up-3">
        <div className="feature-item">
          <span className="feature-icon">🔊</span>
          <span className="feature-label">음성 안내</span>
        </div>
        <div className="feature-divider" />
        <div className="feature-item">
          <span className="feature-icon">📱</span>
          <span className="feature-label">QR 전송</span>
        </div>
        <div className="feature-divider" />
        <div className="feature-item">
          <span className="feature-icon">✉️</span>
          <span className="feature-label">문자 발송</span>
        </div>
        <div className="feature-divider" />
        <div className="feature-item">
          <span className="feature-icon">🖨️</span>
          <span className="feature-label">인쇄</span>
        </div>
      </div>

      <p className="home-notice fade-up fade-up-4">
        앱 설치나 회원가입 없이 바로 사용할 수 있습니다
      </p>
    </div>
  );
}