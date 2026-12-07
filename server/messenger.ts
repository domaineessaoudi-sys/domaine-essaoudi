import crypto from 'node:crypto';
import type {
  FacebookConnectionSummary,
  MessengerConversation,
  MessengerMessage,
} from '../src/types';
import { buildSupabaseRestHeaders, sanitizeDatabaseError } from '../src/utils/supabaseSql';
import { getStoredSupabaseConfig } from './runtimeStore';

const GRAPH_VERSION = 'v21.0';
const META_GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export function getMetaConfig() {
  const appId = (process.env.META_APP_ID || '').trim();
  const appSecret = (process.env.META_APP_SECRET || '').trim();
  const verifyToken = (process.env.META_VERIFY_TOKEN || '').trim();
  const encryptionKey = (
    process.env.TOKEN_ENCRYPTION_KEY ||
    process.env.SESSION_SECRET ||
    appSecret ||
    'domaine-essaoudi-messenger-key-2026'
  ).trim();

  return {
    appId,
    appSecret,
    verifyToken,
    encryptionKey,
    oauthConfigured: Boolean(appId && appSecret),
    webhookConfigured: Boolean(appSecret && verifyToken),
  };
}

// ─── AES-256-GCM Token Encryption at Rest ──────────────────────
function deriveAesKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptPageToken(plainText: string): string {
  const { encryptionKey } = getMetaConfig();
  const key = deriveAesKey(encryptionKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64');
}

export function decryptPageToken(cipherBase64: string): string {
  const { encryptionKey } = getMetaConfig();
  const key = deriveAesKey(encryptionKey);
  const buf = Buffer.from(cipherBase64, 'base64');
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const encrypted = buf.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

// ─── Supabase REST Helper ──────────────────────────────────────
async function messengerRest<T>(
  pathWithQuery: string,
  options: { method?: string; body?: unknown; prefer?: string } = {}
): Promise<T> {
  const cfg = getStoredSupabaseConfig();
  if (!cfg.projectUrl || !cfg.serviceRoleKey) {
    throw new Error('Supabase Project URL ou clé secrète (service_role) manquante.');
  }
  const extra: Record<string, string> = {};
  if (options.body !== undefined) extra['Content-Type'] = 'application/json';
  if (options.prefer) extra.Prefer = options.prefer;

  const res = await fetch(`${cfg.projectUrl}/rest/v1/${pathWithQuery}`, {
    method: options.method || 'GET',
    headers: buildSupabaseRestHeaders(cfg.serviceRoleKey, extra),
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(10000),
  });

  const text = await res.text().catch(() => '');
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  if (!res.ok) {
    throw new Error(sanitizeDatabaseError(text || `Supabase HTTP ${res.status}`));
  }
  return parsed as T;
}

// ─── Meta OAuth & Page Connection ──────────────────────────────
export function buildMetaOAuthUrl(redirectUri: string, state: string): string {
  const { appId } = getMetaConfig();
  if (!appId) {
    throw new Error('META_APP_ID non configuré dans les variables environnement.');
  }
  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    state,
    scope: 'pages_show_list,pages_messaging,pages_manage_metadata',
    response_type: 'code',
  });
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
}

export async function exchangeMetaOAuthCode(code: string, redirectUri: string) {
  const { appId, appSecret } = getMetaConfig();
  if (!appId || !appSecret) {
    throw new Error('META_APP_ID et META_APP_SECRET requis.');
  }

  const tokenParams = new URLSearchParams({
    client_id: appId,
    redirect_uri: redirectUri,
    client_secret: appSecret,
    code,
  });
  const tokenRes = await fetch(`${META_GRAPH_BASE}/oauth/access_token?${tokenParams.toString()}`);
  const tokenData = (await tokenRes.json()) as { access_token?: string; error?: { message?: string } };
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error?.message || 'Échec échange OAuth Meta.');
  }

  const pagesRes = await fetch(
    `${META_GRAPH_BASE}/me/accounts?fields=id,name,access_token,picture{url}&access_token=${encodeURIComponent(tokenData.access_token)}`
  );
  const pagesData = (await pagesRes.json()) as {
    data?: Array<{ id: string; name: string; access_token: string; picture?: { data?: { url?: string } } }>;
    error?: { message?: string };
  };
  if (!pagesRes.ok || !Array.isArray(pagesData.data)) {
    throw new Error(pagesData.error?.message || 'Impossible de récupérer vos Pages Facebook.');
  }

  return pagesData.data.map((p) => ({
    id: p.id,
    name: p.name,
    access_token: p.access_token,
    pictureUrl: p.picture?.data?.url || '',
  }));
}

export async function getActiveFacebookConnection(): Promise<FacebookConnectionSummary | null> {
  try {
    const rows = await messengerRest<FacebookConnectionSummary[]>(
      'facebook_connections?select=id,page_id,page_name,connected_at,connection_status&order=connected_at.desc&limit=1'
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  } catch {
    return null;
  }
}

export async function connectFacebookPage(input: {
  pageId: string;
  pageName: string;
  pageAccessToken: string;
}): Promise<FacebookConnectionSummary> {
  // Subscribe the Page to Messenger webhook events
  await fetch(
    `${META_GRAPH_BASE}/${encodeURIComponent(input.pageId)}/subscribed_apps?subscribed_fields=messages,messaging_postbacks,message_deliveries,message_reads&access_token=${encodeURIComponent(input.pageAccessToken)}`,
    { method: 'POST' }
  ).catch(() => {});

  const encrypted = encryptPageToken(input.pageAccessToken);
  const now = new Date().toISOString();

  const saved = await messengerRest<FacebookConnectionSummary[]>(
    'facebook_connections?on_conflict=page_id',
    {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: {
        user_id: 'admin',
        page_id: input.pageId,
        page_name: input.pageName,
        page_access_token: encrypted,
        connected_at: now,
        connection_status: 'connected',
        updated_at: now,
      },
    }
  );
  return saved[0];
}

export async function disconnectFacebookPage(pageId: string): Promise<void> {
  await messengerRest(`facebook_connections?page_id=eq.${encodeURIComponent(pageId)}`, {
    method: 'PATCH',
    body: { connection_status: 'disconnected', updated_at: new Date().toISOString() },
  });
}

// ─── Conversations & Messages ──────────────────────────────────
export async function listMessengerConversations(): Promise<{
  conversations: MessengerConversation[];
  tableMissing?: boolean;
}> {
  try {
    const conversations = await messengerRest<MessengerConversation[]>(
      'messenger_conversations?select=*&order=last_message_at.desc&limit=100'
    );
    return { conversations: Array.isArray(conversations) ? conversations : [] };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/PGRST205|does not exist|42P01|schema cache/i.test(msg)) {
      return { conversations: [], tableMissing: true };
    }
    throw err;
  }
}

export async function listConversationMessages(conversationId: string): Promise<MessengerMessage[]> {
  // Mark unread messages as read when opening the conversation
  await messengerRest(
    `messenger_conversations?id=eq.${encodeURIComponent(conversationId)}`,
    {
      method: 'PATCH',
      body: { unread_count: 0, updated_at: new Date().toISOString() },
    }
  ).catch(() => {});

  await messengerRest(
    `messenger_messages?conversation_id=eq.${encodeURIComponent(conversationId)}&is_read=eq.false`,
    {
      method: 'PATCH',
      body: { is_read: true },
    }
  ).catch(() => {});

  return messengerRest<MessengerMessage[]>(
    `messenger_messages?conversation_id=eq.${encodeURIComponent(conversationId)}&select=*&order=created_at.asc&limit=200`
  );
}

export async function updateConversationNotes(
  conversationId: string,
  notes: string
): Promise<MessengerConversation | null> {
  const rows = await messengerRest<MessengerConversation[]>(
    `messenger_conversations?id=eq.${encodeURIComponent(conversationId)}`,
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: { customer_notes: notes.slice(0, 2000), updated_at: new Date().toISOString() },
    }
  );
  return rows[0] || null;
}

// ─── Send Outgoing Message via Official Meta Send API ──────────
export async function sendMessengerReply(input: {
  conversationId: string;
  text?: string;
  attachmentUrl?: string;
  attachmentType?: 'image' | 'file';
}): Promise<MessengerMessage> {
  const convRows = await messengerRest<MessengerConversation[]>(
    `messenger_conversations?id=eq.${encodeURIComponent(input.conversationId)}&select=*&limit=1`
  );
  const conv = convRows[0];
  if (!conv) {
    throw new Error('Conversation introuvable.');
  }

  const connRows = await messengerRest<Array<{ page_id: string; page_access_token: string; connection_status: string }>>(
    `facebook_connections?id=eq.${encodeURIComponent(conv.connection_id)}&select=page_id,page_access_token,connection_status&limit=1`
  );
  const conn = connRows[0];
  if (!conn || conn.connection_status !== 'connected') {
    throw new Error('Page Facebook déconnectée. Reconnectez votre Page.');
  }

  let plainToken = '';
  try {
    plainToken = decryptPageToken(conn.page_access_token);
  } catch {
    plainToken = conn.page_access_token;
  }

  const messagePayload: Record<string, unknown> = {};
  let messageType: MessengerMessage['message_type'] = 'text';
  const attachments: MessengerMessage['attachments'] = [];

  if (input.attachmentUrl) {
    const type = input.attachmentType === 'image' ? 'image' : 'file';
    messageType = type;
    messagePayload.attachment = {
      type,
      payload: { url: input.attachmentUrl, is_reusable: true },
    };
    attachments.push({ type, payload: { url: input.attachmentUrl } });
  } else {
    messagePayload.text = String(input.text || '').trim();
  }

  const metaRes = await fetch(
    `${META_GRAPH_BASE}/me/messages?access_token=${encodeURIComponent(plainToken)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_type: 'RESPONSE',
        recipient: { id: conv.participant_id },
        message: messagePayload,
      }),
    }
  );
  const metaData = (await metaRes.json()) as {
    message_id?: string;
    error?: { message?: string };
  };
  if (!metaRes.ok || !metaData.message_id) {
    throw new Error(metaData.error?.message || 'Erreur lors de l’envoi via Meta Graph API.');
  }

  const now = new Date().toISOString();
  const inserted = await messengerRest<MessengerMessage[]>('messenger_messages', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      conversation_id: conv.id,
      message_id: metaData.message_id,
      sender_id: conn.page_id,
      recipient_id: conv.participant_id,
      message_text: String(input.text || '').trim(),
      attachments,
      message_type: messageType,
      delivery_status: 'sent',
      is_read: true,
      created_at: now,
    },
  });

  await messengerRest(`messenger_conversations?id=eq.${encodeURIComponent(conv.id)}`, {
    method: 'PATCH',
    body: {
      last_message: String(input.text || '').trim() || `[${messageType}]`,
      last_message_at: now,
      updated_at: now,
    },
  });

  return inserted[0];
}
