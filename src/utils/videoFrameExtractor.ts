/**
 * Extrae un fotograma clave del vídeo como Blob de imagen (JPEG)
 * @param videoBlob Blob del vídeo grabado
 * @param targetTimeSeconds Segundo del que extraer el fotograma (por defecto 2.5s)
 */
export async function extractKeyFrameFromVideo(
  videoBlob: Blob,
  targetTimeSeconds: number = 2.5
): Promise<{ blob: Blob; previewUrl: string } | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    const videoUrl = URL.createObjectURL(videoBlob);
    video.src = videoUrl;
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;

    // Timeout de seguridad en caso de fallo del elemento video
    const timeout = setTimeout(() => {
      URL.revokeObjectURL(videoUrl);
      resolve(null);
    }, 5000);

    video.onloadedmetadata = () => {
      // Tomar a los ~2.5s o a la mitad del clip si dura menos
      const seekTime = Math.min(targetTimeSeconds, Math.max(0.5, video.duration / 2));
      video.currentTime = seekTime;
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          clearTimeout(timeout);
          URL.revokeObjectURL(videoUrl);
          resolve(null);
          return;
        }

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            clearTimeout(timeout);
            URL.revokeObjectURL(videoUrl);
            if (blob) {
              resolve({
                blob,
                previewUrl: URL.createObjectURL(blob)
              });
            } else {
              resolve(null);
            }
          },
          'image/jpeg',
          0.85
        );
      } catch (err) {
        console.warn('Error al renderizar frame en canvas:', err);
        clearTimeout(timeout);
        URL.revokeObjectURL(videoUrl);
        resolve(null);
      }
    };

    video.onerror = () => {
      clearTimeout(timeout);
      URL.revokeObjectURL(videoUrl);
      resolve(null);
    };
  });
}
