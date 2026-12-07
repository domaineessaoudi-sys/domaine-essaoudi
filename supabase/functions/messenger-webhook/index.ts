// Supabase Edge Function (Deno): Meta Messenger Webhook Handler
// Deploy with: supabase functions deploy messenger-webhook --no-verify-jwt

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { decryptToken } from '../_shared/crypto.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const META_VERIFY_TOKEN = Deno.env.get('META_VERIFY_TOKEN') || '';
const META_APP_SECRET = Deno.env.get('META_APP_SECRET') || '';
const TOKEN_ENCRYPTION_KEY = Deno.env.get('TOKEN_ENCRYPTION_KEY') || META_APP_SECRET;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function verifyMetaSignature(rawBody: string, signatureHeader: string | null): Promise<boolean> {
  if (!META_APP_SECRET || !signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }
  const expectedHex = signatureHeader.slice(7).toLowerCase();
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(META_APP_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
  const actualHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i++) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

async function fetchParticipantProfile(psid: string, pageAccessToken: string) {
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(psid)}?fields=first_name,last_name,profile_pic&access_token=${encodeURIComponent(pageAccessToken)}`
    );
    if (!res.ok) return { name: 'Client Facebook', picture: '' };
    const data = await res.json();
    const name = [data.first_name, data.last_name].filter(Boolean).join(' ').trim() || 'Client Facebook';
    return { name, picture: data.profile_pic || '' };
  } catch {
    return { name: 'Client Facebook', picture: '' };
  }
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);

  // 1. Meta Webhook Verification (GET)
  if (req.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');

    if (mode === 'subscribe' && token && token === META_VERIFY_TOKEN) {
      return new Response(challenge || '', { status: 200 });
    }
    return new Response('Forbidden', { status: 403 });
  }

  // 2. Meta Webhook Event Reception (POST)
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-hub-signature-256');
  const isValid = await verifyMetaSignature(rawBody, signature);
  if (!isValid) {
    return new Response('Invalid signature', { status: 403 });
  }

  let body: { object?: string; entry?: Array<{ id: string; messaging?: any[] }> };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return new Response('Bad Request', { status: 400 });
  }

  if (body.object !== 'page' || !Array.isArray(body.entry)) {
    return new Response('EVENT_RECEIVED', { status: 200 });
  }

  for (const entry of body.entry) {
    const pageId = String(entry.id || '');
    if (!pageId || !Array.isArray(entry.messaging)) continue;

    const { data: conn } = await supabase
      .from('facebook_connections')
      .select('id, page_id, page_access_token')
      .eq('page_id', pageId)
      .eq('connection_status', 'connected')
      .maybeSingle();

    if (!conn) continue;

    let plainPageToken = '';
    try {
      plainPageToken = await decryptToken(conn.page_access_token, TOKEN_ENCRYPTION_KEY);
    } catch {
      plainPageToken = conn.page_access_token;
    }

    for (const event of entry.messaging) {
      const senderId = String(event.sender?.id || '');
      const recipientId = String(event.recipient?.id || '');

      // Handle delivery & read receipts
      if (event.delivery?.mids && Array.isArray(event.delivery.mids)) {
        await supabase
          .from('messenger_messages')
          .update({ delivery_status: 'delivered' })
          .in('message_id', event.delivery.mids);
        continue;
      }

      if (event.read?.watermark) {
        const { data: conv } = await supabase
          .from('messenger_conversations')
          .select('id')
          .eq('page_id', pageId)
          .eq('participant_id', senderId)
          .maybeSingle();
        if (conv) {
          await supabase
            .from('messenger_messages')
            .update({ delivery_status: 'read', is_read: true })
            .eq('conversation_id', conv.id)
            .eq('sender_id', pageId)
            .lte('created_at', new Date(event.read.watermark).toISOString());
        }
        continue;
      }

      if (!event.message || event.message.is_echo) continue;

      const messageId = String(event.message.mid || `mid-${Date.now()}`);
      const messageText = String(event.message.text || '');
      const attachments = Array.isArray(event.message.attachments) ? event.message.attachments : [];
      const firstType = attachments[0]?.type;
      const messageType =
        firstType === 'image' || firstType === 'file' || firstType === 'audio' || firstType === 'video'
          ? firstType
          : 'text';
      const previewText = messageText || (attachments.length > 0 ? `[${messageType}]` : '');
      const nowIso = event.timestamp ? new Date(event.timestamp).toISOString() : new Date().toISOString();

      // Upsert conversation
      let { data: existingConv } = await supabase
        .from('messenger_conversations')
        .select('id, unread_count')
        .eq('page_id', pageId)
        .eq('participant_id', senderId)
        .maybeSingle();

      if (!existingConv) {
        const profile = plainPageToken
          ? await fetchParticipantProfile(senderId, plainPageToken)
          : { name: 'Client Facebook', picture: '' };

        const { data: insertedConv } = await supabase
          .from('messenger_conversations')
          .insert({
            connection_id: conn.id,
            page_id: pageId,
            participant_id: senderId,
            participant_name: profile.name,
            profile_picture: profile.picture,
            last_message: previewText,
            last_message_at: nowIso,
            unread_count: 1,
          })
          .select('id, unread_count')
          .single();
        existingConv = insertedConv;
      } else {
        await supabase
          .from('messenger_conversations')
          .update({
            last_message: previewText,
            last_message_at: nowIso,
            unread_count: (existingConv.unread_count || 0) + 1,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingConv.id);
      }

      if (!existingConv) continue;

      // Insert message with deduplication via unique message_id
      await supabase.from('messenger_messages').upsert(
        {
          conversation_id: existingConv.id,
          message_id: messageId,
          sender_id: senderId,
          recipient_id: recipientId,
          message_text: messageText,
          attachments,
          message_type: messageType,
          delivery_status: 'delivered',
          is_read: false,
          created_at: nowIso,
        },
        { onConflict: 'message_id', ignoreDuplicates: true }
      );
    }
  }

  return new Response('EVENT_RECEIVED', { status: 200 });
});
