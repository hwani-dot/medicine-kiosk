import { useEffect, useState } from "react";
import "./HomeScreen.css";

export default function HomeScreen({ onStart }) {
  const [mainFontSize, setMainFontSize] = useState(16);

  useEffect(() => {
    document.documentElement.style.setProperty("--home-main-font-size", `${mainFontSize}px`);
    return () => {
      document.documentElement.style.removeProperty("--home-main-font-size");
    };
  }, [mainFontSize]);

  const decreaseFont = () => setMainFontSize((prev) => Math.max(12, prev - 2));
  const increaseFont = () => setMainFontSize((prev) => Math.min(22, prev + 2));

  return (
    <div className="home-screen screen">
      <header className="home-topbar fade-up">
        <div className="topbar-left">
          <span className="topbar-logo" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path
                d="M7 7c2-2 8-2 10 0s2 8 0 10-8 2-10 0-2-8 0-10Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path d="M9.5 9.5h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
          <strong className="topbar-title">복약 안내</strong>
        </div>

        <div className="font-size-actions">
          <button type="button" className="font-btn active" onClick={decreaseFont}>
            <span className="font-btn-small">가</span>
            <span>−</span>
          </button>
          <button type="button" className="font-btn" onClick={increaseFont}>
            <span className="font-btn-large">가</span>
            <span>+</span>
          </button>
        </div>
      </header>

      <main className="home-main">
        <section className="home-page-title-wrap fade-up fade-up-1">
          <h1 className="home-page-title">
            약봉지를 촬영해
            <br />
            복약 정보를 확인하세요
          </h1>
          <p className="home-page-subtitle">약 이름, 복용법, 주의사항을 안내합니다</p>
        </section>

        <button type="button" className="scan-hero-button fade-up fade-up-2" onClick={onStart}>
          <span className="scan-hero-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
              <circle cx="12" cy="13" r="4"/>
            </svg>
          </span>
          <span className="scan-hero-text">
            <strong>약봉지 촬영하기</strong>
            <span>사진으로 복약 정보를 바로 확인하세요</span>
          </span>
          <span className="scan-hero-arrow" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </span>
        </button>

        <section className="home-section fade-up fade-up-3">
          <h3 className="home-section-title">지원 기능</h3>
          <div className="feature-row-grid">
            <div className="feature-tile">
              <span className="feature-tile-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
                </svg>
              </span>
              <strong className="feature-title">음성 안내</strong>
              <span className="feature-desc">소리로 듣기</span>
            </div>

            <div className="feature-tile">
              <span className="feature-tile-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="7" rx="1"/>
                  <rect x="14" y="3" width="7" height="7" rx="1"/>
                  <rect x="3" y="14" width="7" height="7" rx="1"/>
                  <rect x="14" y="14" width="7" height="7" rx="1"/>
                  <rect x="5" y="5" width="3" height="3" fill="currentColor" stroke="none"/>
                  <rect x="16" y="5" width="3" height="3" fill="currentColor" stroke="none"/>
                  <rect x="5" y="16" width="3" height="3" fill="currentColor" stroke="none"/>
                  <rect x="16" y="16" width="3" height="3" fill="currentColor" stroke="none"/>
                </svg>
              </span>
              <strong className="feature-title">QR 공유</strong>
              <span className="feature-desc">스마트폰 저장</span>
            </div>

            <div className="feature-tile">
              <span className="feature-tile-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
              </span>
              <strong className="feature-title">문자 전송</strong>
              <span className="feature-desc">휴대폰으로 전송</span>
            </div>

            <div className="feature-tile">
              <span className="feature-tile-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 6 2 18 2 18 9"/>
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                  <rect x="6" y="14" width="12" height="8"/>
                </svg>
              </span>
              <strong className="feature-title">인쇄</strong>
              <span className="feature-desc">종이로 출력</span>
            </div>
          </div>
        </section>

        <section className="home-section fade-up fade-up-3">
          <h3 className="home-section-title">확인 가능한 정보</h3>
          <div className="info-tags">
            <span className="info-tag">약 이름</span>
            <span className="info-tag">복용법</span>
            <span className="info-tag">주의사항</span>
            <span className="info-tag">보관 방법</span>
            <span className="info-tag">음성 안내</span>
          </div>
        </section>

        <section className="home-section fade-up fade-up-4">
          <h3 className="home-section-title">사용 방법</h3>
          <div className="usage-grid">
            <div className="usage-item">
              <span className="usage-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                  <circle cx="12" cy="13" r="4"/>
                </svg>
              </span>
              <strong>촬영</strong>
              <span>약봉지 찍기</span>
            </div>

            <div className="usage-divider" />

            <div className="usage-item">
              <span className="usage-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </span>
              <strong>확인</strong>
              <span>정보 확인</span>
            </div>

            <div className="usage-divider" />

            <div className="usage-item">
              <span className="usage-icon" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="18" cy="5" r="3"/>
                  <circle cx="6" cy="12" r="3"/>
                  <circle cx="18" cy="19" r="3"/>
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
                </svg>
              </span>
              <strong>공유</strong>
              <span>저장·전달</span>
            </div>
          </div>
        </section>
            <div className="home-footer-notice fade-up fade-up-4">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span>복약 관련 궁금한 점은 담당 약사에게 문의하세요</span>
            </div>
      </main>
    </div>
  );
}
