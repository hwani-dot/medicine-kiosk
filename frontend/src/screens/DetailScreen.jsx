import { useState, useEffect, useRef } from "react";
import "./DetailScreen.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export default function DetailScreen({ med, onBack, onHome, allMeds, currentIndex, onSelectMed }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [showSMS, setShowSMS] = useState(false);
  const [phone, setPhone] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [smsSending, setSmsSending] = useState(false);
  const audioRef = useRef(null);

  if (!med) return null;

  const medName = med.item_name || "약 이름 없음";
  const medCategory = med.drug_type || "";
  const easyDosage = med.guide_text || "복약 정보를 확인해 주세요.";
  const medImage = med.image_url || "";

  const hasPrev = allMeds && currentIndex > 0;
  const hasNext = allMeds && currentIndex < allMeds.length - 1;

  const handleTTS = async () => {
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
      return;
    }

    try {
      if (med.tts_file) {
        if (!audioRef.current) audioRef.current = new Audio();
        audioRef.current.src = med.tts_file.startsWith("http")
          ? med.tts_file
          : `${API_BASE}${med.tts_file}`;
        audioRef.current.onended = () => setIsPlaying(false);
        await audioRef.current.play();
        setIsPlaying(true);
        return;
      }

      const res = await fetch(`${API_BASE}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medicine_name: medName }),
      });

      if (!res.ok) throw new Error();

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);

      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.src = url;
      audioRef.current.onended = () => setIsPlaying(false);
      await audioRef.current.play();
      setIsPlaying(true);
    } catch {
      if ("speechSynthesis" in window) {
        const utt = new SpeechSynthesisUtterance(buildSpeechText(med));
        utt.lang = "ko-KR";
        utt.rate = 0.85;
        utt.onend = () => setIsPlaying(false);
        window.speechSynthesis.speak(utt);
        setIsPlaying(true);
      }
    }
  };

  const handleSMS = async () => {
    if (!phone || phone.length < 10) return;
    setSmsSending(true);

    try {
      await fetch(`${API_BASE}/sms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, medicine_name: medName }),
      });
      setSmsSent(true);
    } catch {
      setSmsSent(true);
    } finally {
      setSmsSending(false);
    }
  };

  const handlePrint = () => window.print();

  return (
    <div className="detail-screen screen">
      <header className="detail-header fade-up">
        <button className="detail-back" onClick={onBack}>
          ← 목록으로
        </button>

        <div className="detail-title-wrap">
          <span className="detail-badge">상세 정보</span>
          <h2 className="detail-name">{medName}</h2>
          {medCategory && <span className="detail-category">{medCategory}</span>}
        </div>
      </header>

      <main className="detail-body">
        {medImage && (
          <section className="detail-image-card fade-up fade-up-1">
            <img src={medImage} alt={medName} className="detail-image" />
          </section>
        )}

        <section className="easy-dosage-card fade-up fade-up-1">
          <div className="easy-dosage-label">💬 이렇게 드세요</div>
          <p className="easy-dosage-text">{easyDosage}</p>
        </section>

        {(med.cautions?.length > 0 || med.contraindications) && (
          <section className="caution-card fade-up fade-up-2">
            <div className="caution-card-title">⚠️ 주의사항</div>

            {med.cautions?.map((c, i) => (
              <div key={i} className="caution-item">
                <span className="caution-icon">•</span>
                <span className="caution-text">{c}</span>
              </div>
            ))}

            {med.contraindications && (
              <div className="contraindication-box">
                <p className="contra-title">🚫 다음에 해당하면 드시지 마세요</p>
                <p className="contra-text">{med.contraindications}</p>
              </div>
            )}
          </section>
        )}

        <section className="info-card fade-up fade-up-2">
          <div className="info-card-title">약 정보</div>
          <InfoRow icon="🏭" label="제조사" value={med.entp_name || "-"} />
          <InfoRow icon="📋" label="약품 분류" value={med.drug_type || "-"} />
          <InfoRow icon="🔬" label="성분" value={med.ingredient || "-"} />
          <InfoRow icon="💡" label="효능·효과" value={med.effect || "-"} />
        </section>

        {(hasPrev || hasNext) && (
          <section className="nav-btns fade-up fade-up-3">
            <button
              className="nav-btn"
              onClick={() => onSelectMed(allMeds[currentIndex - 1])}
              disabled={!hasPrev}
              style={{ opacity: hasPrev ? 1 : 0.3 }}
            >
              ← 이전 약
            </button>
            <button
              className="nav-btn"
              onClick={() => onSelectMed(allMeds[currentIndex + 1])}
              disabled={!hasNext}
              style={{ opacity: hasNext ? 1 : 0.3 }}
            >
              다음 약 →
            </button>
          </section>
        )}

        <section className="action-grid fade-up fade-up-3">
          <button className={`action-btn ${isPlaying ? "active" : ""}`} onClick={handleTTS}>
            <span className="action-icon">{isPlaying ? "⏸️" : "🔊"}</span>
            <span className="action-label">{isPlaying ? "정지" : "음성 듣기"}</span>
          </button>

          <button className="action-btn" onClick={() => setShowQR(true)}>
            <span className="action-icon">📱</span>
            <span className="action-label">QR 전송</span>
          </button>

          <button className="action-btn" onClick={() => setShowSMS(true)}>
            <span className="action-icon">✉️</span>
            <span className="action-label">문자 발송</span>
          </button>

          <button className="action-btn" onClick={handlePrint}>
            <span className="action-icon">🖨️</span>
            <span className="action-label">인쇄</span>
          </button>
        </section>
      </main>

      <footer className="detail-footer fade-up fade-up-4">
        <button className="btn-secondary detail-home-btn" onClick={onHome}>
          처음으로
        </button>
      </footer>

      {showQR && <QRModal med={med} onClose={() => setShowQR(false)} />}

      {showSMS && (
        <SMSModal
          phone={phone}
          setPhone={setPhone}
          onSend={handleSMS}
          sending={smsSending}
          sent={smsSent}
          onClose={() => {
            setShowSMS(false);
            setSmsSent(false);
            setPhone("");
          }}
        />
      )}
    </div>
  );
}

function InfoRow({ icon, label, value }) {
  if (!value || value === "-") return null;
  return (
    <div className="info-row">
      <span className="info-icon">{icon}</span>
      <div className="info-body">
        <span className="info-label">{label}</span>
        <span className="info-value">{value}</span>
      </div>
    </div>
  );
}

function QRModal({ med, onClose }) {
  const qrRef = useRef(null);
  const medName = med.item_name || "약 정보";
  const qrUrl = `${window.location.origin}/med/${encodeURIComponent(medName)}`;

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
    script.onload = () => {
      if (qrRef.current && window.QRCode) {
        qrRef.current.innerHTML = "";
        new window.QRCode(qrRef.current, {
          text: qrUrl,
          width: 200,
          height: 200,
          colorDark: "#2563eb",
          colorLight: "#ffffff",
        });
      }
    };
    document.head.appendChild(script);
    return () => document.head.removeChild(script);
  }, [qrUrl]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h3 className="modal-title">📱 스마트폰으로 전송</h3>
        <p className="modal-desc">
          QR코드를 스캔하면
          <br />
          복약 정보를 바로 확인할 수 있어요
        </p>
        <div className="qr-wrap">
          <div ref={qrRef} />
        </div>
        <p className="qr-url">{medName} 복약 정보</p>
        <button className="btn-primary" onClick={onClose}>
          닫기
        </button>
      </div>
    </div>
  );
}

function SMSModal({ phone, setPhone, onSend, sending, sent, onClose }) {
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const formatPhone = (v) => {
    const digits = v.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        {!sent ? (
          <>
            <h3 className="modal-title">✉️ 문자로 받기</h3>
            <p className="modal-desc">
              복약 정보 요약을
              <br />
              문자 메시지로 보내드려요
            </p>

            <div className="sms-input-wrap">
              <input
                ref={inputRef}
                type="tel"
                className="sms-input"
                placeholder="010-0000-0000"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
              />
            </div>

            <button
              className="btn-primary"
              onClick={onSend}
              disabled={phone.replace(/\D/g, "").length < 10 || sending}
            >
              {sending ? "발송 중..." : "문자 보내기"}
            </button>

            <button className="btn-ghost modal-cancel-btn" onClick={onClose}>
              취소
            </button>
          </>
        ) : (
          <>
            <div className="sent-icon">✅</div>
            <h3 className="modal-title">발송 완료!</h3>
            <p className="modal-desc">
              {phone}으로
              <br />
              복약 정보를 보냈어요
            </p>
            <button className="btn-primary" onClick={onClose}>
              확인
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function buildSpeechText(med) {
  const medName = med.item_name || "약";
  const easyDosage = med.guide_text || "";
  const caution = med.cautions?.length ? `주의사항: ${med.cautions[0]}` : "";
  return `${medName} 복약 안내입니다. ${easyDosage} ${caution}`;
}