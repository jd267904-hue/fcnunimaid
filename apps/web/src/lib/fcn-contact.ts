export function normalizeWhatsAppDigits(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '234' + digits.slice(1);
  return digits;
}

export function normalizeWhatsAppE164(value: string): string | null {
  const digits = normalizeWhatsAppDigits(value);
  return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;
}

export function whatsappChatUrl(phone: string, recipientName?: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  const greeting = recipientName
    ? `Hello ${recipientName}, I'm reaching out to you from the FCN Unimaid app.`
    : "Hello! I'm reaching out to you from the FCN Unimaid app.";
  return `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`;
}

export function optimizeCloudinaryImage(url: string | null | undefined, width: number, squareFace = false): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.hostname.endsWith('cloudinary.com') && url.includes('/image/upload/')) {
      const transform = squareFace
        ? `f_auto,q_auto:good,w_${width},h_${width},c_fill,g_face`
        : `f_auto,q_auto:good,w_${width},c_limit`;
      return url.replace('/image/upload/', `/image/upload/${transform}/`);
    }
  } catch {
    // keep raw url
  }
  return url;
}

export function isVideoMediaUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) || url.includes('/video/upload/');
}

export function safeExternalHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}
