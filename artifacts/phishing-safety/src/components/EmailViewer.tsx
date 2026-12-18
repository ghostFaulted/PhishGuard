import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  CircleHelp,
  FileText,
  FileWarning,
  Inbox,
  Lock,
  PhoneCall,
  Play,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import './EmailViewer.css';

export type InspectionZone = 'sender' | 'link' | 'attachment' | 'verify';
export type GmailActionType = 'archive' | 'report' | 'delete' | 'click-link' | 'verify';

export interface GuidedCoachmark {
  zone: InspectionZone;
  stepNumber: number;
  totalSteps: number;
  hint: string;
}

export interface EmailLinkItem {
  label: string;
  realUrl: string;
  httpsNote: string;
  isSuspicious: boolean;
  suspiciousDomainPart?: string;
}

export interface EmailAttachmentItem {
  displayName: string;
  realName: string;
  size: string;
  explanation: string;
  isSuspicious: boolean;
}

export interface EmailVoiceNoteItem {
  title: string;
  durationLabel: string;
  speechText: string;
  transcript: string;
  warningNote: string;
}

export interface EmailBodySegment {
  text: string;
  redFlagLabel?: string;
}

export interface EmailMessageData {
  id: string;
  senderName: string;
  senderEmail: string;
  senderFlagPart?: string;
  senderFlagLabel?: string;
  senderExplanation: string;
  recipient: string;
  subject: string;
  date: string;
  bodyParagraphs: EmailBodySegment[][];
  link?: EmailLinkItem;
  attachment?: EmailAttachmentItem;
  voiceNote?: EmailVoiceNoteItem;
  verifyExplanation: string;
}

export interface EmailViewerProps {
  email: EmailMessageData;
  mode?: 'tutorial' | 'scenario';
  activeCoachmark?: GuidedCoachmark | null;
  activatedZones?: Partial<Record<InspectionZone, boolean>>;
  onZoneActivate?: (zone: InspectionZone) => void;
  selectedAction?: GmailActionType | null;
  onGmailAction?: (action: GmailActionType) => void;
  onOpenGlossary?: () => void;
  showRedFlags?: boolean;
}

function getInitials(name: string): string {
  const words = name.replace(/[—–-].*$/, '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function renderWithHighlight(value: string, flagPart?: string, highlight?: boolean) {
  if (!highlight || !flagPart || !value.includes(flagPart)) {
    return <span className="gmail-mono">{value}</span>;
  }
  const index = value.indexOf(flagPart);
  const before = value.slice(0, index);
  const after = value.slice(index + flagPart.length);
  return (
    <span className="gmail-mono">
      {before}
      <mark className="gmail-flag-mark">{flagPart}</mark>
      {after}
    </span>
  );
}

const ACTION_STATUS_LABELS: Record<GmailActionType, string> = {
  report: 'Zgłoszono jako phishing',
  archive: 'Przeniesiono do Archiwum',
  delete: 'Usunięto wiadomość',
  verify: 'Zweryfikowano innym kanałem',
  'click-link': 'Kliknięto link w wiadomości',
};

export function EmailViewer({
  email,
  mode = 'scenario',
  activeCoachmark = null,
  activatedZones = {},
  onZoneActivate,
  selectedAction = null,
  onGmailAction,
  onOpenGlossary,
  showRedFlags = false,
}: EmailViewerProps) {
  const [senderOpen, setSenderOpen] = useState(false);
  const [linkHovered, setLinkHovered] = useState(false);
  const [linkPinned, setLinkPinned] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [tutorialToolbarHint, setTutorialToolbarHint] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function';

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech synthesis cancel errors
      }
    }
    setIsSpeaking(false);
  }, []);

  useEffect(() => {
    setSenderOpen(false);
    setLinkHovered(false);
    setLinkPinned(false);
    setAttachmentOpen(false);
    setVerifyOpen(false);
    setTutorialToolbarHint(null);
    setSpeechStatus(null);
    stopSpeech();
    return () => {
      stopSpeech();
    };
  }, [email.id, stopSpeech]);

  const isTarget = (zone: InspectionZone) => activeCoachmark?.zone === zone;

  const handleSenderToggle = () => {
    setSenderOpen((prev) => !prev);
    onZoneActivate?.('sender');
  };

  const handleLinkHover = (hovering: boolean) => {
    setLinkHovered(hovering);
    if (hovering && mode === 'tutorial') {
      onZoneActivate?.('link');
    }
  };

  const handleLinkClick = () => {
    if (mode === 'tutorial') {
      setLinkPinned((prev) => !prev);
      onZoneActivate?.('link');
      return;
    }
    setLinkPinned(true);
    onZoneActivate?.('link');
    onGmailAction?.('click-link');
  };

  const handleAttachmentToggle = () => {
    setAttachmentOpen((prev) => !prev);
    onZoneActivate?.('attachment');
  };

  const handleVerifyClick = () => {
    setVerifyOpen((prev) => (mode === 'scenario' ? true : !prev));
    onZoneActivate?.('verify');
    if (mode === 'scenario') {
      onGmailAction?.('verify');
    }
  };

  const handleToolbarAction = (action: 'archive' | 'report' | 'delete') => {
    if (mode === 'tutorial') {
      const label =
        action === 'report'
          ? 'W ćwiczeniach ten przycisk zgłasza phishing.'
          : action === 'archive'
            ? 'W ćwiczeniach ten przycisk archiwizuje wiadomość.'
            : 'W ćwiczeniach ten przycisk usuwa wiadomość.';
      setTutorialToolbarHint(label);
      return;
    }
    onGmailAction?.(action);
  };

  const handleToggleVoice = () => {
    if (!email.voiceNote) return;

    if (isSpeaking) {
      stopSpeech();
      return;
    }

    if (!speechSupported) {
      setSpeechStatus('Brak syntezy mowy w przeglądarce — przeczytaj transkrypcję poniżej.');
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(email.voiceNote.speechText);
      utterance.lang = 'pl-PL';
      utterance.rate = 0.98;

      const voices = window.speechSynthesis.getVoices();
      const polishVoice = voices.find((voice) =>
        voice.lang.toLowerCase().startsWith('pl'),
      );
      if (polishVoice) {
        utterance.voice = polishVoice;
      }

      utterance.onstart = () => {
        setIsSpeaking(true);
        setSpeechStatus(null);
      };
      utterance.onend = () => {
        setIsSpeaking(false);
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setSpeechStatus('Nie udało się odtworzyć głosu — przeczytaj transkrypcję poniżej.');
      };

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
      setSpeechStatus('Odtwarzanie niedostępne — sprawdź transkrypcję poniżej.');
    }
  };

  const showSenderDetails = senderOpen || showRedFlags;
  const showUrlPreview = Boolean(email.link) && (linkHovered || linkPinned || showRedFlags);
  const showAttachmentDetails =
    Boolean(email.attachment) &&
    (attachmentOpen || (showRedFlags && Boolean(email.attachment?.isSuspicious)));

  const activeFolder: 'inbox' | 'spam' | 'archive' =
    selectedAction === 'report'
      ? 'spam'
      : selectedAction === 'archive'
        ? 'archive'
        : 'inbox';

  const statusText =
    selectedAction
      ? ACTION_STATUS_LABELS[selectedAction]
      : tutorialToolbarHint ?? null;

  return (
    <div className="gmail-frame" data-testid={`email-viewer-${email.id}`}>
      <aside className="gmail-sidebar" aria-label="Foldery poczty">
        <div className={`gmail-folder${activeFolder === 'inbox' ? ' is-active' : ''}`}>
          <Inbox size={16} aria-hidden="true" />
          <span>Odebrane</span>
          {activeFolder === 'inbox' && selectedAction !== 'delete' && (
            <span className="gmail-folder-count">1</span>
          )}
        </div>
        <div className={`gmail-folder${activeFolder === 'spam' ? ' is-active is-spam' : ''}`}>
          <ShieldAlert size={16} aria-hidden="true" />
          <span>Spam / Zgłoszone</span>
          {activeFolder === 'spam' && <span className="gmail-folder-count">1</span>}
        </div>
        <div className={`gmail-folder${activeFolder === 'archive' ? ' is-active' : ''}`}>
          <Archive size={16} aria-hidden="true" />
          <span>Archiwum</span>
          {activeFolder === 'archive' && <span className="gmail-folder-count">1</span>}
        </div>
      </aside>

      <div className="gmail-main">
        <div className="gmail-toolbar" role="toolbar" aria-label="Akcje wiadomości">
          <div className="gmail-toolbar-actions">
            <button
              type="button"
              className={`gmail-action-btn${selectedAction === 'archive' ? ' is-selected' : ''}`}
              onClick={() => handleToolbarAction('archive')}
              aria-pressed={selectedAction === 'archive'}
              data-testid="gmail-action-archive"
            >
              <Archive size={16} aria-hidden="true" />
              <span>Archiwizuj</span>
            </button>
            <button
              type="button"
              className={`gmail-action-btn is-report${selectedAction === 'report' ? ' is-selected' : ''}`}
              onClick={() => handleToolbarAction('report')}
              aria-pressed={selectedAction === 'report'}
              data-testid="gmail-action-report"
            >
              <ShieldAlert size={16} aria-hidden="true" />
              <span>Zgłoś phishing</span>
            </button>
            <button
              type="button"
              className={`gmail-action-btn${selectedAction === 'delete' ? ' is-selected' : ''}`}
              onClick={() => handleToolbarAction('delete')}
              aria-pressed={selectedAction === 'delete'}
              data-testid="gmail-action-delete"
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>Usuń</span>
            </button>
          </div>

          {statusText && (
            <span className="gmail-toolbar-status" role="status" aria-live="polite">
              {statusText}
            </span>
          )}
        </div>

        {activeCoachmark && (
          <div
            className="gmail-coachmark"
            role="status"
            aria-live="polite"
            data-testid="gmail-coachmark"
          >
            <span className="gmail-coachmark-step">
              {activeCoachmark.stepNumber}/{activeCoachmark.totalSteps}
            </span>
            <span className="gmail-coachmark-text">{activeCoachmark.hint}</span>
          </div>
        )}

        <div className="gmail-content-split">
          <div className="gmail-message">
            <div className="gmail-header">
              <div className="gmail-subject-row">
                <h3 className="gmail-subject">{email.subject}</h3>
                <span className="gmail-inbox-tag">
                  {activeFolder === 'spam'
                    ? 'Spam'
                    : activeFolder === 'archive'
                      ? 'Archiwum'
                      : 'Odebrane'}
                </span>
              </div>

              <div className="gmail-sender-row">
                <div className="gmail-avatar" aria-hidden="true">
                  {getInitials(email.senderName)}
                </div>

                <div className="gmail-sender-info">
                  <div className="gmail-sender-top">
                    <strong className="gmail-sender-name">{email.senderName}</strong>
                    <span className="gmail-date">{email.date}</span>
                  </div>

                  <button
                    type="button"
                    className={`gmail-sender-toggle${isTarget('sender') ? ' is-coachmark-target' : ''}${activatedZones.sender ? ' is-inspected' : ''}${showRedFlags && email.senderFlagPart ? ' is-flagged' : ''}`}
                    onClick={handleSenderToggle}
                    aria-expanded={showSenderDetails}
                    aria-label="Pokaż szczegóły nadawcy"
                    data-testid="zone-sender"
                  >
                    <span>do mnie</span>
                    <ChevronDown
                      size={15}
                      aria-hidden="true"
                      className={showSenderDetails ? 'is-rotated' : undefined}
                    />
                  </button>
                </div>
              </div>

              {showSenderDetails && (
                <div
                  className={`gmail-sender-popover${email.senderFlagPart ? ' is-warning' : ''}`}
                  data-testid="sender-details"
                >
                  <dl className="gmail-meta-list">
                    <div>
                      <dt>od:</dt>
                      <dd>
                        {email.senderName}{' '}
                        &lt;
                        {renderWithHighlight(
                          email.senderEmail,
                          email.senderFlagPart,
                          Boolean(email.senderFlagPart),
                        )}
                        &gt;
                      </dd>
                    </div>
                    <div>
                      <dt>do:</dt>
                      <dd>{email.recipient}</dd>
                    </div>
                    <div>
                      <dt>data:</dt>
                      <dd>{email.date}</dd>
                    </div>
                  </dl>
                  {showRedFlags && email.senderFlagLabel && (
                    <div className="gmail-flag-pill">
                      <AlertTriangle size={13} aria-hidden="true" />
                      <span>{email.senderFlagLabel}</span>
                    </div>
                  )}
                  <p className="gmail-detail-note">{email.senderExplanation}</p>
                </div>
              )}
            </div>

            <div className="gmail-body">
              {email.bodyParagraphs.map((paragraph, pIdx) => (
                <p key={pIdx}>
                  {paragraph.map((segment, sIdx) =>
                    showRedFlags && segment.redFlagLabel ? (
                      <span key={sIdx}>
                        <mark className="gmail-flag-mark">{segment.text}</mark>
                        <span className="gmail-flag-pill is-inline">
                          <AlertTriangle size={12} aria-hidden="true" />
                          {segment.redFlagLabel}
                        </span>
                      </span>
                    ) : (
                      <span key={sIdx}>{segment.text}</span>
                    ),
                  )}
                </p>
              ))}

              {email.voiceNote && (
                <div className="gmail-voice-card" data-testid="voice-note-player">
                  <div className="gmail-voice-top">
                    <button
                      type="button"
                      className="gmail-voice-play"
                      onClick={handleToggleVoice}
                      aria-pressed={isSpeaking}
                      data-testid="button-voice-toggle"
                    >
                      {isSpeaking ? (
                        <>
                          <Square size={14} aria-hidden="true" /> Zatrzymaj
                        </>
                      ) : (
                        <>
                          <Play size={14} aria-hidden="true" /> Odtwórz
                        </>
                      )}
                    </button>

                    <div className="gmail-voice-info">
                      <strong>{email.voiceNote.title}</strong>
                      <span>{email.voiceNote.durationLabel} · Wiadomość głosowa</span>
                    </div>

                    <div
                      className={`gmail-waveform${isSpeaking ? ' is-playing' : ''}`}
                      aria-hidden="true"
                    >
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>

                  {speechStatus && (
                    <p className="gmail-voice-status" role="status">
                      {speechStatus}
                    </p>
                  )}

                  <div className="gmail-transcript" data-testid="voice-transcript">
                    <div className="gmail-transcript-label">
                      <Volume2 size={13} aria-hidden="true" /> Transkrypcja
                    </div>
                    <p>{email.voiceNote.transcript}</p>
                  </div>
                </div>
              )}

              {email.link && (
                <p className="gmail-link-paragraph">
                  <button
                    type="button"
                    className={`gmail-inline-link${isTarget('link') ? ' is-coachmark-target' : ''}${selectedAction === 'click-link' ? ' is-clicked' : ''}`}
                    onMouseEnter={() => handleLinkHover(true)}
                    onMouseLeave={() => handleLinkHover(false)}
                    onFocus={() => handleLinkHover(true)}
                    onBlur={() => handleLinkHover(false)}
                    onClick={handleLinkClick}
                    data-testid="zone-link"
                  >
                    {email.link.label}
                  </button>
                </p>
              )}

              {email.attachment && (
                <div className="gmail-attachments">
                  <button
                    type="button"
                    className={`gmail-attachment-tile${isTarget('attachment') ? ' is-coachmark-target' : ''}${activatedZones.attachment ? ' is-inspected' : ''}${showRedFlags && email.attachment.isSuspicious ? ' is-flagged' : ''}`}
                    onClick={handleAttachmentToggle}
                    aria-expanded={showAttachmentDetails}
                    data-testid="zone-attachment"
                  >
                    <span className="gmail-attachment-icon" aria-hidden="true">
                      {email.attachment.isSuspicious && showAttachmentDetails ? (
                        <FileWarning size={18} />
                      ) : (
                        <FileText size={18} />
                      )}
                    </span>
                    <span className="gmail-attachment-text">
                      <strong>{email.attachment.displayName}</strong>
                      <span>{email.attachment.size} · Podgląd metadanych</span>
                    </span>
                  </button>

                  {showAttachmentDetails && (
                    <div
                      className={`gmail-attachment-meta-card${email.attachment.isSuspicious ? ' is-warning' : ''}`}
                      data-testid="attachment-details"
                    >
                      <div className="gmail-attachment-realname">
                        <strong>Pełna nazwa pliku: </strong>
                        {renderWithHighlight(
                          email.attachment.realName,
                          '.pdf.exe',
                          email.attachment.isSuspicious,
                        )}
                      </div>
                      <p className="gmail-detail-note">{email.attachment.explanation}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {verifyOpen && (
            <aside className="gmail-verify-drawer" data-testid="verify-details">
              <div className="gmail-verify-head">
                <strong>
                  <PhoneCall size={15} aria-hidden="true" /> Weryfikacja kontaktu
                </strong>
                <button
                  type="button"
                  className="gmail-drawer-close"
                  onClick={() => setVerifyOpen(false)}
                  aria-label="Zamknij panel weryfikacji"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <p>{email.verifyExplanation}</p>
            </aside>
          )}
        </div>

        {showUrlPreview && email.link && (
          <div
            className={`gmail-url-status-bar${email.link.isSuspicious && (showRedFlags || linkPinned || mode === 'tutorial') ? ' is-warning' : ''}`}
            role="status"
            aria-live="polite"
            data-testid="link-preview"
          >
            <div className="gmail-url-status-line">
              <Lock size={13} aria-hidden="true" />
              {renderWithHighlight(
                email.link.realUrl,
                email.link.suspiciousDomainPart,
                email.link.isSuspicious && (showRedFlags || linkPinned || mode === 'tutorial'),
              )}
            </div>
            {(linkPinned || showRedFlags || mode === 'tutorial') && (
              <span className="gmail-url-status-note">{email.link.httpsNote}</span>
            )}
          </div>
        )}
      </div>

      <aside className="gmail-right-rail" aria-label="Narzędzia pomocnicze">
        <button
          type="button"
          className={`gmail-rail-btn${isTarget('verify') ? ' is-coachmark-target' : ''}${selectedAction === 'verify' || verifyOpen ? ' is-active' : ''}`}
          onClick={handleVerifyClick}
          aria-pressed={verifyOpen || selectedAction === 'verify'}
          data-testid="zone-verify"
        >
          <PhoneCall size={18} aria-hidden="true" />
          <span>Weryfikuj kontakt</span>
        </button>

        {onOpenGlossary && (
          <button
            type="button"
            className="gmail-rail-btn"
            onClick={onOpenGlossary}
            data-testid="gmail-open-glossary"
          >
            <CircleHelp size={18} aria-hidden="true" />
            <span>? Słowniczek</span>
          </button>
        )}
      </aside>
    </div>
  );
}
