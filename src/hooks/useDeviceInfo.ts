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
      // Try multiple APIs as fallback
      const apis = [
        {
          url: "https://ipwho.is/",
          parse: (data: any) => ({
            ip: data.ip,
            location: data.success !== false ? [data.city, data.region, data.country].filter(Boolean).join(", ") : "",
          }),
        },
        {
          url: "https://freeipapi.com/api/json",
          parse: (data: any) => ({
            ip: data.ipAddress,
            location: [data.cityName, data.regionName, data.countryName].filter(Boolean).join(", "),
          }),
        },
        {
          url: "https://ip-api.com/json/?fields=query,city,regionName,country",
          parse: (data: any) => ({
            ip: data.query,
            location: [data.city, data.regionName, data.country].filter(Boolean).join(", "),
          }),
        },
        {
          url: "https://api.ipify.org?format=json",
          parse: (data: any) => ({
            ip: data.ip,
            location: "",
          }),
        },
      ];

      for (const api of apis) {
        try {
          const res = await fetch(api.url);
          if (res.ok) {
            const data = await res.json();
            const parsed = api.parse(data);
            setDeviceInfo((prev) => ({
              ...prev,
              ip: parsed.ip || "Không xác định",
              location: parsed.location || "Không xác định",
            }));
            return;
          }
        } catch {
          continue;
        }
      }

      setDeviceInfo((prev) => ({
        ...prev,
        ip: "Không xác định",
        location: "Không xác định",
      }));
    };
    fetchIpInfo();
  }, []);

  return deviceInfo;
}
