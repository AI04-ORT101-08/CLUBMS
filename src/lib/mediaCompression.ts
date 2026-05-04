const MAX_TARGET_SIZE = 18 * 1024 * 1024; // 18MB
const SMALL_FILE_THRESHOLD = 25 * 1024 * 1024; // 25MB
const MAX_COMPRESSION_PERCENT = 40;

// Polaroid mode: aggressive compression to save storage
const POLAROID_MAX_DIM = 1200;
const POLAROID_QUALITY = 0.7;
const POLAROID_TARGET_SIZE = 500 * 1024; // 500KB

export interface CompressionResult {
  file: File;
  compressed: boolean;
  originalSize: number;
  finalSize: number;
}

export function getMediaType(file: File): 'image' | 'video' | 'unknown' {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  return 'unknown';
}

export function validateAndCalcCompression(fileSize: number): { canCompress: boolean; targetSize: number; compressionPercent: number } {
  if (fileSize <= MAX_TARGET_SIZE) {
    return { canCompress: true, targetSize: fileSize, compressionPercent: 0 };
  }

  const compressionPercent = ((1 - MAX_TARGET_SIZE / fileSize) * 100);
  
  if (compressionPercent > MAX_COMPRESSION_PERCENT) {
    return { canCompress: false, targetSize: MAX_TARGET_SIZE, compressionPercent };
  }

  return { canCompress: true, targetSize: MAX_TARGET_SIZE, compressionPercent };
}

export async function compressImage(file: File, targetSize: number): Promise<File> {
  if (file.size <= targetSize) return file;

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;

      // Scale down if very large
      const maxDim = targetSize <= POLAROID_TARGET_SIZE ? POLAROID_MAX_DIM : 2048;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, width, height);

      // Binary search for best quality
      let lo = 0.1, hi = 0.95, bestBlob: Blob | null = null;
      
      const tryQuality = (quality: number): Promise<Blob> => {
        return new Promise(r => canvas.toBlob(b => r(b!), 'image/jpeg', quality));
      };

      (async () => {
        for (let i = 0; i < 8; i++) {
          const mid = (lo + hi) / 2;
          const blob = await tryQuality(mid);
          if (blob.size <= targetSize) {
            bestBlob = blob;
            lo = mid;
          } else {
            hi = mid;
          }
        }
        if (!bestBlob) bestBlob = await tryQuality(0.1);
        const ext = bestBlob!.size > targetSize ? 'jpg' : 'jpg';
        resolve(new File([bestBlob!], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
      })();
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export async function compressVideo(file: File, targetSize: number, onProgress?: (p: number) => void): Promise<File> {
  if (file.size <= targetSize) return file;

  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    video.onloadedmetadata = async () => {
      const duration = video.duration;
      if (!duration || !isFinite(duration)) {
        reject(new Error('Không thể đọc thời lượng video'));
        return;
      }

      // Calculate target bitrate
      const targetBitsPerSecond = Math.floor((targetSize * 8) / duration * 0.9); // 90% to account for overhead

      const canvas = document.createElement('canvas');
      // Scale down resolution for compression
      let { videoWidth: w, videoHeight: h } = video;
      const maxDim = 1280;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
        // Ensure even dimensions
        w = w % 2 === 0 ? w : w - 1;
        h = h % 2 === 0 ? h : h - 1;
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;

      const stream = canvas.captureStream(30);
      
      // Try to capture audio
      try {
        const audioCtx = new AudioContext();
        const source = audioCtx.createMediaElementSource(video);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        source.connect(audioCtx.destination);
        dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      } catch { /* no audio track or not supported */ }

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: Math.max(targetBitsPerSecond, 500000),
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const ext = 'webm';
        resolve(new File([blob], file.name.replace(/\.[^.]+$/, `.${ext}`), { type: mimeType }));
      };

      recorder.onerror = () => reject(new Error('Lỗi khi nén video'));

      recorder.start(100);
      video.currentTime = 0;
      video.play();

      const drawFrame = () => {
        if (video.ended || video.paused) {
          recorder.stop();
          return;
        }
        ctx.drawImage(video, 0, 0, w, h);
        if (onProgress && duration > 0) {
          onProgress(Math.min(video.currentTime / duration, 1));
        }
        requestAnimationFrame(drawFrame);
      };

      video.onplay = drawFrame;
      video.onended = () => {
        setTimeout(() => recorder.stop(), 200);
      };
    };

    video.onerror = () => reject(new Error('Không thể đọc file video'));
    video.src = URL.createObjectURL(file);
  });
}

export async function compressImageForPolaroid(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;

      if (width > POLAROID_MAX_DIM || height > POLAROID_MAX_DIM) {
        const ratio = Math.min(POLAROID_MAX_DIM / width, POLAROID_MAX_DIM / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) { reject(new Error('Compression failed')); return; }
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
        },
        'image/jpeg',
        blob => {
          // If still too big, try lower quality
        }
      );

      // Use fixed quality approach with fallback
      (async () => {
        let quality = POLAROID_QUALITY;
        let blob: Blob | null = null;
        for (let i = 0; i < 5; i++) {
          blob = await new Promise<Blob>(r => canvas.toBlob(b => r(b!), 'image/jpeg', quality));
          if (blob.size <= POLAROID_TARGET_SIZE) break;
          quality -= 0.1;
        }
        if (!blob) blob = await new Promise<Blob>(r => canvas.toBlob(b => r(b!), 'image/jpeg', 0.3));
        resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
      })();
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export async function processMediaFile(
  file: File,
  onProgress?: (p: number) => void
): Promise<CompressionResult> {
  const type = getMediaType(file);
  
  if (type === 'unknown') {
    throw new Error('Định dạng file không được hỗ trợ. Chỉ chấp nhận ảnh và video.');
  }

  const { canCompress, targetSize, compressionPercent } = validateAndCalcCompression(file.size);

  if (!canCompress) {
    throw new Error(
      `File quá lớn (${(file.size / 1024 / 1024).toFixed(1)}MB). Cần nén ${compressionPercent.toFixed(0)}% (vượt quá giới hạn 40%). Vui lòng chọn file nhỏ hơn 30MB.`
    );
  }

  if (file.size <= MAX_TARGET_SIZE) {
    return { file, compressed: false, originalSize: file.size, finalSize: file.size };
  }

  let compressedFile: File;
  if (type === 'image') {
    compressedFile = await compressImage(file, targetSize);
  } else {
    compressedFile = await compressVideo(file, targetSize, onProgress);
  }

  return {
    file: compressedFile,
    compressed: true,
    originalSize: file.size,
    finalSize: compressedFile.size,
  };
}
