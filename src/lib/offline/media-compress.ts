const MAX_TARGET_BYTES = 1024 * 1024; // 1MB client upload budget (PRD 9.3)

export async function compressImageForUpload(file: File): Promise<File> {
  if (typeof document === 'undefined') return file;
  if (file.size <= MAX_TARGET_BYTES && file.type === 'image/jpeg') {
    return file;
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar nota.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.82, 0.68, 0.52];
    for (const quality of qualities) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      );
      if (blob && (blob.size <= MAX_TARGET_BYTES || quality === qualities[qualities.length - 1])) {
        const baseName = file.name.replace(/\.[^.]+$/, '');
        return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
      }
    }
    return file;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
