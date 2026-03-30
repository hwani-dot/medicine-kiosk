import "./ResultScreen.css";

const CATEGORY_COLOR = {
  "해열·진통·소염제": { bg: "#FFF3E0", text: "#E65100", icon: "🌡️" },
  "소화제": { bg: "#E8F5E9", text: "#1B5E20", icon: "💊" },
  "항생제": { bg: "#F3E5F5", text: "#4A148C", icon: "🔬" },
  "혈압약": { bg: "#E3F2FD", text: "#0D47A1", icon: "❤️" },
  "당뇨약": { bg: "#E0F2F1", text: "#004D40", icon: "💉" },
  "비타민": { bg: "#FFFDE7", text: "#F57F17", icon: "⭐" },
  default: { bg: "#F5F7FA", text: "#37474F", icon: "💊" },
};

export default function ResultScreen({ data, onSelect, onHome }) {
  if (!data) return null;

  const medicines = data.drugs || [];
  const pharmacyName = data.pharmacy_name || "";
  const dispensingDate = data.dispensing_date || "";
  const patientName = data.patient_name || "";

  return (
    <div className="result-screen screen">
      <header className="result-header fade-up">
        <div className="result-header-top">
          <div className="result-title-wrap">
            <span className="result-badge">인식 완료</span>
            <h2 className="result-title">
              약이 <strong>{medicines.length}가지</strong> 인식됐어요
            </h2>
            <p className="result-subtitle">자세히 볼 약을 터치하세요</p>
          </div>
        </div>

        <div className="result-meta">
          {pharmacyName && <span className="meta-tag">🏥 {pharmacyName}</span>}
          {dispensingDate && <span className="meta-tag">📅 {dispensingDate}</span>}
          {patientName && <span className="meta-tag">👤 {patientName}</span>}
        </div>
      </header>

      <main className="result-main">
        <div className="med-list">
          {medicines.length === 0 && (
            <div className="no-result card fade-up">
              <p className="no-result-text">
                약 정보를 인식하지 못했습니다.
                <br />
                다시 촬영해 주세요.
              </p>
            </div>
          )}

          {medicines.map((med, i) => {
            const style = CATEGORY_COLOR[med.drug_type] || CATEGORY_COLOR.default;

            return (
              <button
                key={i}
                className="med-card fade-up"
                style={{ animationDelay: `${i * 0.07}s` }}
                onClick={() => onSelect(med)}
              >
                <div className="med-icon-wrap" style={{ background: style.bg }}>
                  <span className="med-icon">{style.icon}</span>
                </div>

                <div className="med-info">
                  <div className="med-top-row">
                    {med.drug_type && (
                      <span
                        className="med-category"
                        style={{ background: style.bg, color: style.text }}
                      >
                        {med.drug_type}
                      </span>
                    )}
                  </div>

                  <p className="med-name">{med.item_name}</p>

                  <p className="med-dosage-preview">
                    {med.guide_text || "복용법 확인하기"}
                  </p>
                </div>

                <span className="med-arrow">›</span>
              </button>
            );
          })}
        </div>
      </main>

      <div className="result-footer fade-up">
        <button className="btn-secondary result-home-btn" onClick={onHome}>
          홈으로
        </button>
      </div>
    </div>
  );
}