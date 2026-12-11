/**
 * Compress still images in the browser before upload. Animated GIFs, SVGs,
 * videos and audio are intentionally left untouched to avoid damaging media.
 */
export async function optimizeMediaForUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || ['image/gif','image/svg+xml','image/webp'].includes(file.type)) return file;
  if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const maxDimension = 1920;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) { bitmap.close(); return file; }
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
    if (!blob || blob.size >= file.size) return file;
    const stem = file.name.replace(/\.[^.]+$/, '');
    return new File([blob], stem + '.webp', { type: 'image/webp', lastModified: file.lastModified });
  } catch {
    // Unsupported/corrupt formats fall back to the untouched original.
    return file;
  }
}
