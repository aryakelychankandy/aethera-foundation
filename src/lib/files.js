import { sha256 } from './sha256.js';

const MAX_DOC_BYTES = 600 * 1024;

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('Could not read that file.'));
    r.readAsDataURL(file);
  });
}

/** Downscale a photo so many of them fit in browser storage. */
export async function readImage(file, maxDim = 900, quality = 0.72) {
  const dataUrl = await readAsDataURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('That image could not be opened.'));
    img.src = dataUrl;
  });
}

/**
 * Turn a chosen file into a proof record { id, type, name, url, digest }.
 * Images are downscaled; PDFs are kept as-is if small enough.
 */
export async function fileToProof(file) {
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf';
  if (!isImage && !isPdf) throw new Error('Proofs must be images or PDFs.');
  let url;
  if (isImage) {
    url = await readImage(file);
  } else {
    if (file.size > MAX_DOC_BYTES) throw new Error('PDFs must be under 600 KB in demo mode.');
    url = await readAsDataURL(file);
  }
  return {
    id: 'pf_' + Math.random().toString(36).slice(2, 9),
    type: isImage ? 'photo' : 'document',
    name: file.name.replace(/\.[^.]+$/, ''),
    caption: '',
    url,
    digest: sha256(url),
  };
}
