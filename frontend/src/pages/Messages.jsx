import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLanguage } from '../context/LanguageContext';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { 
  Send, 
  Search, 
  User, 
  Check,
  CheckCheck, 
  Clock, 
  Clapperboard, 
  MessageSquare,
  Sparkles,
  Inbox,
  Phone,
  Video,
  ShieldAlert,
  Ban,
  Smile
} from 'lucide-react';
import { CallModal } from '../components/chat/CallModal';
import api from '../services/api';

export const Messages = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { t, translateLabel, formatTime, formatDate } = useLanguage();
  const [searchParams] = useSearchParams();
  const recipientParam = searchParams.get('recipient');
  const recipientNameParam = searchParams.get('name');

  const [threads, setThreads] = useState([]);
  const [activeContact, setActiveContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [inChatSearch, setInChatSearch] = useState('');
  const [peerTyping, setPeerTyping] = useState(false);
  const [callState, setCallState] = useState(null); // { mode, callType, peerId, peerName, incomingOffer }
  const [iceServers, setIceServers] = useState([{ urls: ['stun:stun.l.google.com:19302'] }]);

  const messagesEndRef = useRef(null);
  const wsRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Fetch all threads
  const loadThreads = useCallback(async () => {
    try {
      const data = await api.getThreads();
      const list = data || [];
      
      // If a recipient query param exists and isn't yet in threads, create a provisional thread
      if (recipientParam && !list.find(tr => tr.contact_id === recipientParam)) {
        const provisional = {
          contact_id: recipientParam,
          contact_name: recipientNameParam || t('messages.castingContact', 'Casting Contact'),
          contact_role: user?.role === 'artist' ? "producer" : "artist",
          contact_avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
          last_message: t('messages.directInquiryThread', 'Direct inquiry thread'),
          last_message_at: new Date().toISOString(),
          unread_count: 0
        };
        list.unshift(provisional);
      }

      setThreads(list);

      // Select active contact
      if (recipientParam) {
        const target = list.find(t => t.contact_id === recipientParam);
        if (target) setActiveContact(target);
      } else if (!activeContact && list.length > 0) {
        setActiveContact(list[0]);
      }
    } catch (err) {
      console.warn("Could not load message threads:", err);
    } finally {
      setLoadingThreads(false);
    }
  }, [recipientParam, recipientNameParam]);

  // Fetch messages for active contact
  const loadMessages = useCallback(async (contactId) => {
    if (!contactId) return;
    setLoadingMessages(true);
    try {
      const data = await api.getThreadMessages(contactId);
      const currentUserId = user?.id || user?._id;
      setMessages((data || []).map(m => ({
        id: m.id || m._id,
        sender_id: m.sender_id,
        sender_name: m.sender_name || (m.sender_id === currentUserId ? t('messages.me', 'Me') : activeContact?.contact_name || t('messages.contact', 'Contact')),
        content: m.content,
        created_at: `${formatDate(m.created_at, { month: 'short', day: 'numeric' })} • ${formatTime(m.created_at)}`,
        is_me: m.sender_id === currentUserId,
      })));
    } catch (err) {
      console.warn("Could not load thread messages:", err);
    } finally {
      setLoadingMessages(false);
    }
  }, [user, activeContact]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (activeContact?.contact_id) {
      loadMessages(activeContact.contact_id);
    }
  }, [activeContact, loadMessages]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Connect WebSocket for real-time chat, typing, read ticks & WebRTC signaling
  useEffect(() => {
    const token = api.getToken();
    if (!token || !user?.id) return;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').replace(/^http/, 'ws');
    const wsUrl = `${baseUrl}/ws/chat?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    api.request('/ws/ice-servers').then((r) => {
      if (r?.ice_servers) setIceServers(r.ice_servers);
    }).catch(() => {});

    ws.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (payload.event === 'chat:typing' && payload.sender_id === activeContact?.contact_id) {
          setPeerTyping(Boolean(payload.is_typing));
        } else if (payload.event === 'chat:read' && payload.reader_id === activeContact?.contact_id) {
          setMessages((prev) => prev.map((m) => (m.is_me ? { ...m, is_read: true } : m)));
        } else if (payload.event === 'chat:message') {
          if (payload.sender_id === activeContact?.contact_id) {
            setMessages((prev) => [...prev, {
              id: payload.id || `ws-${Date.now()}`,
              sender_id: payload.sender_id,
              sender_name: activeContact?.contact_name || t('messages.contact', 'Contact'),
              content: payload.content,
              created_at: t('messages.justNow', 'Just now'),
              is_me: false,
              is_read: true,
            }]);
            ws.send(JSON.stringify({ event: 'chat:read', recipient_id: payload.sender_id }));
          }
        } else if (payload.event === 'call:offer') {
          setCallState({
            mode: 'incoming',
            callType: payload.call_type || 'video',
            peerId: payload.sender_id,
            peerName: payload.sender_name || t('messages.contact', 'Contact'),
            incomingOffer: payload.offer,
          });
        } else if (payload.event === 'call:error') {
          showToast(payload.detail || t('calls.callError', 'Call could not be started.'), 'error');
          setCallState(null);
        }
      } catch {
        // ignore
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [user?.id, activeContact?.contact_id]);

  // Polling every 6s for new messages
  useEffect(() => {
    const timer = setInterval(() => {
      if (activeContact?.contact_id) {
        loadMessages(activeContact.contact_id);
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [activeContact, loadMessages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeContact?.contact_id) return;

    const contentToSend = newMessage.trim();
    setNewMessage('');
    setSending(true);

    try {
      const res = await api.sendMessage(activeContact.contact_id, contentToSend);
      const currentUserId = user?.id || user?._id;
      const sentMsg = {
        id: res.id || `msg-${Date.now()}`,
        sender_id: currentUserId,
        sender_name: user?.name || t('messages.me', 'Me'),
        content: contentToSend,
        created_at: t('messages.justNow', 'Just now'),
        is_me: true,
      };

      setMessages(prev => [...prev, sentMsg]);
      // Update thread last message preview
      setThreads(prev => prev.map(th => 
        th.contact_id === activeContact.contact_id 
          ? { ...th, last_message: contentToSend, last_message_at: t('messages.justNow', 'Just now') } 
          : th
      ));
    } catch (err) {
      console.error("Failed to send message:", err);
      setNewMessage(contentToSend);
      showToast(err.message || t('messages.sendFailed', 'Unable to send message. Please retry.'), "error");
    } finally {
      setSending(false);
    }
  };

  const filteredThreads = threads.filter(t => 
    t.contact_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.last_message?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      
      {/* Header */}
      <div className="pb-4 mb-6 border-b border-line flex items-center justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs text-accent-text font-semibold uppercase tracking-wider mb-1">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{t('messages.headerTagline', 'Audition & Casting Inquiries')}</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
            {user?.role === 'artist' ? t('messages.artistInboxTitle', 'Casting & Mentor Inbox') : t('messages.producerInboxTitle', 'Producer & Talent Inbox')}
          </h1>
          {user?.role === 'artist' && (
            <p className="text-xs text-muted mt-1">
              {t('messages.artistPrivacyNote', 'Direct conversations with Producers, Casting Directors, and Mentors. Artist-to-artist messaging is disabled for privacy.')}
            </p>
          )}
        </div>
        <Badge variant="saffron" size="xs">
          {t('messages.directEncrypted', 'Direct & Encrypted')}
        </Badge>
      </div>

      {/* Inbox Split Pane */}
      <div className="grid grid-cols-1 md:grid-cols-12 rounded-card border border-line bg-surface shadow-warm overflow-hidden h-[650px]">
        
        {/* Threads List (4 cols) */}
        <div className="md:col-span-4 border-r border-line flex flex-col bg-surface-2">
          <div className="p-4 border-b border-line">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('messages.searchPlaceholder', 'Search conversations...')}
                className="w-full pl-9 pr-3 py-2 bg-surface border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-line">
            {loadingThreads ? (
              <div className="p-8 text-center text-xs text-muted">
                <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                {t('messages.loadingConversations', 'Loading conversations...')}
              </div>
            ) : filteredThreads.length > 0 ? (
              filteredThreads.map((thread) => {
                const isActive = activeContact?.contact_id === thread.contact_id;
                return (
                  <div
                    key={thread.contact_id}
                    onClick={() => setActiveContact(thread)}
                    className={`p-4 cursor-pointer transition-colors flex items-start gap-3 ${
                      isActive
                        ? 'bg-surface border-l-2 border-accent'
                        : 'hover:bg-surface/50'
                    }`}
                  >
                    <img
                      src={thread.contact_avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"}
                      alt={thread.contact_name}
                      className="w-10 h-10 rounded-full object-cover border border-line flex-shrink-0 bg-surface"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-ink truncate">
                          {thread.contact_name}
                        </span>
                        <span className="text-[10px] text-muted">
                          {thread.last_message_at ? (thread.last_message_at === t('messages.justNow', 'Just now') ? thread.last_message_at : formatDate(thread.last_message_at, { month: 'short', day: 'numeric' })) : ''}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted line-clamp-1 leading-relaxed font-light">
                        {thread.last_message}
                      </p>
                    </div>
                    {thread.unread_count > 0 && (
                      <span className="w-2 h-2 rounded-full bg-accent flex-shrink-0 mt-2" />
                    )}
                  </div>
                );
              })
            ) : (
              <div className="p-8 text-center text-xs text-muted">
                <Inbox className="w-8 h-8 text-muted mx-auto mb-2 opacity-50" />
                {t('messages.noThreads', 'No active message threads found.')}
              </div>
            )}
          </div>
        </div>

        {/* Conversation Thread (8 cols) */}
        <div className="md:col-span-8 flex flex-col bg-surface">
          
          {activeContact ? (
            <>
              {/* Thread Header */}
              <div className="p-4 border-b border-line flex items-center justify-between bg-surface-2">
                <div className="flex items-center gap-3">
                  <img
                    src={activeContact.contact_avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"}
                    alt={activeContact.contact_name}
                    className="w-10 h-10 rounded-full object-cover border border-line bg-surface"
                  />
                  <div>
                    <h3 className="font-serif text-sm font-bold text-ink">
                      {activeContact.contact_name}
                    </h3>
                    <p className="text-[11px] text-accent-text font-medium capitalize">
                      {translateLabel(activeContact.contact_role || 'ensembleMember')} • {t('messages.regionalProduction', 'Regional Production')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => setCallState({ mode: 'outgoing', callType: 'audio', peerId: activeContact.contact_id, peerName: activeContact.contact_name })}
                    aria-label={t('calls.audioCall', 'Audio Call')}
                  >
                    <Phone className="w-3.5 h-3.5 mr-1" /> {t('calls.audioBtn', 'Audio')}
                  </Button>
                  <Button
                    variant="primary"
                    size="xs"
                    onClick={() => setCallState({ mode: 'outgoing', callType: 'video', peerId: activeContact.contact_id, peerName: activeContact.contact_name })}
                    aria-label={t('calls.videoCall', 'Video Call')}
                  >
                    <Video className="w-3.5 h-3.5 mr-1" /> {t('calls.videoBtn', 'Video')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={async () => {
                      await api.request(`/messages/block/${activeContact.contact_id}`, { method: 'POST' });
                      showToast(t('messages.userBlocked', 'User blocked.'), 'info');
                    }}
                    aria-label={t('messages.blockUser', 'Block User')}
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* In-conversation search */}
              <div className="px-4 py-2 border-b border-line bg-surface flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-muted" />
                <input
                  type="text"
                  value={inChatSearch}
                  onChange={(e) => setInChatSearch(e.target.value)}
                  placeholder={t('messages.searchInChat', 'Search in this conversation...')}
                  className="flex-1 bg-transparent text-xs text-ink focus:outline-none"
                />
                {peerTyping && (
                  <span className="text-[11px] text-accent-text italic">{t('messages.typing', 'Typing...')}</span>
                )}
              </div>

              {/* Messages Scroll Area */}
              <div className="flex-1 p-6 overflow-y-auto space-y-4">
                {loadingMessages ? (
                  <div className="py-12 text-center text-xs text-muted">
                    <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    {t('messages.loadingHistory', 'Loading conversation history...')}
                  </div>
                ) : messages.length > 0 ? (
                  messages
                    .filter((m) => !inChatSearch.trim() || m.content?.toLowerCase().includes(inChatSearch.toLowerCase()))
                    .map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.is_me ? 'items-end' : 'items-start'}`}
                    >
                      <div className="text-[10px] text-muted mb-1 px-1 font-medium flex items-center gap-1">
                        <span>{m.sender_name} • {m.created_at}</span>
                        {m.is_me && (m.is_read ? <CheckCheck className="w-3 h-3 text-emerald-600" /> : <Check className="w-3 h-3 text-muted" />)}
                      </div>
                      <div
                        className={`max-w-md p-3.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                          m.is_me
                            ? 'bg-accent text-ink font-medium rounded-tr-xs'
                            : 'bg-surface-2 border border-line text-ink rounded-tl-xs'
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-16 text-center text-xs text-muted">
                    <Sparkles className="w-8 h-8 text-accent-text mx-auto mb-2 opacity-60" />
                    <p className="font-serif font-bold text-ink text-sm mb-1">{t('messages.beginCollaboration', 'Begin direct collaboration')}</p>
                    <p className="font-light">{t('messages.shareNotesHint', 'Share audition notes, script sides, or scheduled reading dates.')}</p>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply Composer */}
              <form onSubmit={handleSendMessage} className="p-4 border-t border-line bg-surface-2 flex gap-3">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={t('messages.typePlaceholder', 'Type your message or schedule update...')}
                  className="flex-1 px-4 py-2.5 bg-surface border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent"
                />
                <Button variant="primary" size="md" type="submit" disabled={!newMessage.trim() || sending}>
                  <Send className="w-4 h-4 mr-1.5" /> {sending ? t('messages.sending', 'Sending...') : t('messages.send', 'Send')}
                </Button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted">
              <MessageSquare className="w-12 h-12 text-muted mb-3 opacity-40" />
              <h3 className="font-serif text-lg font-bold text-ink mb-1">{t('messages.selectConversation', 'Select a Conversation')}</h3>
              <p className="text-xs max-w-sm">{t('messages.selectConversationHint', 'Choose an artist or producer thread on the left to read and send audition messages.')}</p>
            </div>
          )}

        </div>

      </div>

      {callState && (
        <CallModal
          isOpen={Boolean(callState)}
          mode={callState.mode}
          callType={callState.callType}
          peerId={callState.peerId}
          peerName={callState.peerName}
          incomingOffer={callState.incomingOffer}
          wsRef={wsRef}
          iceServers={iceServers}
          onClose={() => setCallState(null)}
          onError={(msg) => showToast(msg, 'error')}
        />
      )}

    </div>
  );
};
