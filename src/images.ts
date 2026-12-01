const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_INPUT_BYTES = 10 * 1024 * 1024;
const MAX_OUTPUT_CHARS = 1_200_000; // data URL length budget to protect local storage

export type ImageResult = { ok: true; dataUrl: string } | { ok: false; error: string };

function load(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode'));
    };
    img.src = url;
  });
}

/** Validates, downsizes, and encodes an uploaded image for local storage. */
export async function prepareImage(file: File, maxEdge: number): Promise<ImageResult> {
  if (!ACCEPTED.includes(file.type)) {
    return {
      ok: false,
      error: `"${file.name}" is not a supported image. Please use PNG, JPEG, WebP, or GIF.`,
    };
  }
  if (file.size > MAX_INPUT_BYTES) {
    return { ok: false, error: `"${file.name}" is larger than 10 MB. Please choose a smaller image.` };
  }
  let img: HTMLImageElement;
  try {
    img = await load(file);
  } catch {
    return { ok: false, error: `"${file.name}" could not be read as an image. It may be damaged.` };
  }
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { ok: false, error: 'This browser could not process the image.' };
  ctx.drawImage(img, 0, 0, w, h);

  // Try progressively smaller encodings until it fits the storage budget.
  for (const q of [0.85, 0.7, 0.55, 0.4]) {
    const dataUrl = canvas.toDataURL('image/webp', q);
    if (dataUrl.length <= MAX_OUTPUT_CHARS) return { ok: true, dataUrl };
  }
  return {
    ok: false,
    error: `"${file.name}" is too detailed to store on this device. Try a smaller or simpler image.`,
  };
}
