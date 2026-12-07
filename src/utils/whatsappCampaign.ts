import type { ContactMessage, Order } from '../types';

export interface NormalizedWhatsAppContact {
  id: string;
  name: string;
  rawPhone: string;
  phoneDigits: string;
  displayPhone: string;
  valid: boolean;
  source: 'orders' | 'messages';
  city?: string;
}

/**
 * Formats Moroccan and international phone numbers for WhatsApp Click-to-Chat (wa.me).
 * - Converts 06XXXXXXXX -> 2126XXXXXXXX
 * - Converts 07XXXXXXXX -> 2127XXXXXXXX
 * - Converts 05XXXXXXXX -> 2125XXXXXXXX
 * - Converts 00212... -> 212...
 * - Does not add 212 twice
 * - Preserves valid international country codes (10-15 digits)
 */
export function formatMoroccanWhatsAppNumber(raw: string): {
  valid: boolean;
  phoneDigits: string;
  displayPhone: string;
} {
  const cleaned = String(raw || '').replace(/[\s\-().]/g, '');
  if (!cleaned) {
    return { valid: false, phoneDigits: '', displayPhone: '' };
  }

  let digits = cleaned.replace(/^\+/, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  digits = digits.replace(/\D/g, '');

  // Convert local Moroccan 10-digit numbers (06..., 07..., 05...) -> 212...
  if (/^0[567]\d{8}$/.test(digits)) {
    digits = `212${digits.slice(1)}`;
  }

  // Prevent accidental double 212 prefix (e.g. 2122126...)
  if (/^212212[567]\d{8}$/.test(digits)) {
    digits = digits.slice(3);
  }

  const valid = /^\d{10,15}$/.test(digits);
  return {
    valid,
    phoneDigits: digits,
    displayPhone: valid ? `+${digits}` : raw.trim(),
  };
}

/**
 * Extracts, normalizes, and deduplicates customer contacts from orders and contact_messages.
 */
export function dedupeAndNormalizeContacts(
  orders: Order[],
  messages: ContactMessage[]
): NormalizedWhatsAppContact[] {
  const seen = new Set<string>();
  const result: NormalizedWhatsAppContact[] = [];

  for (const ord of orders) {
    const formatted = formatMoroccanWhatsAppNumber(ord.customer_phone);
    const dedupeKey = formatted.phoneDigits || ord.customer_phone.trim();
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({
      id: `ord-${ord.id}`,
      name: (ord.customer_name || 'Client').trim(),
      rawPhone: ord.customer_phone,
      phoneDigits: formatted.phoneDigits,
      displayPhone: formatted.displayPhone,
      valid: formatted.valid,
      source: 'orders',
      city: ord.city || undefined,
    });
  }

  for (const msg of messages) {
    const formatted = formatMoroccanWhatsAppNumber(msg.phone);
    const dedupeKey = formatted.phoneDigits || msg.phone.trim();
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({
      id: `msg-${msg.id}`,
      name: (msg.name || 'Contact').trim(),
      rawPhone: msg.phone,
      phoneDigits: formatted.phoneDigits,
      displayPhone: formatted.displayPhone,
      valid: formatted.valid,
      source: 'messages',
    });
  }

  return result;
}

export function renderWhatsAppMessage(
  template: string,
  contact: { name: string; city?: string }
): string {
  return String(template || '')
    .replace(/\{\{\s*name\s*\}\}/gi, contact.name || 'Client')
    .replace(/\{\{\s*city\s*\}\}/gi, contact.city || '');
}

export function buildWhatsAppClickToChatUrl(phoneDigits: string, message: string): string {
  const safeDigits = String(phoneDigits || '').replace(/\D/g, '');
  return `https://wa.me/${safeDigits}?text=${encodeURIComponent(message)}`;
}
