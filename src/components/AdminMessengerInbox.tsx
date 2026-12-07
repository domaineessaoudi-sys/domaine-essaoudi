import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Image as ImageIcon,
  Link2,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Unlink,
  User,
} from 'lucide-react';
import type {
  FacebookConnectionSummary,
  MessengerConversation,
  MessengerMessage,
} from '../types';

interface AdminMessengerInboxProps {
  adminToken: string | null;
  showToast: (msg: string) => void;
}

interface OAuthPageOption {
  id: string;
  name: string;
  access_token: string;
  pictureUrl?: string;
}

export function AdminMessengerInbox({ adminToken, showToast }: AdminMessengerInboxProps) {
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [connection, setConnection] = useState<FacebookConnectionSummary | null>(null);
  const [availablePages, setAvailablePages] = useState<OAuthPageOption[]>([]);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [conversations, setConversations] = useState<MessengerConversation[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessengerMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [convFilter, setConvFilter] = useState<'all' | 'unread'>('all');

  const [composerText, setComposerText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [showAttachmentInput, setShowAttachmentInput] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const loadStatusAndConversations = useCallback(async () => {
    if (!adminToken) return;
    const headers = { Authorization: `Bearer ${adminToken}` };
    try {
      const [statusRes, convRes] = await Promise.all([
        fetch('/api/admin/messenger/status', { headers }),
        fetch('/api/admin/messenger/conversations', { headers }),
      ]);
      if (statusRes.ok) {
        const sData = await statusRes.json();
        setOauthConfigured(Boolean(sData.oauthConfigured));
        setConnection(sData.connection || null);
      }
      if (convRes.ok) {
        const cData = await convRes.json();
        setConversations(Array.isArray(cData.conversations) ? cData.conversations : []);
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoadingStatus(false);
    }
  }, [adminToken]);

  const loadMessages = useCallback(
    async (convId: string, silent = false) => {
      if (!adminToken) return;
      if (!silent) setLoadingMessages(true);
      try {
        const res = await fetch(`/api/admin/messenger/conversations/${convId}/messages`, {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          setMessages(Array.isArray(data.messages) ? data.messages : []);
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
          );
        }
      } finally {
        if (!silent) setLoadingMessages(false);
      }
    },
    [adminToken]
  );

  // Initial load + Handle Meta OAuth callback (?code=...)
  useEffect(() => {
    loadStatusAndConversations();

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code && adminToken) {
      const redirectUri = `${window.location.origin}/admin`;
      window.history.replaceState({}, '', '/admin');
      fetch('/api/admin/messenger/oauth-exchange', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ code, redirectUri }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data.pages) && data.pages.length > 0) {
            setAvailablePages(data.pages);
          } else if (data.error) {
            showToast(data.error);
          }
        })
        .catch(() => showToast('Erreur lors de l’échange OAuth Facebook'));
    }
  }, [adminToken, loadStatusAndConversations, showToast]);

  // Real-time synchronization polling (every 4s while Inbox is open)
  useEffect(() => {
    if (!adminToken) return;
    const timer = setInterval(() => {
      loadStatusAndConversations();
      if (selectedConvId) {
        loadMessages(selectedConvId, true);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [adminToken, selectedConvId, loadStatusAndConversations, loadMessages]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) || null,
    [conversations, selectedConvId]
  );

  useEffect(() => {
    if (selectedConversation) {
      setNotesDraft(selectedConversation.customer_notes || '');
    }
  }, [selectedConversation]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (convFilter === 'unread' && c.unread_count <= 0) return false;
      if (!q) return true;
      return (
        c.participant_name.toLowerCase().includes(q) ||
        c.last_message.toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery, convFilter]);

  const handleConnectFacebook = async () => {
    if (!adminToken) return;
    const redirectUri = `${window.location.origin}/admin`;
    const res = await fetch(
      `/api/admin/messenger/oauth-url?redirectUri=${encodeURIComponent(redirectUri)}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    const data = await res.json();
    if (!res.ok || !data.url) {
      showToast(data.error || 'Configurez META_APP_ID et META_APP_SECRET');
      return;
    }
    window.location.href = data.url;
  };

  const handleSelectPage = async (page: OAuthPageOption) => {
    if (!adminToken) return;
    const res = await fetch('/api/admin/messenger/connect-page', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        pageId: page.id,
        pageName: page.name,
        pageAccessToken: page.access_token,
      }),
    });
    const data = await res.json();
    if (res.ok && data.connection) {
      setConnection(data.connection);
      setAvailablePages([]);
      showToast(`Page "${page.name}" connectée !`);
    } else {
      showToast(data.error || 'Erreur de connexion');
    }
  };

  const handleDisconnect = async () => {
    if (!adminToken || !connection) return;
    await fetch('/api/admin/messenger/disconnect', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ pageId: connection.page_id }),
    });
    setConnection((prev) => (prev ? { ...prev, connection_status: 'disconnected' } : prev));
    showToast('Page déconnectée');
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !selectedConversation || sending) return;
    const text = composerText.trim();
    const attach = attachmentUrl.trim();
    if (!text && !attach) return;

    setSending(true);
    setSendError(null);

    // Optimistic UI update
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: MessengerMessage = {
      id: tempId,
      conversation_id: selectedConversation.id,
      message_id: tempId,
      sender_id: selectedConversation.page_id,
      recipient_id: selectedConversation.participant_id,
      message_text: text,
      attachments: attach ? [{ type: 'image', payload: { url: attach } }] : [],
      message_type: attach ? 'image' : 'text',
      delivery_status: 'sending',
      is_read: true,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setComposerText('');
    setAttachmentUrl('');
    setShowAttachmentInput(false);

    try {
      const res = await fetch('/api/admin/messenger/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          conversationId: selectedConversation.id,
          text,
          attachmentUrl: attach || undefined,
          attachmentType: attach ? 'image' : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, delivery_status: 'failed' } : m))
        );
        setSendError(data.error || 'Échec de l’envoi');
      } else {
        setMessages((prev) => prev.map((m) => (m.id === tempId ? data.message : m)));
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedConversation.id
              ? { ...c, last_message: text || '[image]', last_message_at: data.message.created_at }
              : c
          )
        );
      }
    } catch {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, delivery_status: 'failed' } : m))
      );
      setSendError('Erreur réseau');
    } finally {
      setSending(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!adminToken || !selectedConversation) return;
    setSavingNotes(true);
    try {
      const res = await fetch(
        `/api/admin/messenger/conversations/${selectedConversation.id}/notes`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ notes: notesDraft }),
        }
      );
      if (res.ok) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedConversation.id ? { ...c, customer_notes: notesDraft } : c
          )
        );
        showToast('Notes enregistrées');
      }
    } finally {
      setSavingNotes(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Facebook Page Connection Bar */}
      <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1877F2]/20 border border-[#1877F2]/40 text-[#38BDF8] flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#EEF6FA]">Facebook Messenger Inbox</span>
              {connection?.connection_status === 'connected' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Connecté · {connection.page_name}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Non connecté
                </span>
              )}
            </div>
            <p className="text-xs text-[#7A98A8] mt-0.5">
              {loadingStatus
                ? 'Vérification du statut…'
                : oauthConfigured
                  ? 'Meta Graph API v21.0 prête · Synchronisation temps réel'
                  : 'Ajoutez META_APP_ID, META_APP_SECRET et META_VERIFY_TOKEN dans vos variables d’environnement.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadStatusAndConversations}
            className="p-2 rounded-xl border border-[#1E3444] bg-[#0B151C] text-[#7A98A8] hover:text-[#38BDF8]"
            title="Actualiser"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {connection?.connection_status === 'connected' ? (
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-xs font-semibold hover:bg-red-500/20"
            >
              <Unlink className="w-3.5 h-3.5" />
              <span>Déconnecter</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectFacebook}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold shadow-md"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Connect Facebook Page</span>
            </button>
          )}
        </div>
      </div>

      {/* Page Picker Modal after OAuth */}
      {availablePages.length > 0 && (
        <div className="bg-[#12222B] rounded-2xl border border-[#38BDF8]/40 p-4 space-y-3">
          <div className="text-sm font-bold text-[#EEF6FA]">
            Sélectionnez la Page Facebook à connecter :
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {availablePages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPage(p)}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#1E3444] bg-[#0B151C] hover:border-[#38BDF8] text-start"
              >
                <span className="text-sm font-semibold text-[#EEF6FA]">{p.name}</span>
                <span className="text-xs text-[#38BDF8] font-bold">Connecter →</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Three-Column Unified Messenger Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[560px]">
        {/* LEFT COLUMN: Conversations */}
        <div className="lg:col-span-3 bg-[#12222B] rounded-2xl border border-[#1E3444] flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#1E3444] space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#7A98A8] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher…"
                className="w-full ps-9 pe-3 py-1.5 text-xs rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setConvFilter('all')}
                className={`py-1.5 rounded-lg text-xs font-semibold ${
                  convFilter === 'all'
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-[#0B151C] text-[#7A98A8]'
                }`}
              >
                Toutes ({conversations.length})
              </button>
              <button
                type="button"
                onClick={() => setConvFilter('unread')}
                className={`py-1.5 rounded-lg text-xs font-semibold ${
                  convFilter === 'unread'
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-[#0B151C] text-[#7A98A8]'
                }`}
              >
                Non lues ({conversations.filter((c) => c.unread_count > 0).length})
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#1A2E3B]">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#7A98A8]">
                Aucune conversation Messenger.
              </div>
            ) : (
              filteredConversations.map((c) => {
                const active = c.id === selectedConvId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedConvId(c.id);
                      loadMessages(c.id);
                    }}
                    className={`w-full text-start p-3 flex items-start gap-3 hover:bg-[#162833] transition-colors ${
                      active ? 'bg-[#162833] border-s-2 border-[#38BDF8]' : ''
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#0B151C] border border-[#1E3444] flex items-center justify-center shrink-0 overflow-hidden">
                      {c.profile_picture ? (
                        <img
                          src={c.profile_picture}
                          alt={c.participant_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4 text-[#38BDF8]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#EEF6FA] truncate">
                          {c.participant_name}
                        </span>
                        <span className="text-[10px] text-[#7A98A8] shrink-0 tabular-nums">
                          {new Date(c.last_message_at).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <p className="text-[11px] text-[#7A98A8] truncate">{c.last_message}</p>
                        {c.unread_count > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0284C7] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                            {c.unread_count}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* CENTER COLUMN: Chat */}
        <div className="lg:col-span-6 bg-[#12222B] rounded-2xl border border-[#1E3444] flex flex-col overflow-hidden">
          {!selectedConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#7A98A8] space-y-2">
              <MessageSquare className="w-10 h-10 text-[#2A4256]" />
              <p className="text-sm font-semibold text-[#EEF6FA]">Sélectionnez une conversation</p>
              <p className="text-xs max-w-xs">
                Les messages entrants depuis votre Page Facebook apparaissent ici en temps réel.
              </p>
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b border-[#1E3444] flex items-center justify-between bg-[#0E1A22]">
                <div className="font-bold text-sm text-[#EEF6FA]">
                  {selectedConversation.participant_name}
                </div>
                <span className="text-[11px] text-[#7A98A8]">Messenger</span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[420px]">
                {loadingMessages ? (
                  <div className="text-center text-xs text-[#7A98A8] py-8">Chargement…</div>
                ) : (
                  messages.map((m) => {
                    const isBusiness = m.sender_id === selectedConversation.page_id;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isBusiness ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm space-y-1.5 ${
                            isBusiness
                              ? 'bg-[#0284C7] text-white rounded-be-xs'
                              : 'bg-[#0B151C] border border-[#1E3444] text-[#EEF6FA] rounded-bs-xs'
                          }`}
                        >
                          {Array.isArray(m.attachments) &&
                            m.attachments.map((att, idx) =>
                              att.type === 'image' && att.payload?.url ? (
                                <img
                                  key={idx}
                                  src={att.payload.url}
                                  alt="Attachment"
                                  className="rounded-xl max-h-52 object-cover"
                                />
                              ) : att.payload?.url ? (
                                <a
                                  key={idx}
                                  href={att.payload.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline text-xs flex items-center gap-1"
                                >
                                  <Paperclip className="w-3 h-3" />
                                  <span>Pièce jointe</span>
                                </a>
                              ) : null
                            )}

                          {m.message_text && (
                            <p className="whitespace-pre-wrap leading-relaxed" dir="auto">
                              {m.message_text}
                            </p>
                          )}

                          <div
                            className={`flex items-center justify-end gap-1 text-[10px] ${
                              isBusiness ? 'text-white/75' : 'text-[#7A98A8]'
                            }`}
                          >
                            <span>
                              {new Date(m.created_at).toLocaleTimeString('fr-FR', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isBusiness &&
                              (m.delivery_status === 'sending' ? (
                                <Clock className="w-3 h-3" />
                              ) : m.delivery_status === 'read' ? (
                                <CheckCheck className="w-3 h-3 text-emerald-300" />
                              ) : (
                                <Check className="w-3 h-3" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              {sendError && (
                <div className="px-4 py-1.5 bg-red-950/60 text-red-300 text-xs">{sendError}</div>
              )}

              <form onSubmit={handleSendMessage} className="p-3 border-t border-[#1E3444] space-y-2">
                {showAttachmentInput && (
                  <input
                    type="url"
                    dir="ltr"
                    value={attachmentUrl}
                    onChange={(e) => setAttachmentUrl(e.target.value)}
                    placeholder="URL de l’image (https://...)"
                    className="w-full px-3 py-1.5 text-xs rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
                  />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAttachmentInput((v) => !v)}
                    className="p-2.5 rounded-xl border border-[#1E3444] bg-[#0B151C] text-[#7A98A8] hover:text-[#38BDF8]"
                    title="Joindre une image"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    placeholder="Écrire une réponse Messenger…"
                    className="flex-1 px-3.5 py-2 text-sm rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
                  />
                  <button
                    type="submit"
                    disabled={sending || (!composerText.trim() && !attachmentUrl.trim())}
                    className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span>Envoyer</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>

        {/* RIGHT COLUMN: Customer Information */}
        <div className="lg:col-span-3 bg-[#12222B] rounded-2xl border border-[#1E3444] p-4 space-y-4">
          <div className="text-xs font-bold uppercase tracking-wider text-[#7A98A8]">
            Informations Client
          </div>
          {!selectedConversation ? (
            <p className="text-xs text-[#7A98A8]">Aucun client sélectionné.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#0B151C] border border-[#1E3444] flex items-center justify-center overflow-hidden">
                  {selectedConversation.profile_picture ? (
                    <img
                      src={selectedConversation.profile_picture}
                      alt={selectedConversation.participant_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-5 h-5 text-[#38BDF8]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#EEF6FA] truncate">
                    {selectedConversation.participant_name}
                  </div>
                  <div className="text-[11px] font-mono text-[#7A98A8] truncate">
                    PSID: {selectedConversation.participant_id}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[#1E3444] bg-[#0B151C] p-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#7A98A8]">Dernière activité</span>
                  <span className="text-[#EEF6FA]">
                    {new Date(selectedConversation.last_message_at).toLocaleDateString('fr-FR')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7A98A8]">Sécurité</span>
                  <span className="text-emerald-400 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> RLS + AES-256
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#8AA4B4]">Notes client</label>
                <textarea
                  rows={4}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Préférences, ville, commandes…"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
                />
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={handleSaveNotes}
                  className="w-full py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold"
                >
                  {savingNotes ? 'Enregistrement…' : 'Enregistrer les notes'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
