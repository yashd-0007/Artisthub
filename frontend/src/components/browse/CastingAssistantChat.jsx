import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Send, 
  RotateCcw, 
  X, 
  Plus, 
  Check, 
  Copy, 
  SlidersHorizontal,
  Bot,
  User,
  HelpCircle,
  ArrowRight,
  BookmarkCheck,
  SplitSquareVertical
} from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { useLanguage } from '../../context/LanguageContext';
import api from '../../services/api';

const EXAMPLE_PROMPT_KEYS = [
  { key: 'copilot.example1', fallback: 'Marathi-speaking female actor from Pune with theatre experience' },
  { key: 'copilot.example2', fallback: 'Cinematographer in Mumbai available this month' },
  { key: 'copilot.example3', fallback: 'Hindustani classical vocalist' },
  { key: 'copilot.example4', fallback: 'High-energy action actor & Lavani dancer' },
];

export const CastingAssistantChat = ({
  criteria,
  onCriteriaChange,
  activeArtistIds = [],
  activeArtists = [],
  onRerank,
  onCompare,
  isMobileDrawer = false,
  onCloseMobileDrawer
}) => {
  const { t, translateLabel } = useLanguage();
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      contentKey: 'copilot.welcomeMessage',
      content: 'Namaskar! I am your AI Casting Assistant. Describe the character or technician you need in plain Marathi, Hindi, or English—including discipline, regional hub, dialect, or stage credits.',
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedDraftIndex, setCopiedDraftIndex] = useState(null);
  const [showAddChipInput, setShowAddChipInput] = useState(false);
  const [newChipText, setNewChipText] = useState('');
  const [newChipType, setNewChipType] = useState('must_have'); // 'must_have' | 'nice_to_have'

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Handle sending a message
  const handleSendMessage = async (textToSend = null) => {
    const text = (textToSend || inputValue).trim();
    if (!text || loading) return;

    const userMsgId = `user-${Date.now()}`;
    const userMessage = {
      id: userMsgId,
      role: 'user',
      content: text,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    if (!textToSend) setInputValue('');
    setLoading(true);

    try {
      // Build history for backend
      const historyPayload = messages.map(m => ({
        role: m.role,
        content: m.content
      }));

      const res = await api.copilotChat({
        message: text,
        history: historyPayload,
        currentCriteria: criteria,
        activeArtistIds: activeArtistIds
      });

      const assistantMsg = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.reply || t('copilot.criteriaUpdated', 'Casting criteria updated.'),
        criteria: res.criteria,
        action_type: res.action_type,
        action_payload: res.action_payload,
        relaxation_suggestions: res.relaxation_suggestions || [],
        mode: res.mode,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMsg]);

      // If criteria changed, notify parent
      if (res.criteria) {
        onCriteriaChange(res.criteria);
      }

      // Handle specific action payloads
      if (res.action_type === 'rerank' && onRerank) {
        onRerank('theatre_credits');
      } else if (res.action_type === 'compare' && onCompare && res.action_payload?.comparison) {
        onCompare(res.action_payload.comparison);
      }

    } catch (err) {
      console.error("Casting assistant chat error:", err);
      const isQuotaError = err?.status === 403 || err?.message?.toLowerCase().includes('limit') || err?.message?.toLowerCase().includes('quota') || err?.message?.toLowerCase().includes('upgrade');
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: isQuotaError
            ? `${err.message || t('copilot.quotaExceededMsg', 'You have reached your daily AI search quota (5/day) on the Free tier. Upgrade for 50/day or Unlimited searches.')}`
            : t('copilot.errorRetryMsg', 'I had trouble processing that request. Please try rephrasing or use the chips below.'),
          isQuotaError: isQuotaError,
          timestamp: new Date()
        }
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        contentKey: 'copilot.resetMessage',
        content: 'Conversation reset. How can I assist with your casting requirements today?',
        timestamp: new Date()
      }
    ]);
    // Reset criteria to empty
    onCriteriaChange({
      profession: null,
      gender: null,
      languages: [],
      locations: [],
      experience_types: [],
      skills: [],
      availability: null,
      must_have: [],
      nice_to_have: []
    });
  };

  // Remove a chip and instantly re-run search
  const handleRemoveChip = (chipValue, category) => {
    const updated = { ...criteria };

    if (category === 'profession' && updated.profession === chipValue) {
      updated.profession = null;
    } else if (category === 'gender' && (updated.gender === chipValue || `Gender: ${updated.gender}` === chipValue)) {
      updated.gender = null;
    } else if (category === 'language') {
      updated.languages = updated.languages.filter(l => l !== chipValue);
    } else if (category === 'location') {
      updated.locations = updated.locations.filter(l => l !== chipValue);
    } else if (category === 'experience_type') {
      updated.experience_types = updated.experience_types.filter(e => e !== chipValue);
    } else if (category === 'skill') {
      updated.skills = updated.skills.filter(s => s !== chipValue);
    } else if (category === 'availability') {
      updated.availability = null;
    }

    // Also remove from must_have or nice_to_have
    updated.must_have = (updated.must_have || []).filter(item => item !== chipValue);
    updated.nice_to_have = (updated.nice_to_have || []).filter(item => item !== chipValue);

    onCriteriaChange(updated);
  };

  // Add custom chip
  const handleAddCustomChip = () => {
    const trimmed = newChipText.trim();
    if (!trimmed) return;

    const updated = { ...criteria };
    if (newChipType === 'must_have') {
      updated.must_have = [...(updated.must_have || []), trimmed];
    } else {
      updated.nice_to_have = [...(updated.nice_to_have || []), trimmed];
    }

    // Auto-detect if it maps to city or language or skill
    const lower = trimmed.toLowerCase();
    if (['pune', 'mumbai', 'kolhapur', 'nashik', 'nagpur', 'satara'].includes(lower)) {
      const city = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
      if (!updated.locations.includes(city)) updated.locations.push(city);
    } else if (['marathi', 'hindi', 'english', 'gujarati', 'konkani'].includes(lower)) {
      const lang = trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
      if (!updated.languages.includes(lang)) updated.languages.push(lang);
    } else if (lower.includes('theatre') || lower.includes('stage')) {
      if (!updated.experience_types.includes('theatre')) updated.experience_types.push('theatre');
    } else {
      if (!updated.skills.includes(trimmed)) updated.skills.push(trimmed);
    }

    setNewChipText('');
    setShowAddChipInput(false);
    onCriteriaChange(updated);
  };

  const handleCopyDraft = (text, index) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedDraftIndex(index);
      setTimeout(() => setCopiedDraftIndex(null), 2000);
    }
  };

  // Compile all visible criteria chips with metadata
  const activeChips = [];
  if (criteria.profession) {
    activeChips.push({ rawValue: criteria.profession, label: translateLabel(criteria.profession), type: 'must_have', category: 'profession' });
  }
  if (criteria.gender) {
    activeChips.push({ rawValue: criteria.gender, label: `${t('copilot.genderPrefix', 'Gender')}: ${translateLabel(criteria.gender)}`, type: 'nice_to_have', category: 'gender' });
  }
  (criteria.languages || []).forEach(l => {
    activeChips.push({ rawValue: l, label: translateLabel(l), type: 'must_have', category: 'language' });
  });
  (criteria.locations || []).forEach(loc => {
    activeChips.push({ rawValue: loc, label: translateLabel(loc), type: 'nice_to_have', category: 'location' });
  });
  (criteria.experience_types || []).forEach(exp => {
    activeChips.push({ rawValue: exp, label: exp === 'theatre' ? t('copilot.theatreExperience', 'Theatre Experience') : `${translateLabel(exp)} ${t('copilot.creditSuffix', 'credit')}`, type: 'must_have', category: 'experience_type' });
  });
  (criteria.skills || []).forEach(s => {
    activeChips.push({ rawValue: s, label: s, type: 'must_have', category: 'skill' });
  });
  if (criteria.availability) {
    activeChips.push({ rawValue: criteria.availability, label: translateLabel(criteria.availability), type: 'nice_to_have', category: 'availability' });
  }

  return (
    <aside
      className={`flex flex-col bg-surface border border-line rounded-card shadow-warm overflow-hidden ${
        isMobileDrawer ? 'h-full' : 'sticky top-24 h-[calc(100vh-7.5rem)]'
      }`}
      aria-label={t('copilot.ariaLabel', 'Conversational AI Casting Assistant')}
    >
      {/* Header */}
      <div className="p-3.5 px-4 bg-surface border-b border-line flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-accent/20 border border-accent/40 flex items-center justify-center text-accent-text">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <div>
            <h2 className="font-serif text-sm font-bold text-ink flex items-center gap-1.5 leading-none">
              <span>{t('copilot.title', 'Casting Copilot')}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/15 text-accent-text font-sans font-semibold">
                {t('copilot.aiBadge', 'AI')}
              </span>
            </h2>
            <p className="text-[10px] text-muted font-normal mt-0.5">
              {t('copilot.subtitle', 'Marathi, Hindi & Regional NLP')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleClearChat}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer"
            title={t('copilot.resetTitle', 'Reset Chat & Criteria')}
            aria-label={t('copilot.resetTitle', 'Reset Chat & Criteria')}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          {isMobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobileDrawer}
              className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface-2 cursor-pointer"
              aria-label={t('copilot.closeAssistant', 'Close Assistant')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ACTIVE EDITABLE CHIPS PANEL */}
      <div className="px-3.5 py-2.5 bg-surface-2/70 border-b border-line text-xs">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3 text-accent-text" />
            {t('copilot.activeCriteria', 'Active Extracted Criteria')}
          </span>
          <button
            type="button"
            onClick={() => setShowAddChipInput(!showAddChipInput)}
            className="text-[10px] text-accent-text hover:underline flex items-center gap-0.5 font-semibold cursor-pointer"
          >
            <Plus className="w-3 h-3" /> {t('copilot.addChipBtn', 'Add Chip')}
          </button>
        </div>

        {/* Quick Add Chip Field */}
        {showAddChipInput && (
          <div className="mb-2 p-2 bg-surface rounded-xl border border-line flex items-center gap-1.5 animate-in fade-in duration-150">
            <input
              type="text"
              value={newChipText}
              onChange={(e) => setNewChipText(e.target.value)}
              placeholder={t('copilot.addChipPlaceholder', 'e.g. Pune, Kathak, Marathi...')}
              className="flex-1 px-2 py-1 text-xs bg-surface-2 border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
              onKeyDown={(e) => e.key === 'Enter' && handleAddCustomChip()}
            />
            <select
              value={newChipType}
              onChange={(e) => setNewChipType(e.target.value)}
              className="text-[10px] px-1.5 py-1 bg-surface-2 border border-line rounded-lg text-ink cursor-pointer"
            >
              <option value="must_have">{t('copilot.mustHave', 'Must-Have')}</option>
              <option value="nice_to_have">{t('copilot.niceToHave', 'Nice-To-Have')}</option>
            </select>
            <button
              type="button"
              onClick={handleAddCustomChip}
              className="p-1 rounded-lg bg-accent text-ink text-xs font-bold px-2 cursor-pointer hover:bg-accent-hover"
            >
              {t('copilot.addBtn', 'Add')}
            </button>
          </div>
        )}

        {/* Chips Flow */}
        {activeChips.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
            {activeChips.map((chip, idx) => (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium border shadow-2xs transition-all ${
                  chip.type === 'must_have'
                    ? 'bg-accent/15 text-accent-text border-accent/40'
                    : 'bg-surface text-ink border-line'
                }`}
              >
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveChip(chip.rawValue, chip.category)}
                  className="p-0.5 hover:bg-ink/10 rounded-full cursor-pointer text-muted hover:text-ink transition-colors"
                  title={t('copilot.removeChipTitle', 'Remove {{label}}', { label: chip.label })}
                  aria-label={t('copilot.removeChipTitle', 'Remove {{label}}', { label: chip.label })}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[11px] text-muted italic">
            {t('copilot.noActiveCriteria', 'No criteria active. Type your requirement below to start filtering.')}
          </p>
        )}
      </div>

      {/* CHAT MESSAGES STREAM */}
      <div className="flex-1 p-3.5 space-y-3.5 overflow-y-auto">
        {messages.map((msg, index) => (
          <div
            key={msg.id || index}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[92%] p-3 rounded-2xl text-xs leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-accent text-ink font-medium rounded-tr-xs shadow-xs'
                  : 'bg-surface-2 border border-line text-ink rounded-tl-xs shadow-xs'
              }`}
            >
              {/* Message text */}
              <p className="whitespace-pre-wrap">{msg.contentKey ? t(msg.contentKey, msg.content) : msg.content}</p>

              {/* Action Payload Render: Outreach Draft */}
              {msg.action_type === 'draft_outreach' && msg.action_payload?.draft && (
                <div className="mt-2.5 p-2.5 bg-surface rounded-xl border border-line space-y-2 text-left">
                  <div className="flex items-center justify-between text-[10px] text-accent-text font-bold">
                    <span>{t('copilot.draftedLetterTitle', 'Drafted Audition Letter')}</span>
                    <button
                      type="button"
                      onClick={() => handleCopyDraft(msg.action_payload.draft, index)}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-surface-2 border border-line hover:border-accent text-ink cursor-pointer"
                    >
                      {copiedDraftIndex === index ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" /> {t('copilot.copied', 'Copied!')}
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> {t('copilot.copy', 'Copy')}
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="text-[11px] text-muted whitespace-pre-wrap font-sans bg-surface-2 p-2 rounded-lg border border-line/60">
                    {msg.action_payload.draft}
                  </pre>
                </div>
              )}

              {/* Action Payload Render: Candidate Comparison */}
              {msg.action_type === 'compare' && msg.action_payload?.comparison && (
                <div className="mt-2.5 p-2 bg-surface rounded-xl border border-line space-y-2 text-left">
                  <div className="text-[10px] font-bold text-accent-text uppercase tracking-wider">
                    {t('copilot.candidateComparison', 'Candidate Comparison')}
                  </div>
                  <div className="space-y-2">
                    {msg.action_payload.comparison.map((cand, cIdx) => (
                      <div key={cIdx} className="p-2 rounded-lg bg-surface-2 border border-line/70 text-[11px] space-y-1">
                        <div className="font-bold text-ink">{cand.name} ({translateLabel(cand.city)})</div>
                        <div className="text-[10px] text-muted">{t('copilot.craftLabel', 'Craft')}: {cand.professions?.map(p => translateLabel(p)).join(', ')}</div>
                        {cand.theatre_credits?.length > 0 && (
                          <div className="text-[10px] text-emerald-800">
                            <strong>{t('copilot.stageLabel', 'Stage')}:</strong> {cand.theatre_credits.slice(0, 2).join(' • ')}
                          </div>
                        )}
                        {cand.screen_credits?.length > 0 && (
                          <div className="text-[10px] text-muted">
                            <strong>{t('copilot.screenLabel', 'Screen')}:</strong> {cand.screen_credits.slice(0, 2).join(' • ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quota Exceeded Upgrade Banner */}
              {msg.isQuotaError && (
                <div className="mt-3 pt-2.5 border-t border-line/60">
                  <a
                    href="/pricing?role=producer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent hover:bg-accent-hover text-ink font-bold text-xs shadow-xs transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('copilot.upgradeQuotaBtn', 'Upgrade for 50/day or Unlimited Searches')}</span>
                  </a>
                </div>
              )}

              {/* Relaxation Suggestions */}
              {msg.relaxation_suggestions && msg.relaxation_suggestions.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-line/60 space-y-1.5 text-left">
                  <span className="text-[10px] font-bold text-accent-text flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> {t('copilot.broadenSuggestions', 'Suggestions to broaden results:')}
                  </span>
                  <div className="flex flex-col gap-1">
                    {msg.relaxation_suggestions.map((sug, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => handleSendMessage(sug)}
                        className="text-left text-[11px] text-muted hover:text-ink hover:underline flex items-start gap-1 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3 text-accent-text flex-shrink-0 mt-0.5" />
                        <span>{sug}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <span className="text-[9px] text-muted mt-1 px-1">
              {msg.role === 'user' ? t('copilot.senderYou', 'You') : t('copilot.senderAssistant', 'Assistant')}
            </span>
          </div>
        ))}

        {/* Animated Typing Indicator */}
        {loading && (
          <div className="flex flex-col items-start animate-in fade-in duration-150">
            <div className="p-3 rounded-2xl rounded-tl-xs bg-surface-2 border border-line flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce [animation-delay:-0.3s]" />
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce [animation-delay:-0.15s]" />
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce" />
            </div>
            <span className="text-[9px] text-muted mt-1 px-1">{t('copilot.evaluatingProfiles', 'Evaluating candidate profiles...')}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* CLICKABLE EXAMPLE PROMPTS (Always accessible quick suggestions) */}
      <div className="p-2.5 px-3 bg-surface border-t border-line/70">
        <div className="text-[10px] font-semibold text-muted mb-1.5 flex items-center gap-1">
          <HelpCircle className="w-3 h-3 text-accent-text" /> {t('copilot.suggestedInquiries', 'Suggested Inquiries:')}
        </div>
        <div className="flex flex-wrap gap-1">
          {EXAMPLE_PROMPT_KEYS.map((item, pIdx) => {
            const promptText = t(item.key, item.fallback);
            return (
              <button
                key={pIdx}
                type="button"
                disabled={loading}
                onClick={() => handleSendMessage(promptText)}
                className="text-[10px] px-2 py-1 rounded-lg bg-surface-2 border border-line hover:border-accent text-ink/80 hover:text-ink transition-colors text-left truncate max-w-full cursor-pointer disabled:opacity-50"
              >
                {promptText}
              </button>
            );
          })}
        </div>
      </div>

      {/* INPUT BAR */}
      <div className="p-3 bg-surface border-t border-line">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="relative flex items-center"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={loading}
            placeholder={t('copilot.inputPlaceholder', 'Type requirements (e.g. Marathi actor Pune theatre)...')}
            className="w-full pl-3 pr-10 py-2.5 bg-surface-2 border border-line rounded-xl text-xs text-ink placeholder-muted focus-visible:outline-none focus-visible:border-accent font-medium disabled:opacity-60 transition-colors"
          />
          <button
            type="submit"
            disabled={loading || !inputValue.trim()}
            className="absolute right-1.5 p-1.5 rounded-lg bg-accent text-ink hover:bg-accent-hover disabled:opacity-40 disabled:hover:bg-accent transition-colors cursor-pointer"
            aria-label={t('copilot.sendAria', 'Send message to casting assistant')}
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted px-1">
          <span>{t('copilot.pressEnter', 'Press Enter to send')}</span>
          <span className="text-[9px]">English • मराठी • हिंदी</span>
        </div>
      </div>
    </aside>
  );
};
