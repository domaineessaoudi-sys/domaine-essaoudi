import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  History,
  MessageCircle,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  SkipForward,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  ContactMessage,
  Order,
  WhatsAppCampaign,
  WhatsAppCampaignContact,
  WhatsAppTemplate,
} from '../types';
import {
  buildWhatsAppClickToChatUrl,
  dedupeAndNormalizeContacts,
  renderWhatsAppMessage,
} from '../utils/whatsappCampaign';

interface AdminWhatsAppCampaignsProps {
  adminToken: string | null;
  orders: Order[];
  messages: ContactMessage[];
  showToast: (msg: string) => void;
}

type SubView = 'builder' | 'runner' | 'history';

const DEFAULT_WELCOME_TEMPLATE = `Salam {{name}} 👋

Marhba bik f Domaine Essaoudi ❤️

Merci pour votre confiance !`;

export function AdminWhatsAppCampaigns({
  adminToken,
  orders,
  messages,
  showToast,
}: AdminWhatsAppCampaignsProps) {
  const [subView, setSubView] = useState<SubView>('builder');
  const [campaigns, setCampaigns] = useState<WhatsAppCampaign[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [loadingRemote, setLoadingRemote] = useState(false);

  // Contact selection state
  const allContacts = useMemo(
    () => dedupeAndNormalizeContacts(orders, messages),
    [orders, messages]
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'valid' | 'orders' | 'messages'>('valid');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [contactPage, setContactPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Composer state
  const [campaignName, setCampaignName] = useState(
    () => `Campagne ${new Date().toLocaleDateString('fr-FR')}`
  );
  const [messageText, setMessageText] = useState(DEFAULT_WELCOME_TEMPLATE);
  const [templateTitle, setTemplateTitle] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Active campaign runner state
  const [activeCampaign, setActiveCampaign] = useState<WhatsAppCampaign | null>(null);
  const [savingCampaign, setSavingCampaign] = useState(false);

  const loadRemoteData = useCallback(async () => {
    if (!adminToken) return;
    setLoadingRemote(true);
    try {
      const headers = { Authorization: `Bearer ${adminToken}` };
      const [campRes, tplRes] = await Promise.all([
        fetch('/api/admin/whatsapp/campaigns', { headers }),
        fetch('/api/admin/whatsapp/templates', { headers }),
      ]);
      if (campRes.ok) {
        const cData = await campRes.json();
        setCampaigns(Array.isArray(cData.campaigns) ? cData.campaigns : []);
      }
      if (tplRes.ok) {
        const tData = await tplRes.json();
        setTemplates(Array.isArray(tData.templates) ? tData.templates : []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingRemote(false);
    }
  }, [adminToken]);

  useEffect(() => {
    loadRemoteData();
  }, [loadRemoteData]);

  // Filtered contacts
  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allContacts.filter((c) => {
      if (sourceFilter === 'valid' && !c.valid) return false;
      if (sourceFilter === 'orders' && c.source !== 'orders') return false;
      if (sourceFilter === 'messages' && c.source !== 'messages') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.displayPhone.toLowerCase().includes(q) ||
        c.phoneDigits.includes(q) ||
        (c.city || '').toLowerCase().includes(q)
      );
    });
  }, [allContacts, searchQuery, sourceFilter]);

  const totalContactPages = Math.max(1, Math.ceil(filteredContacts.length / perPage));
  const safeContactPage = Math.min(contactPage, totalContactPages);
  const paginatedContacts = useMemo(() => {
    const start = (safeContactPage - 1) * perPage;
    return filteredContacts.slice(start, start + perPage);
  }, [filteredContacts, safeContactPage, perPage]);

  const selectedContacts = useMemo(
    () => allContacts.filter((c) => selectedIds.has(c.id) && c.valid),
    [allContacts, selectedIds]
  );

  // KPI metrics
  const activeCounts = useMemo(() => {
    if (!activeCampaign) {
      return { total: 0, sent: 0, skipped: 0, pending: 0, processed: 0, pct: 0 };
    }
    const total = activeCampaign.contacts.length;
    const sent = activeCampaign.contacts.filter((c) => c.status === 'sent').length;
    const skipped = activeCampaign.contacts.filter((c) => c.status === 'skipped').length;
    const pending = activeCampaign.contacts.filter((c) => c.status === 'pending').length;
    const processed = sent + skipped;
    const pct = total > 0 ? Math.round((processed / total) * 100) : 0;
    return { total, sent, skipped, pending, processed, pct };
  }, [activeCampaign]);

  const persistCampaign = async (nextCampaign: WhatsAppCampaign) => {
    setActiveCampaign(nextCampaign);
    setCampaigns((prev) => {
      const exists = prev.some((c) => c.id === nextCampaign.id);
      return exists
        ? prev.map((c) => (c.id === nextCampaign.id ? nextCampaign : c))
        : [nextCampaign, ...prev];
    });
    if (!adminToken) return;
    setSavingCampaign(true);
    try {
      await fetch('/api/admin/whatsapp/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(nextCampaign),
      });
    } catch {
      // ignore
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const c of filteredContacts) {
        if (c.valid) next.add(c.id);
      }
      return next;
    });
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleSaveTemplate = async () => {
    if (!adminToken || !templateTitle.trim() || !messageText.trim()) {
      showToast('Donnez un titre et un message pour enregistrer le modèle');
      return;
    }
    setSavingTemplate(true);
    try {
      const newTpl: WhatsAppTemplate = {
        id: `tpl-${Date.now()}`,
        title: templateTitle.trim(),
        content: messageText,
        createdAt: new Date().toISOString(),
      };
      const res = await fetch('/api/admin/whatsapp/templates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(newTpl),
      });
      if (res.ok) {
        setTemplates((prev) => [newTpl, ...prev]);
        setTemplateTitle('');
        showToast('Modèle enregistré');
      }
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!adminToken) return;
    await fetch(`/api/admin/whatsapp/templates/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    }).catch(() => {});
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    showToast('Modèle supprimé');
  };

  const openWhatsAppForContact = (contact: WhatsAppCampaignContact, template: string) => {
    const personalized = renderWhatsAppMessage(template, {
      name: contact.name,
      city: contact.city,
    });
    const url = buildWhatsAppClickToChatUrl(contact.phoneDigits, personalized);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (!win) {
      showToast("Autorisez les pop-ups pour ouvrir WhatsApp Business");
    }
  };

  const handleStartCampaign = async () => {
    if (selectedContacts.length === 0) {
      showToast('Sélectionnez au moins un contact valide');
      return;
    }
    if (!messageText.trim()) {
      showToast('Écrivez votre message WhatsApp');
      return;
    }
    const now = new Date().toISOString();
    const campaignContacts: WhatsAppCampaignContact[] = selectedContacts.map((c) => ({
      id: c.id,
      name: c.name,
      phoneDigits: c.phoneDigits,
      displayPhone: c.displayPhone,
      city: c.city,
      status: 'pending',
    }));

    const newCampaign: WhatsAppCampaign = {
      id: `wa-${Date.now()}`,
      name: campaignName.trim() || `Campagne ${new Date().toLocaleDateString('fr-FR')}`,
      messageTemplate: messageText,
      status: 'active',
      currentIndex: 0,
      contacts: campaignContacts,
      createdAt: now,
      updatedAt: now,
    };

    await persistCampaign(newCampaign);
    setSubView('runner');
    // Open WhatsApp for the first contact without marking it sent
    openWhatsAppForContact(campaignContacts[0], newCampaign.messageTemplate);
  };

  const currentContact =
    activeCampaign && activeCampaign.contacts[activeCampaign.currentIndex]
      ? activeCampaign.contacts[activeCampaign.currentIndex]
      : null;

  const findNextPendingIndex = (contacts: WhatsAppCampaignContact[], fromIdx: number): number => {
    for (let i = fromIdx + 1; i < contacts.length; i++) {
      if (contacts[i].status === 'pending') return i;
    }
    for (let i = 0; i < fromIdx; i++) {
      if (contacts[i].status === 'pending') return i;
    }
    return fromIdx;
  };

  const handleMarkStatus = async (status: 'sent' | 'skipped') => {
    if (!activeCampaign || !currentContact) return;
    const now = new Date().toISOString();
    const updatedContacts = activeCampaign.contacts.map((c, idx) =>
      idx === activeCampaign.currentIndex ? { ...c, status, updatedAt: now } : c
    );
    const hasPending = updatedContacts.some((c) => c.status === 'pending');
    const nextIdx = hasPending
      ? findNextPendingIndex(updatedContacts, activeCampaign.currentIndex)
      : activeCampaign.currentIndex;

    const updatedCampaign: WhatsAppCampaign = {
      ...activeCampaign,
      contacts: updatedContacts,
      currentIndex: nextIdx,
      status: hasPending ? activeCampaign.status : 'completed',
      updatedAt: now,
    };
    await persistCampaign(updatedCampaign);
    if (!hasPending) {
      showToast('Campagne terminée !');
    }
  };

  const handleNextContact = async () => {
    if (!activeCampaign) return;
    const nextIdx = findNextPendingIndex(activeCampaign.contacts, activeCampaign.currentIndex);
    const updatedCampaign: WhatsAppCampaign = {
      ...activeCampaign,
      currentIndex: nextIdx,
      updatedAt: new Date().toISOString(),
    };
    await persistCampaign(updatedCampaign);
    const nextTarget = updatedCampaign.contacts[nextIdx];
    if (nextTarget && updatedCampaign.status === 'active') {
      openWhatsAppForContact(nextTarget, updatedCampaign.messageTemplate);
    }
  };

  const handleTogglePause = async () => {
    if (!activeCampaign) return;
    const nextStatus = activeCampaign.status === 'paused' ? 'active' : 'paused';
    await persistCampaign({
      ...activeCampaign,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleEndCampaign = async () => {
    if (!activeCampaign) return;
    await persistCampaign({
      ...activeCampaign,
      status: 'completed',
      updatedAt: new Date().toISOString(),
    });
    showToast('Campagne clôturée et sauvegardée');
  };

  const handleDeleteCampaign = async (id: string) => {
    if (!adminToken || !window.confirm('Supprimer cette campagne ?')) return;
    await fetch(`/api/admin/whatsapp/campaigns/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    }).catch(() => {});
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
    if (activeCampaign?.id === id) {
      setActiveCampaign(null);
      setSubView('builder');
    }
    showToast('Campagne supprimée');
  };

  const previewContact = selectedContacts[0] || allContacts[0] || { name: 'Ahmed', city: 'Casablanca' };
  const previewMessage = renderWhatsAppMessage(messageText, previewContact);

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] p-4">
          <div className="text-2xl font-extrabold text-[#EEF6FA] tabular-nums">{allContacts.length}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A98A8] mt-1">
            Total contacts
          </div>
        </div>
        <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] p-4">
          <div className="text-2xl font-extrabold text-[#38BDF8] tabular-nums">{selectedContacts.length}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A98A8] mt-1">
            Sélectionnés
          </div>
        </div>
        <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] p-4">
          <div className="text-2xl font-extrabold text-emerald-400 tabular-nums">
            {activeCounts.processed}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A98A8] mt-1">
            Traités (active)
          </div>
        </div>
        <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] p-4">
          <div className="text-2xl font-extrabold text-amber-400 tabular-nums">
            {activeCounts.pending}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A98A8] mt-1">
            Restants (active)
          </div>
        </div>
        <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] p-4 col-span-2 sm:col-span-1">
          <div className="text-2xl font-extrabold text-[#EEF6FA] tabular-nums">{campaigns.length}</div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#7A98A8] mt-1">
            Total campagnes
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubView('builder')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
              subView === 'builder'
                ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-md shadow-sky-500/20'
                : 'bg-[#12222B] text-[#7A98A8] border-[#1E3444] hover:text-[#EEF6FA]'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle Campagne</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('runner')}
            disabled={!activeCampaign}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all disabled:opacity-45 ${
              subView === 'runner'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-500/20'
                : 'bg-[#12222B] text-[#7A98A8] border-[#1E3444] hover:text-[#EEF6FA]'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            <span>Campagne Active</span>
            {activeCampaign && (
              <span className="px-1.5 py-0.5 rounded-full bg-black/25 text-[10px] tabular-nums">
                {activeCounts.pct}%
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSubView('history')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
              subView === 'history'
                ? 'bg-[#0284C7] text-white border-[#0284C7] shadow-md shadow-sky-500/20'
                : 'bg-[#12222B] text-[#7A98A8] border-[#1E3444] hover:text-[#EEF6FA]'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Historique ({campaigns.length})</span>
          </button>
        </div>

        <span className="text-[11px] text-[#7A98A8] bg-[#12222B] border border-[#1E3444] px-3 py-1.5 rounded-xl">
          100% Gratuit · Envoi manuel officiel Click-to-Chat (wa.me)
        </span>
      </div>

      {/* VIEW 1: BUILDER (Contact Selection + Message Composer) */}
      {subView === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Contact Selection Table */}
          <div className="lg:col-span-7 bg-[#12222B] rounded-2xl border border-[#1E3444] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#EEF6FA] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#38BDF8]" />
                  <span>Sélection des contacts ({filteredContacts.length})</span>
                </h3>
                <p className="text-[11px] text-[#7A98A8]">
                  Doublons exclus automatiquement · Numéros marocains formatés (+212)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="px-3 py-1.5 rounded-lg bg-[#0284C7]/20 border border-[#0284C7]/40 text-sky-300 text-xs font-semibold hover:bg-[#0284C7]/30 transition-colors"
                >
                  Tout sélectionner
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="px-3 py-1.5 rounded-lg bg-[#0B151C] border border-[#1E3444] text-[#7A98A8] text-xs font-semibold hover:text-[#EEF6FA] transition-colors"
                >
                  Tout désélectionner
                </button>
              </div>
            </div>

            {/* Search & Filter */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#7A98A8] absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setContactPage(1);
                  }}
                  placeholder="Rechercher par nom, téléphone ou ville…"
                  className="w-full ps-9 pe-3 py-2 text-xs sm:text-sm rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
                />
              </div>
              <select
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value as 'all' | 'valid' | 'orders' | 'messages');
                  setContactPage(1);
                }}
                className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
              >
                <option value="valid">Valides uniquement</option>
                <option value="all">Tous (avec invalides)</option>
                <option value="orders">Depuis Commandes</option>
                <option value="messages">Depuis Messages</option>
              </select>
            </div>

            {/* Contacts Table */}
            <div className="overflow-x-auto rounded-xl border border-[#1E3444]">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#0E1A22] border-b border-[#1E3444] text-[10px] font-bold uppercase tracking-wider text-[#7A98A8]">
                    <th className="py-2.5 px-3 text-start w-10">Sel.</th>
                    <th className="py-2.5 px-3 text-start">Client</th>
                    <th className="py-2.5 px-3 text-start">WhatsApp</th>
                    <th className="py-2.5 px-3 text-start">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2E3B]">
                  {paginatedContacts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-xs text-[#7A98A8]">
                        Aucun contact trouvé.
                      </td>
                    </tr>
                  ) : (
                    paginatedContacts.map((c) => {
                      const checked = selectedIds.has(c.id);
                      return (
                        <tr
                          key={c.id}
                          onClick={() => c.valid && handleToggleSelect(c.id)}
                          className={`transition-colors ${
                            c.valid ? 'cursor-pointer hover:bg-[#162833]' : 'opacity-50'
                          }`}
                        >
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!c.valid}
                              onChange={() => handleToggleSelect(c.id)}
                              onClick={(e) => e.stopPropagation()}
                              className="rounded border-[#1E3444] text-[#0284C7]"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-[#EEF6FA]">{c.name}</div>
                            {c.city && <div className="text-[11px] text-[#7A98A8]">{c.city}</div>}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs" dir="ltr">
                            <span className={c.valid ? 'text-[#38BDF8]' : 'text-red-400'}>
                              {c.displayPhone || c.rawPhone}
                            </span>
                            {!c.valid && (
                              <span className="ms-2 text-[10px] text-red-400">(Invalide)</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0B151C] border border-[#1E3444] text-[#7A98A8]">
                              {c.source === 'orders' ? 'Commande' : 'Message'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#7A98A8]">
              <div className="flex items-center gap-2">
                <span>
                  Page {safeContactPage} / {totalContactPages}
                </span>
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setContactPage(1);
                  }}
                  className="px-2 py-1 rounded-lg border border-[#1E3444] bg-[#0B151C] text-white text-xs"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeContactPage <= 1}
                  onClick={() => setContactPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-[#1E3444] bg-[#0B151C] disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={safeContactPage >= totalContactPages}
                  onClick={() => setContactPage((p) => Math.min(totalContactPages, p + 1))}
                  className="p-1.5 rounded-lg border border-[#1E3444] bg-[#0B151C] disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right 5 cols: WhatsApp Message Composer */}
          <div className="lg:col-span-5 bg-[#12222B] rounded-2xl border border-[#1E3444] p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#EEF6FA] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>Compositeur de Message WhatsApp</span>
            </h3>

            <div>
              <label className="block text-xs font-medium text-[#8AA4B4] mb-1">
                Nom de la campagne
              </label>
              <input
                type="text"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[#8AA4B4]">
                  Message (AR / FR / EN / Darija + Emojis)
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMessageText((p) => `${p} {{name}}`)}
                    className="px-2 py-0.5 rounded-md bg-[#0284C7]/20 text-sky-300 text-[10px] font-mono border border-[#0284C7]/30"
                  >
                    + {'{{name}}'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessageText((p) => `${p} {{city}}`)}
                    className="px-2 py-0.5 rounded-md bg-[#0284C7]/20 text-sky-300 text-[10px] font-mono border border-[#0284C7]/30"
                  >
                    + {'{{city}}'}
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                dir="auto"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-[#1E3444] bg-[#0B151C] text-white leading-relaxed"
                placeholder="Salam {{name}} 👋..."
              />
            </div>

            {/* Live Preview */}
            <div className="rounded-xl border border-emerald-500/25 bg-[#0A1F17] p-3.5 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                Aperçu ({previewContact.name})
              </div>
              <p className="text-xs text-[#E2EFF7] whitespace-pre-wrap leading-relaxed" dir="auto">
                {previewMessage}
              </p>
            </div>

            {/* Save Template */}
            <div className="flex gap-2">
              <input
                type="text"
                value={templateTitle}
                onChange={(e) => setTemplateTitle(e.target.value)}
                placeholder="Nom du modèle à sauvegarder…"
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#1E3444] bg-[#0B151C] text-white"
              />
              <button
                type="button"
                disabled={savingTemplate}
                onClick={handleSaveTemplate}
                className="px-3 py-2 rounded-xl bg-[#1A2E3B] border border-[#1E3444] text-[#EEF6FA] text-xs font-semibold hover:bg-[#233E4F]"
              >
                Sauvegarder
              </button>
            </div>

            {templates.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#7A98A8]">Modèles enregistrés :</div>
                <div className="flex flex-wrap gap-1.5">
                  {templates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0B151C] border border-[#1E3444] px-2.5 py-1 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => setMessageText(tpl.content)}
                        className="text-sky-300 hover:underline font-medium"
                      >
                        {tpl.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl.id)}
                        className="text-red-400 hover:text-red-300 ms-1"
                        title="Supprimer ce modèle"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleStartCampaign}
              disabled={selectedContacts.length === 0}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0E3B22] via-[#1B6B3A] to-[#2AA05A] hover:brightness-110 disabled:opacity-45 text-white text-sm font-bold shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all"
            >
              <Send className="w-4 h-4" />
              <span>Start Campaign ({selectedContacts.length} contacts)</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: ACTIVE CAMPAIGN RUNNER */}
      {subView === 'runner' && activeCampaign && (
        <div className="space-y-6">
          {/* Progress Card */}
          <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-[#EEF6FA]">{activeCampaign.name}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                      activeCampaign.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : activeCampaign.status === 'paused'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                    }`}
                  >
                    {activeCampaign.status}
                  </span>
                </div>
                <p className="text-xs text-[#7A98A8] mt-0.5">
                  Contact {Math.min(activeCampaign.currentIndex + 1, activeCounts.total)} sur{' '}
                  {activeCounts.total} · {savingCampaign ? 'Sauvegarde…' : 'Sauvegardé dans Supabase'}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {activeCampaign.status !== 'completed' && (
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold hover:bg-amber-500/25"
                  >
                    {activeCampaign.status === 'paused' ? (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Resume Campaign</span>
                      </>
                    ) : (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause Campaign</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleEndCampaign}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-semibold hover:bg-red-500/25"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>End Campaign</span>
                </button>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#8AA4B4]">Progression : {activeCounts.pct}%</span>
                <span className="text-[#EEF6FA] tabular-nums">
                  {activeCounts.sent} envoyés · {activeCounts.skipped} ignorés · {activeCounts.pending} restants
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#0B151C] overflow-hidden border border-[#1E3444]">
                <div
                  className="h-full bg-gradient-to-r from-[#0284C7] to-emerald-400 transition-all duration-300"
                  style={{ width: `${activeCounts.pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Current Contact Action Card */}
          {currentContact && (
            <div className="bg-[#12222B] rounded-2xl border border-emerald-500/30 p-5 sm:p-6 space-y-5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Contact actuel (#{activeCampaign.currentIndex + 1})
                  </div>
                  <div className="text-xl font-extrabold text-[#EEF6FA] mt-0.5">
                    {currentContact.name}
                  </div>
                  <div className="text-sm font-mono text-[#38BDF8] mt-0.5" dir="ltr">
                    {currentContact.displayPhone}
                    {currentContact.city ? ` · ${currentContact.city}` : ''}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    currentContact.status === 'sent'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : currentContact.status === 'skipped'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-[#0B151C] text-[#8AA4B4] border-[#1E3444]'
                  }`}
                >
                  {currentContact.status === 'sent'
                    ? 'Manually Sent'
                    : currentContact.status === 'skipped'
                      ? 'Skipped'
                      : 'Pending'}
                </span>
              </div>

              <div className="rounded-xl border border-[#1E3444] bg-[#0B151C] p-4 text-sm text-[#E2EFF7] whitespace-pre-wrap leading-relaxed" dir="auto">
                {renderWhatsAppMessage(activeCampaign.messageTemplate, currentContact)}
              </div>

              {/* Manual Control Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  disabled={activeCampaign.status === 'paused'}
                  onClick={() => openWhatsAppForContact(currentContact, activeCampaign.messageTemplate)}
                  className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0E3B22] to-[#1B6B3A] hover:brightness-110 disabled:opacity-45 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleMarkStatus('sent')}
                  className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark as Sent</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleMarkStatus('skipped')}
                  className="py-2.5 px-4 rounded-xl bg-[#1A2E3B] hover:bg-[#243E4E] border border-[#1E3444] text-amber-300 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <SkipForward className="w-4 h-4" />
                  <span>Skip Contact</span>
                </button>

                <button
                  type="button"
                  onClick={handleNextContact}
                  className="py-2.5 px-4 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>Next Contact</span>
                </button>
              </div>
            </div>
          )}

          {/* Campaign Contacts List */}
          <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] overflow-hidden">
            <div className="px-5 py-3 border-b border-[#1E3444] text-xs font-bold uppercase tracking-wider text-[#7A98A8]">
              Liste de la campagne ({activeCampaign.contacts.length})
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[#1A2E3B]">
              {activeCampaign.contacts.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setActiveCampaign((prev) => (prev ? { ...prev, currentIndex: idx } : prev))
                  }
                  className={`w-full text-start px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[#162833] transition-colors ${
                    idx === activeCampaign.currentIndex ? 'bg-[#162833]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[#7A98A8] font-mono w-7">#{idx + 1}</span>
                    <span className="font-semibold text-[#EEF6FA] truncate">{c.name}</span>
                    <span className="text-[#38BDF8] font-mono" dir="ltr">
                      {c.displayPhone}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      c.status === 'sent'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : c.status === 'skipped'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-[#0B151C] text-[#7A98A8]'
                    }`}
                  >
                    {c.status === 'sent'
                      ? 'Manually Sent'
                      : c.status === 'skipped'
                        ? 'Skipped'
                        : 'Pending'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: CAMPAIGN HISTORY */}
      {subView === 'history' && (
        <div className="bg-[#12222B] rounded-2xl border border-[#1E3444] overflow-hidden">
          {loadingRemote && campaigns.length === 0 ? (
            <div className="py-14 text-center text-sm text-[#7A98A8]">Chargement…</div>
          ) : campaigns.length === 0 ? (
            <div className="py-14 text-center text-sm text-[#7A98A8]">
              Aucune campagne enregistrée pour le moment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#0E1A22] border-b border-[#1E3444] text-[10px] font-bold uppercase tracking-wider text-[#7A98A8]">
                    <th className="py-3 px-4 text-start">Campagne</th>
                    <th className="py-3 px-4 text-start">Date</th>
                    <th className="py-3 px-4 text-end">Total</th>
                    <th className="py-3 px-4 text-end">Envoyés</th>
                    <th className="py-3 px-4 text-end">Ignorés</th>
                    <th className="py-3 px-4 text-end">Restants</th>
                    <th className="py-3 px-4 text-start">Statut</th>
                    <th className="py-3 px-4 text-end">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2E3B] text-xs sm:text-sm">
                  {campaigns.map((camp) => {
                    const sent = camp.contacts.filter((c) => c.status === 'sent').length;
                    const skipped = camp.contacts.filter((c) => c.status === 'skipped').length;
                    const pending = camp.contacts.filter((c) => c.status === 'pending').length;
                    return (
                      <tr key={camp.id} className="hover:bg-[#162833] transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#EEF6FA]">{camp.name}</td>
                        <td className="py-3 px-4 text-xs text-[#7A98A8] tabular-nums">
                          {new Date(camp.createdAt).toLocaleDateString('fr-FR')}
                        </td>
                        <td className="py-3 px-4 text-end tabular-nums text-[#EEF6FA]">
                          {camp.contacts.length}
                        </td>
                        <td className="py-3 px-4 text-end tabular-nums text-emerald-400 font-semibold">
                          {sent}
                        </td>
                        <td className="py-3 px-4 text-end tabular-nums text-amber-400">{skipped}</td>
                        <td className="py-3 px-4 text-end tabular-nums text-[#7A98A8]">{pending}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#0B151C] border border-[#1E3444] text-[#38BDF8]">
                            {camp.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-end">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCampaign(camp);
                                setSubView('runner');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-semibold"
                            >
                              Ouvrir
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCampaign(camp.id)}
                              className="p-1.5 rounded-lg text-red-400 hover:bg-red-950/40"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
