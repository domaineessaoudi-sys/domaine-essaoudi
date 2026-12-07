import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppClickToChatUrl,
  dedupeAndNormalizeContacts,
  formatMoroccanWhatsAppNumber,
  renderWhatsAppMessage,
} from './whatsappCampaign';
import type { ContactMessage, Order } from '../types';

test('formats Moroccan and international phone numbers for wa.me without double 212', () => {
  assert.deepEqual(formatMoroccanWhatsAppNumber('06 12-34 56 78'), {
    valid: true,
    phoneDigits: '212612345678',
    displayPhone: '+212612345678',
  });
  assert.deepEqual(formatMoroccanWhatsAppNumber('0712345678'), {
    valid: true,
    phoneDigits: '212712345678',
    displayPhone: '+212712345678',
  });
  assert.deepEqual(formatMoroccanWhatsAppNumber('+212 661-458812'), {
    valid: true,
    phoneDigits: '212661458812',
    displayPhone: '+212661458812',
  });
  assert.deepEqual(formatMoroccanWhatsAppNumber('212212612345678'), {
    valid: true,
    phoneDigits: '212612345678',
    displayPhone: '+212612345678',
  });
  assert.deepEqual(formatMoroccanWhatsAppNumber('+33 6 12 34 56 78'), {
    valid: true,
    phoneDigits: '33612345678',
    displayPhone: '+33612345678',
  });
  assert.equal(formatMoroccanWhatsAppNumber('12345').valid, false);
});

test('deduplicates contacts across orders and messages', () => {
  const orders: Order[] = [
    {
      id: '1',
      customer_name: 'Ahmed',
      customer_phone: '0612345678',
      city: 'Casablanca',
      delivery_zone: 'casablanca',
      address: 'Maarif',
      delivery_method: 'delivery',
      delivery_fee_mad: 25,
      subtotal_mad: 200,
      total_mad: 225,
      status: 'pending',
      items: [],
      created_at: '2026-12-01T10:00:00Z',
    },
  ];
  const messages: ContactMessage[] = [
    {
      id: 'm1',
      name: 'Ahmed Duplicate',
      phone: '+212612345678',
      subject: 'Question',
      message: 'Salam',
      status: 'unread',
      created_at: '2026-12-01T11:00:00Z',
    },
    {
      id: 'm2',
      name: 'Fatima',
      phone: '0711223344',
      subject: 'Huile',
      message: 'Info',
      status: 'unread',
      created_at: '2026-12-01T12:00:00Z',
    },
  ];

  const contacts = dedupeAndNormalizeContacts(orders, messages);
  assert.equal(contacts.length, 2);
  assert.equal(contacts[0].name, 'Ahmed');
  assert.equal(contacts[0].phoneDigits, '212612345678');
  assert.equal(contacts[1].name, 'Fatima');
  assert.equal(contacts[1].phoneDigits, '212711223344');
});

test('interpolates {{name}} and builds official wa.me click-to-chat URL', () => {
  const text = renderWhatsAppMessage('Salam {{name}} 👋 Marhba bik!', { name: 'Karim' });
  assert.equal(text, 'Salam Karim 👋 Marhba bik!');
  const url = buildWhatsAppClickToChatUrl('212612345678', text);
  assert.ok(url.startsWith('https://wa.me/212612345678?text='));
  assert.ok(url.includes(encodeURIComponent('Salam Karim')));
});
