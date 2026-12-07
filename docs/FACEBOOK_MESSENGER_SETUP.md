# Facebook Messenger Integration — Setup & Configuration Guide

This guide explains how to configure Meta Graph API, Supabase PostgreSQL, and Supabase Edge Functions for the free Facebook Messenger Inbox in Domaine Essaoudi.

---

## 1. Environment Variables

### Vercel / Node.js Backend (`.env` or Vercel Project Settings)
- `META_APP_ID`: Your Meta Developer App ID
- `META_APP_SECRET`: Your Meta App Secret (never expose to frontend)
- `META_VERIFY_TOKEN`: Any strong random string (used for Webhook GET verification)
- `TOKEN_ENCRYPTION_KEY`: 32+ char secret used for AES-256-GCM encryption of Page Access Tokens at rest

### Supabase Edge Function Secrets (`supabase secrets set`)
```bash
supabase secrets set \
  META_APP_SECRET=your_meta_app_secret \
  META_VERIFY_TOKEN=your_custom_verify_token \
  TOKEN_ENCRYPTION_KEY=your_32_char_encryption_secret
```

---

## 2. Database Migration

Run `supabase/migrations/20261207_facebook_messenger.sql` in **Supabase SQL Editor** (or via `supabase db push`).
This creates:
- `facebook_connections` (with AES-256-GCM encrypted `page_access_token`)
- `messenger_conversations`
- `messenger_messages`
- Row Level Security (RLS) policies + indexes + Supabase Realtime publication.

---

## 3. Deploy the Webhook Edge Function

```bash
supabase functions deploy messenger-webhook --no-verify-jwt
```
Your Webhook URL will be:
```
https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/functions/v1/messenger-webhook
```

---

## 4. Meta Developer App Setup

1. Go to [Meta for Developers](https://developers.facebook.com/) → **Create App** → **Business**.
2. Add the **Messenger** product and **Facebook Login** product.
3. Under **Facebook Login → Settings**, add Valid OAuth Redirect URI:
   - `https://domaine-essaoudi.vercel.app/admin`
   - `http://localhost:3000/admin` (for local testing)
4. Under **Messenger → Settings → Webhooks**:
   - **Callback URL**: `https://<YOUR_PROJECT_REF>.supabase.co/functions/v1/messenger-webhook`
   - **Verify Token**: exact value of `META_VERIFY_TOKEN`
   - Click **Verify and Save**.
   - Subscribe to Page fields: `messages`, `messaging_postbacks`, `message_deliveries`, `message_reads`.
5. **Permissions**:
   - **Development Mode** (free, immediate testing with App Admins/Developers/Testers & Test Pages): `pages_show_list`, `pages_messaging`, `pages_manage_metadata`.
   - **Live Mode** (public customers): Submit `pages_messaging` and `pages_manage_metadata` for **Meta App Review** with a screencast showing your Inbox replying to a customer message.

---

## 5. Testing Checklist

1. Open `/admin` → **Messenger** tab → click **Connect Facebook Page**.
2. Authorize with a Meta account that manages your Page and select the Page.
3. Send a message from a Facebook test user to your Page via Messenger.
4. Verify the conversation and message appear in the Inbox within ~4 seconds.
5. Reply from the Inbox → verify the message is delivered to Facebook Messenger and status updates.

---

## 6. Cost & Limits

- **Meta Graph API / Messenger Platform**: Free (standard 24-hour customer service messaging window).
- **Supabase Free Tier**: Up to 500 MB database, 500,000 Edge Function invocations/month, 200 concurrent Realtime connections.
