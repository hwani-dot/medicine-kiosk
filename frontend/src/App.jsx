import { useState, useEffect, useCallback, useRef } from "react";
import HomeScreen from "./screens/HomeScreen";
import ScanScreen from "./screens/ScanScreen";
import ResultScreen from "./screens/ResultScreen";
import DetailScreen from "./screens/DetailScreen";
import "./App.css";

const IDLE_TIMEOUT = 30000;

export default function App() {
  const [screen, setScreen] = useState("home");
  const [scanResult, setScanResult] = useState(null);
  const [selectedMed, setSelectedMed] = useState(null);

  const idleTimerRef = useRef(null);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const goHome = useCallback(() => {
    clearIdleTimer();
    setScreen("home");
    setScanResult(null);
    setSelectedMed(null);
  }, [clearIdleTimer]);

  const startIdleTimer = useCallback(() => {
    clearIdleTimer();

    if (screen === "home" || screen === "scan") return;

    idleTimerRef.current = setTimeout(() => {
      goHome();
    }, IDLE_TIMEOUT);
  }, [screen, goHome, clearIdleTimer]);

  const resetIdleTimer = useCallback(() => {
    startIdleTimer();
  }, [startIdleTimer]);

  useEffect(() => {
    const events = ["touchstart", "click", "keydown", "mousemove"];

    events.forEach((e) => window.addEventListener(e, resetIdleTimer));

    startIdleTimer();

    return () => {
      events.forEach((e) => window.removeEventListener(e, resetIdleTimer));
      clearIdleTimer();
    };
  }, [resetIdleTimer, startIdleTimer, clearIdleTimer]);

  const handleScanComplete = (data) => {
    setScanResult(data);
    setScreen("result");
  };

  const handleSelectMed = (med) => {
    setSelectedMed(med);
    setScreen("detail");
  };

  const handleBack = () => {
    if (screen === "detail") setScreen("result");
    else goHome();
  };

  return (
    <div className="app-root">
      <div className="app-shell">
        <div className="app-inner">
          <ProgressBar screen={screen} />

          {screen === "home" && <HomeScreen onStart={() => setScreen("scan")} />}

          {screen === "scan" && (
            <ScanScreen onComplete={handleScanComplete} onCancel={goHome} />
          )}

          {screen === "result" && (
            <ResultScreen data={scanResult} onSelect={handleSelectMed} onHome={goHome} />
          )}

          {screen === "detail" && (
            <DetailScreen
              med={selectedMed}
              onBack={handleBack}
              onHome={goHome}
              allMeds={scanResult?.drugs || []}
              currentIndex={(scanResult?.drugs || []).findIndex(
                (m) => m.item_name === selectedMed?.item_name
              )}
              onSelectMed={(med) => setSelectedMed(med)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function ProgressBar({ screen }) {
  const steps = ["home", "scan", "result", "detail"];
  const idx = steps.indexOf(screen);

  if (screen === "home") return null;

  return (
    <div className="progress-bar-wrap">
      {["촬영", "확인", "상세보기"].map((label, i) => (
        <div
          key={i}
          className={`progress-step ${i < idx ? "done" : i === idx - 1 ? "active" : ""}`}
        >
          <div className="progress-dot" />
          <span className="progress-label">{label}</span>
        </div>
      ))}
    </div>
  );
}