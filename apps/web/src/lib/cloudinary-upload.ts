import { optimizeMediaForUpload } from '@/lib/media-optimization';
export type CloudinarySignedUpload = {
  upload_url: string; api_key: string; timestamp: number; signature: string;
  folder: string; public_id: string; type: string; max_file_size_bytes?: number;
};

export type CloudinaryUploadResult = {
  secure_url: string;
  asset_id: string;
  public_id: string;
  resource_type: string;
  type: string;
  version: number;
};

type CloudinaryErrorPayload = { error?: { message?: string } };

export async function uploadCloudinaryFile(file: File, signed: CloudinarySignedUpload, onProgress?: (percent: number) => void): Promise<CloudinaryUploadResult> {
  file = await optimizeMediaForUpload(file);
  const max = Number(signed.max_file_size_bytes ?? 150 * 1024 * 1024);
  if (file.size > max) throw new Error(`This file exceeds the permitted ${(max / 1024 / 1024).toFixed(0)} MB limit.`);
  const chunkBytes = 20 * 1024 * 1024;
  const uploadId = crypto.randomUUID();
  let result: CloudinaryUploadResult | undefined;
  onProgress?.(0);
  for (let start = 0; start < file.size; start += chunkBytes) {
    const end = Math.min(start + chunkBytes, file.size);
    const form = new FormData();
    form.append('file', file.slice(start, end), file.name);
    form.append('api_key', signed.api_key);
    form.append('timestamp', String(signed.timestamp));
    form.append('signature', signed.signature);
    form.append('folder', signed.folder);
    form.append('public_id', signed.public_id);
    form.append('overwrite', 'false');
    form.append('type', signed.type);
    const response = await fetch(signed.upload_url, {
      method: 'POST', body: form,
      headers: file.size > chunkBytes ? {
        'Content-Range': `bytes ${start}-${end - 1}/${file.size}`,
        'X-Unique-Upload-Id': uploadId,
      } : undefined,
    });
    const payload: unknown = await response.json();
    const errorPayload = payload as CloudinaryErrorPayload;
    if (!response.ok) {
      const message = errorPayload.error?.message ?? 'Cloudinary upload failed.';
      if (file.size > 100 * 1024 * 1024 && /maximum|size|limit|too large/i.test(message)) {
        throw new Error(`Cloudinary rejected this large upload under the connected account's current media quota: ${message}`);
      }
      throw new Error(message);
    }
    result = payload as CloudinaryUploadResult;
    onProgress?.(Math.round((end / file.size) * 100));
  }
  if (!result) throw new Error('Cloudinary returned no upload result.');
  return result;
}
