-- Domaine Essaoudi — Facebook Messenger Integration Schema
-- Run this migration in Supabase SQL Editor or via `supabase db push`

-- 1. Facebook Page Connections
CREATE TABLE IF NOT EXISTS public.facebook_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL DEFAULT 'admin',
  page_id TEXT NOT NULL UNIQUE,
  page_name TEXT NOT NULL,
  page_access_token TEXT NOT NULL, -- AES-256-GCM encrypted at rest
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  connection_status TEXT NOT NULL DEFAULT 'connected' CHECK (connection_status IN ('connected', 'disconnected', 'error')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Messenger Conversations
CREATE TABLE IF NOT EXISTS public.messenger_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES public.facebook_connections(id) ON DELETE CASCADE,
  page_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  participant_name TEXT NOT NULL DEFAULT 'Facebook User',
  profile_picture TEXT DEFAULT '',
  last_message TEXT DEFAULT '',
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unread_count INTEGER NOT NULL DEFAULT 0,
  customer_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_messenger_conv_page_participant UNIQUE (page_id, participant_id)
);

-- 3. Messenger Messages
CREATE TABLE IF NOT EXISTS public.messenger_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.messenger_conversations(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL UNIQUE,
  sender_id TEXT NOT NULL,
  recipient_id TEXT NOT NULL,
  message_text TEXT DEFAULT '',
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'file', 'audio', 'video', 'fallback')),
  delivery_status TEXT NOT NULL DEFAULT 'sent' CHECK (delivery_status IN ('sending', 'sent', 'delivered', 'read', 'failed')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast inbox queries
CREATE INDEX IF NOT EXISTS idx_fb_connections_user ON public.facebook_connections (user_id);
CREATE INDEX IF NOT EXISTS idx_messenger_conv_last_msg ON public.messenger_conversations (last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_messenger_conv_unread ON public.messenger_conversations (unread_count) WHERE unread_count > 0;
CREATE INDEX IF NOT EXISTS idx_messenger_msg_conv_created ON public.messenger_messages (conversation_id, created_at ASC);

-- Row Level Security (RLS)
ALTER TABLE public.facebook_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messenger_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messenger_messages ENABLE ROW LEVEL SECURITY;

-- Service role has full access (used by backend & Edge Functions)
GRANT ALL ON TABLE public.facebook_connections, public.messenger_conversations, public.messenger_messages TO service_role;

-- Authenticated users can only access their own connections & conversations
DROP POLICY IF EXISTS "Users manage own facebook_connections" ON public.facebook_connections;
CREATE POLICY "Users manage own facebook_connections" ON public.facebook_connections
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

DROP POLICY IF EXISTS "Users read own messenger_conversations" ON public.messenger_conversations;
CREATE POLICY "Users read own messenger_conversations" ON public.messenger_conversations
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.facebook_connections fc
      WHERE fc.id = messenger_conversations.connection_id
        AND fc.user_id = auth.uid()::text
    )
  );

DROP POLICY IF EXISTS "Users read own messenger_messages" ON public.messenger_messages;
CREATE POLICY "Users read own messenger_messages" ON public.messenger_messages
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.messenger_conversations mc
      JOIN public.facebook_connections fc ON fc.id = mc.connection_id
      WHERE mc.id = messenger_messages.conversation_id
        AND fc.user_id = auth.uid()::text
    )
  );

-- Enable Supabase Realtime for live inbox updates
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messenger_conversations;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.messenger_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
