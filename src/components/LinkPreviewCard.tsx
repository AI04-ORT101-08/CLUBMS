import { useMemo } from "react";
import { ExternalLink } from "lucide-react";

interface LinkInfo {
  type: "youtube" | "spotify" | "applemusic" | "facebook" | "instagram";
  url: string;
  embedUrl: string;
}

const extractLinks = (text: string): LinkInfo[] => {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const matches = text.match(urlRegex);
  if (!matches) return [];

  const seen = new Set<string>();
  const links: LinkInfo[] = [];

  for (const url of matches) {
    if (seen.has(url)) continue;
    seen.add(url);

    // YouTube
    const ytMatch = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    );
    if (ytMatch) {
      links.push({ type: "youtube", url, embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}` });
      continue;
    }

    // Spotify (track, album, playlist, episode)
    const spMatch = url.match(
      /open\.spotify\.com\/(track|album|playlist|episode)\/([a-zA-Z0-9]+)/
    );
    if (spMatch) {
      links.push({ type: "spotify", url, embedUrl: `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}?utm_source=generator&theme=0` });
      continue;
    }

    // Apple Music
    const amMatch = url.match(
      /music\.apple\.com\/([a-z]{2})\/(album|playlist|song|station)\/([^\s?]+)/
    );
    if (amMatch) {
      links.push({ type: "applemusic", url, embedUrl: `https://embed.music.apple.com/${amMatch[1]}/${amMatch[2]}/${amMatch[3]}` });
      continue;
    }

    // Facebook post
    if (url.match(/facebook\.com\/.+\/posts\/|facebook\.com\/photo|fb\.watch/)) {
      links.push({ type: "facebook", url, embedUrl: "" });
      continue;
    }

    // Instagram post/reel
    const igMatch = url.match(/instagram\.com\/(p|reel|tv)\/([a-zA-Z0-9_-]+)/);
    if (igMatch) {
      links.push({ type: "instagram", url, embedUrl: `https://www.instagram.com/${igMatch[1]}/${igMatch[2]}/embed` });
      continue;
    }
  }

  return links;
};

interface LinkPreviewCardProps {
  content: string;
  isDark: boolean;
}

const platformConfig = {
  youtube: { label: "YouTube", color: "bg-red-500", icon: "▶" },
  spotify: { label: "Spotify", color: "bg-green-500", icon: "♫" },
  applemusic: { label: "Apple Music", color: "bg-pink-500", icon: "♪" },
  facebook: { label: "Facebook", color: "bg-blue-500", icon: "f" },
  instagram: { label: "Instagram", color: "bg-gradient-to-r from-purple-500 to-pink-500", icon: "📷" },
};

const LinkPreviewCard = ({ content, isDark }: LinkPreviewCardProps) => {
  const links = useMemo(() => extractLinks(content), [content]);

  if (links.length === 0) return null;

  return (
    <div className="px-3 pb-2 space-y-2">
      {links.map((link, idx) => {
        const config = platformConfig[link.type];

        if (link.type === "youtube") {
          return (
            <div key={idx} className={`rounded-xl overflow-hidden border ${isDark ? "border-gray-700" : "border-gray-200"}`}>
              <div className="aspect-video">
                <iframe
                  src={link.embedUrl}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                  title="YouTube video"
                />
              </div>
            </div>
          );
        }

        if (link.type === "spotify") {
          return (
            <div key={idx} className={`rounded-xl overflow-hidden border ${isDark ? "border-gray-700" : "border-gray-200"}`}>
              <iframe
                src={link.embedUrl}
                className="w-full rounded-xl"
                height="152"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                title="Spotify embed"
              />
            </div>
          );
        }

        if (link.type === "applemusic") {
          return (
            <div key={idx} className={`rounded-xl overflow-hidden border ${isDark ? "border-gray-700" : "border-gray-200"}`}>
              <iframe
                src={link.embedUrl}
                className="w-full rounded-xl"
                height="175"
                allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
                loading="lazy"
                title="Apple Music embed"
              />
            </div>
          );
        }

        if (link.type === "instagram") {
          return (
            <div key={idx} className={`rounded-xl overflow-hidden border ${isDark ? "border-gray-700" : "border-gray-200"}`}>
              <iframe
                src={link.embedUrl}
                className="w-full rounded-xl"
                height="480"
                loading="lazy"
                title="Instagram embed"
              />
            </div>
          );
        }

        // Facebook - just show a styled link card (FB embeds require SDK)
        if (link.type === "facebook") {
          return (
            <a
              key={idx}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
                isDark
                  ? "border-gray-700 bg-gray-800/50 hover:bg-gray-800"
                  : "border-gray-200 bg-gray-50 hover:bg-gray-100"
              }`}
            >
              <div className={`w-10 h-10 rounded-lg ${config.color} flex items-center justify-center text-white font-bold text-lg shrink-0`}>
                {config.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-semibold ${isDark ? "text-gray-200" : "text-gray-800"}`}>
                  {config.label}
                </p>
                <p className={`text-xs truncate ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                  {link.url}
                </p>
              </div>
              <ExternalLink className={`h-4 w-4 shrink-0 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
            </a>
          );
        }

        return null;
      })}
    </div>
  );
};

export { extractLinks };
export default LinkPreviewCard;
