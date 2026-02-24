import { useEffect, useState } from "react";

interface DeviceInfo {
  ip: string;
  location: string;
  browser: string;
  deviceType: string;
}

function detectBrowser(): string {
  const ua = navigator.userAgent;
  if (ua.includes("CriOS")) return "Chrome (iOS)";
  if (ua.includes("FxiOS")) return "Firefox (iOS)";
  if (ua.includes("EdgA") || ua.includes("Edg/")) return "Edge";
  if (ua.includes("OPR") || ua.includes("Opera")) return "Opera";
  if (ua.includes("SamsungBrowser")) return "Samsung Internet";
  if (ua.includes("Chrome") && !ua.includes("Edg")) return "Chrome";
  if (ua.includes("Safari") && !ua.includes("Chrome")) return "Safari";
  if (ua.includes("Firefox")) return "Firefox";
  return "Không xác định";
}

function detectDeviceType(): string {
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua)) return "Máy tính bảng";
  if (/Mobile|iPhone|Android.*Mobile/i.test(ua)) return "Điện thoại";
  return "Máy tính";
}

export function useDeviceInfo() {
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>({
    ip: "...",
    location: "...",
    browser: detectBrowser(),
    deviceType: detectDeviceType(),
  });

  useEffect(() => {
    const fetchIpInfo = async () => {
      try {
        const res = await fetch("https://ipapi.co/json/");
        if (res.ok) {
          const data = await res.json();
          setDeviceInfo((prev) => ({
            ...prev,
            ip: data.ip || "Không xác định",
            location: [data.city, data.region, data.country_name]
              .filter(Boolean)
              .join(", ") || "Không xác định",
          }));
        }
      } catch {
        setDeviceInfo((prev) => ({
          ...prev,
          ip: "Không xác định",
          location: "Không xác định",
        }));
      }
    };
    fetchIpInfo();
  }, []);

  return deviceInfo;
}
