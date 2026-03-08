import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

interface FacebookMediaGridProps {
  urls: string[];
  isDark: boolean;
}

const isVideo = (url: string) => /\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(url);

const MediaItem = ({ url, className, onClick }: { url: string; className?: string; onClick?: () => void }) => {
  if (isVideo(url)) {
    return (
      <video
        src={url}
        controls
        className={className}
        preload="metadata"
        onClick={(e) => { if (onClick) { e.preventDefault(); onClick(); } }}
      />
    );
  }
  return <img src={url} alt="" className={className} loading="lazy" onClick={onClick} />;
};

const FacebookMediaGrid = ({ urls, isDark }: FacebookMediaGridProps) => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const count = urls.length;

  if (count === 0) return null;

  const openLightbox = (i: number) => setLightboxIndex(i);
  const closeLightbox = () => setLightboxIndex(null);
  const goPrev = () => setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : urls.length - 1));
  const goNext = () => setLightboxIndex((prev) => (prev !== null && prev < urls.length - 1 ? prev + 1 : 0));

  const maxVisible = 5;
  const remaining = count - maxVisible;

  const cellClass = "overflow-hidden cursor-pointer rounded-sm";
  const mediaClass = "w-full h-full object-cover transition-transform hover:scale-[1.02]";

  const renderGrid = () => {
    if (count === 1) {
      return (
        <div className={cellClass}>
          <MediaItem url={urls[0]} className={`w-full max-h-[500px] object-cover cursor-pointer`} onClick={() => openLightbox(0)} />
        </div>
      );
    }

    if (count === 2) {
      return (
        <div className="grid grid-cols-2 gap-[2px]">
          {urls.map((url, i) => (
            <div key={i} className={`${cellClass} aspect-[4/5]`}>
              <MediaItem url={url} className={mediaClass} onClick={() => openLightbox(i)} />
            </div>
          ))}
        </div>
      );
    }

    if (count === 3) {
      return (
        <div className="grid grid-cols-2 gap-[2px]" style={{ gridTemplateRows: "1fr 1fr" }}>
          <div className={`${cellClass} row-span-2`}>
            <MediaItem url={urls[0]} className={`${mediaClass} h-full`} onClick={() => openLightbox(0)} />
          </div>
          <div className={`${cellClass}`}>
            <MediaItem url={urls[1]} className={mediaClass} onClick={() => openLightbox(1)} />
          </div>
          <div className={`${cellClass}`}>
            <MediaItem url={urls[2]} className={mediaClass} onClick={() => openLightbox(2)} />
          </div>
        </div>
      );
    }

    if (count === 4) {
      return (
        <div className="grid grid-cols-2 gap-[2px]">
          <div className={`${cellClass} col-span-2 aspect-video`}>
            <MediaItem url={urls[0]} className={mediaClass} onClick={() => openLightbox(0)} />
          </div>
          {urls.slice(1, 4).map((url, i) => (
            <div key={i + 1} className={`${cellClass} ${i === 0 ? "col-span-1" : ""} aspect-square`}>
              <MediaItem url={url} className={mediaClass} onClick={() => openLightbox(i + 1)} />
            </div>
          ))}
        </div>
      );
    }

    // 5+ images: Facebook-style layout
    // Row 1: 2 images side by side (landscape)
    // Row 2: 3 images, last one with +N overlay
    return (
      <div className="grid grid-cols-2 gap-[2px]">
        {/* Row 1: 2 big images */}
        <div className={`${cellClass} aspect-[4/3]`}>
          <MediaItem url={urls[0]} className={mediaClass} onClick={() => openLightbox(0)} />
        </div>
        <div className={`${cellClass} aspect-[4/3]`}>
          <MediaItem url={urls[1]} className={mediaClass} onClick={() => openLightbox(1)} />
        </div>
        {/* Row 2: 3 smaller images */}
        <div className="col-span-2 grid grid-cols-3 gap-[2px]">
          {urls.slice(2, 5).map((url, i) => {
            const isLast = i === 2 && remaining > 0;
            return (
              <div key={i + 2} className={`${cellClass} aspect-square relative`} onClick={() => openLightbox(i + 2)}>
                <MediaItem url={url} className={mediaClass} />
                {isLast && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center cursor-pointer">
                    <span className="text-white text-2xl font-bold">+{remaining}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="rounded-lg overflow-hidden">
        {renderGrid()}
      </div>

      {/* Lightbox */}
      <Dialog open={lightboxIndex !== null} onOpenChange={() => closeLightbox()}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 border-0 bg-black/95 overflow-hidden [&>button]:hidden">
          <div className="relative flex items-center justify-center w-full h-[90vh]">
            {/* Close */}
            <button
              onClick={closeLightbox}
              className="absolute top-3 right-3 z-50 h-9 w-9 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Nav arrows */}
            {urls.length > 1 && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); goPrev(); }}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-50 h-10 w-10 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); goNext(); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-50 h-10 w-10 rounded-full bg-black/50 hover:bg-black/70 flex items-center justify-center text-white transition-colors"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}

            {/* Counter */}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-50 px-3 py-1 rounded-full bg-black/60 text-white text-sm">
              {(lightboxIndex ?? 0) + 1} / {urls.length}
            </div>

            {/* Media */}
            {lightboxIndex !== null && (
              isVideo(urls[lightboxIndex]) ? (
                <video src={urls[lightboxIndex]} controls autoPlay className="max-w-full max-h-full object-contain" />
              ) : (
                <img src={urls[lightboxIndex]} alt="" className="max-w-full max-h-full object-contain" />
              )
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default FacebookMediaGrid;

export default FacebookMediaGrid;
