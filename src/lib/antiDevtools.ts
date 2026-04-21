/**
 * Anti-DevTools protection
 * Detects when DevTools is opened and replaces page content with a warning message.
 * Also blocks common shortcuts (F12, Ctrl+Shift+I/J/C, Ctrl+U).
 */

const WARNING_HTML = `<!doctype html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<title>⚠️ CẢNH BÁO</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    height: 100%;
    width: 100%;
    background: #000;
    color: #ff2d2d;
    font-family: 'Courier New', monospace;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 20px;
  }
  .warn {
    max-width: 900px;
    animation: pulse 1.2s ease-in-out infinite;
  }
  .skull { font-size: clamp(60px, 12vw, 140px); margin-bottom: 20px; }
  h1 {
    font-size: clamp(24px, 5vw, 56px);
    text-transform: uppercase;
    letter-spacing: 2px;
    text-shadow: 0 0 20px #ff2d2d, 0 0 40px #ff2d2d;
    line-height: 1.3;
  }
  p {
    margin-top: 24px;
    font-size: clamp(14px, 2vw, 20px);
    color: #ff6b6b;
    opacity: 0.85;
  }
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.7; transform: scale(0.98); }
  }
</style>
</head>
<body>
  <div class="warn">
    <div class="skull">☠️</div>
    <h1>M TÍNH XEM CÁI ĐÉO GÌ Ở ĐÂY,<br/>CÚT RA NGOÀI</h1>
    <p>// Truy cập trái phép đã bị ghi nhận //</p>
    <p style="margin-top:8px;font-size:12px;opacity:0.5">MyMirai Security System</p>
  </div>
</body>
</html>`;

let triggered = false;

const trigger = () => {
  if (triggered) return;
  triggered = true;
  try {
    document.open();
    document.write(WARNING_HTML);
    document.close();
  } catch {
    document.documentElement.innerHTML = WARNING_HTML;
  }
  // Stop further execution
  setTimeout(() => {
    try { window.location.href = "about:blank"; } catch {}
  }, 5000);
};

export const initAntiDevtools = () => {
  if (typeof window === "undefined") return;
  // Skip in dev mode to allow debugging
  if (import.meta.env.DEV) return;

  // Skip when running inside an iframe (e.g., Lovable preview/editor).
  // outerWidth/innerWidth diff detection gives false positives in iframes
  // because outerWidth refers to the parent browser window.
  try {
    if (window.self !== window.top) return;
  } catch {
    // Cross-origin access throws → definitely in an iframe, skip.
    return;
  }

  // Skip on Lovable preview/staging hosts
  const host = window.location.hostname;
  if (
    host.endsWith(".lovable.app") ||
    host.endsWith(".lovable.dev") ||
    host === "localhost" ||
    host === "127.0.0.1"
  ) {
    return;
  }

  // Block keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    const key = e.key?.toLowerCase();
    if (
      e.key === "F12" ||
      (e.ctrlKey && e.shiftKey && (key === "i" || key === "j" || key === "c")) ||
      (e.metaKey && e.altKey && (key === "i" || key === "j" || key === "c")) ||
      (e.ctrlKey && key === "u")
    ) {
      e.preventDefault();
      e.stopPropagation();
      trigger();
    }
  });

  // Block right click
  window.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  // Detect devtools via window size diff
  const threshold = 160;
  const check = () => {
    const widthDiff = window.outerWidth - window.innerWidth;
    const heightDiff = window.outerHeight - window.innerHeight;
    if (widthDiff > threshold || heightDiff > threshold) {
      trigger();
    }
  };

  setInterval(check, 1000);

  // Detect via debugger timing
  const debuggerCheck = () => {
    const start = performance.now();
    // eslint-disable-next-line no-debugger
    debugger;
    const end = performance.now();
    if (end - start > 100) {
      trigger();
    }
  };
  setInterval(debuggerCheck, 2000);
};