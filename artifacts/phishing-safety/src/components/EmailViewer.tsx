import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  ChevronDown,
  FileText,
  FileWarning,
  Inbox,
  Lock,
  PhoneCall,
  Play,
  ShieldAlert,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import './EmailViewer.css';

export type InspectionZone = 'sender' | 'link' | 'attachment' | 'verify';
export type GmailActionType = 'archive' | 'report' | 'delete' | 'click-link' | 'verify';
export type EmailViewerTool =
  | 'sender'
  | 'linkPreview'
  | 'attachment'
  | 'actions'
  | 'verification'
  | 'glossary'
  | 'folders';
export type HighlightTarget = InspectionZone | 'report';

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
  flagPart?: string;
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
  replyTo?: string;
  senderFlagPart?: string;
  senderFlagLabel?: string;
  senderExplanation: string;
  recipient: string;
  subject: string;
  date: string;
  bodyParagraphs: EmailBodySegment[][];
  link?: EmailLinkItem;
  attachment?: EmailAttachmentItem;
  attachments?: EmailAttachmentItem[];
  voiceNote?: EmailVoiceNoteItem;
  verifyExplanation: string;
}

export interface EmailViewerProps {
  email: EmailMessageData;
  training?: { highlight: 'sender' | 'link' | 'attachment' | null };
  mode?: 'tutorial' | 'scenario';
  activeCoachmark?: GuidedCoachmark | null;
  highlightTarget?: HighlightTarget | null;
  activatedZones?: Partial<Record<InspectionZone, boolean>>;
  onZoneActivate?: (zone: InspectionZone) => void;
  selectedAction?: GmailActionType | null;
  onGmailAction?: (action: GmailActionType) => void;
  onOpenGlossary?: () => void;
  showRedFlags?: boolean;
  hideInspectionHints?: boolean;
  hideDetailNotes?: boolean;
  visibleTools?: readonly EmailViewerTool[];
  visibleActions?: readonly GmailActionType[];
  onAttachmentInspect?: (index: number) => void;
}

const ALL_VISIBLE_TOOLS: readonly EmailViewerTool[] = [
  'sender',
  'linkPreview',
  'attachment',
  'actions',
  'verification',
  'glossary',
  'folders',
];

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
  report: 'Zgłoszono wiadomość',
  archive: 'Zaakceptowano jako bezpieczną',
  delete: 'Usunięto wiadomość',
  verify: 'Zweryfikowano innym kanałem',
  'click-link': 'Kliknięto link w wiadomości',
};

export function EmailViewer({
  email,
  training,
  mode = 'scenario',
  activeCoachmark = null,
  highlightTarget = null,
  activatedZones = {},
  onZoneActivate,
  selectedAction = null,
  onGmailAction,
  onOpenGlossary,
  showRedFlags = false,
  hideInspectionHints = false,
  hideDetailNotes = false,
  visibleTools,
  visibleActions,
  onAttachmentInspect,
}: EmailViewerProps) {
  const [senderOpen, setSenderOpen] = useState(false);
  const [linkHovered, setLinkHovered] = useState(false);
  const [linkPinned, setLinkPinned] = useState(false);
  const [openAttachments, setOpenAttachments] = useState<Record<number, boolean>>({});
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [tutorialToolbarHint, setTutorialToolbarHint] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);
  const tools = new Set(visibleTools ?? ALL_VISIBLE_TOOLS);
  const hasTool = (tool: EmailViewerTool) => tools.has(tool);
  const actions = visibleActions ?? (['archive', 'report', 'delete'] as const);
  const toolbarActions = actions.filter(
    (action): action is 'archive' | 'report' | 'delete' =>
      action === 'archive' || action === 'report' || action === 'delete',
  );
  const revealHints = !training && (!hideInspectionHints || showRedFlags);
  const showDetailNotes = revealHints && !hideDetailNotes;
  const highlightSender = training ? training.highlight === 'sender' : revealHints;
  const highlightLink = training ? training.highlight === 'link' : revealHints;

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
    setSenderOpen(Boolean(training && activatedZones.sender));
    setLinkHovered(false);
    setLinkPinned(false);
    setOpenAttachments(training && activatedZones.attachment ? { 0: true } : {});
    setVerifyOpen(false);
    setTutorialToolbarHint(null);
    setSpeechStatus(null);
    stopSpeech();
    return () => {
      stopSpeech();
    };
  }, [email.id, stopSpeech]);

  const effectiveTarget: HighlightTarget | null =
    highlightTarget ?? activeCoachmark?.zone ?? null;

  const isTarget = (target: HighlightTarget) => effectiveTarget === target;

  const handleSenderToggle = () => {
    setSenderOpen((prev) => !prev);
    onZoneActivate?.('sender');
  };

  const handleLinkHover = (hovering: boolean) => {
    setLinkHovered(hovering);
    if (hovering) {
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
          ? '„Zgłoś” zgłasza podejrzaną wiadomość.'
          : action === 'archive'
            ? '„Zaakceptuj” oznacza wiadomość jako bezpieczną.'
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
      utterance.rate = training ? 0.95 : 0.98;

      const voices = window.speechSynthesis.getVoices();
      const polishVoices = voices.filter((voice) =>
        voice.lang.toLowerCase().startsWith('pl'),
      );
      const preferred = training && polishVoices.find(({ name }) =>
        /\b(marek|paweł|pawel|jacek|jan|piotr|krzysztof|tomasz|adam|male|męski)\b/i.test(name),
      );
      const polishVoice = preferred || polishVoices[0];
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

  const attachments = email.attachments ?? (email.attachment ? [email.attachment] : []);
  const showSenderDetails =
    hasTool('sender') && (senderOpen || showRedFlags);
  const showUrlPreview =
    hasTool('linkPreview') &&
    Boolean(email.link) &&
    (linkHovered || linkPinned || Boolean(activatedZones.link) || showRedFlags);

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

  const verifyButton = hasTool('verification') && <button
      type="button"
      className={`${training ? 'gmail-action-btn' : 'gmail-rail-btn'}${isTarget('verify') ? ' is-coachmark-target' : ''}${selectedAction === 'verify' || verifyOpen ? ' is-active' : ''}`}
      onClick={handleVerifyClick}
      aria-pressed={verifyOpen || selectedAction === 'verify'}
      data-testid="zone-verify"
    >
      <PhoneCall size={18} aria-hidden="true" />
      <span>Weryfikuj kontakt</span>
    </button>;

  const verificationResult = hasTool('verification') && verifyOpen && (
      <aside aria-live="polite" className="gmail-verify-drawer" data-testid="verify-details">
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
    );

  const frameClasses = [
    'gmail-frame',
    training ? 'gmail-frame--training' : '',
    !hasTool('folders') ? 'gmail-frame--no-folders' : '',
    !hasTool('verification') && !(hasTool('glossary') && onOpenGlossary)
      ? 'gmail-frame--no-rail'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={frameClasses} data-testid={`email-viewer-${email.id}`}>
      {hasTool('folders') && (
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
      )}

      <div className="gmail-main">
        {hasTool('actions') && toolbarActions.length > 0 && (
        <div className="gmail-toolbar" role="toolbar" aria-label="Akcje wiadomości">
          <div className="gmail-toolbar-actions">
            {toolbarActions.map((action) => {
              const actionContent = {
                archive: { label: 'Zaakceptuj', icon: <ShieldCheck size={16} aria-hidden="true" />, className: '' },
                report: { label: 'Zgłoś', icon: <ShieldAlert size={16} aria-hidden="true" />, className: ' is-report' },
                delete: { label: 'Usuń', icon: <Trash2 size={16} aria-hidden="true" />, className: '' },
              } as const;
              const content = actionContent[action];
              const targetClass = action === 'report' && isTarget('report') ? ' is-coachmark-target' : '';
              return (
                <button
                  key={action}
                  type="button"
                  className={`gmail-action-btn${content.className}${targetClass}${selectedAction === action ? ' is-selected' : ''}`}
                  onClick={() => handleToolbarAction(action)}
                  aria-pressed={selectedAction === action}
                  data-testid={`gmail-action-${action}`}
                >
                  {content.icon}
                  <span>{content.label}</span>
                </button>
              );
            })}
            {training && verifyButton}
          </div>

          {!training && statusText && (
            <span className="gmail-toolbar-status" role="status" aria-live="polite">
              {statusText}
            </span>
          )}
        </div>
        )}

        {training && verificationResult}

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
                {hasTool('folders') && (
                  <span className="gmail-inbox-tag">
                    {activeFolder === 'spam'
                      ? 'Spam'
                      : activeFolder === 'archive'
                        ? 'Archiwum'
                        : 'Odebrane'}
                  </span>
                )}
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

                  {hasTool('sender') && <button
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
                  </button>}
                </div>
              </div>

              {showSenderDetails && (
                <div
                  className={`gmail-sender-popover${revealHints && email.senderFlagPart ? ' is-warning' : ''}`}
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
                          highlightSender && Boolean(email.senderFlagPart),
                        )}
                        &gt;
                      </dd>
                    </div>
                    <div>
                      <dt>do:</dt>
                      <dd>{email.recipient}</dd>
                    </div>
                    {(email.replyTo || training) && (
                      <div>
                        <dt>Reply-To:</dt>
                        <dd>
                          {renderWithHighlight(
                            email.replyTo ?? '—',
                            email.senderFlagPart,
                            highlightSender && Boolean(email.senderFlagPart),
                          )}
                        </dd>
                      </div>
                    )}
                    <div>
                      <dt>data:</dt>
                      <dd>{email.date}</dd>
                    </div>
                  </dl>
                  {showDetailNotes && email.senderExplanation && (
                    <p className="gmail-detail-note">{email.senderExplanation}</p>
                  )}
                </div>
              )}
            </div>

            <div className="gmail-body">
              {email.bodyParagraphs.map((paragraph, pIdx) => (
                <p key={pIdx}>
                  {paragraph.map((segment, sIdx) =>
                    showRedFlags && segment.redFlagLabel ? (
                      <mark key={sIdx} className="gmail-flag-mark">
                        {segment.text}
                      </mark>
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
                      {!training && <span>{email.voiceNote.durationLabel} · Wiadomość głosowa</span>}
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

              {email.link && hasTool('linkPreview') && (
                <p className="gmail-link-paragraph">
                  <button
                    type="button"
                    className={`gmail-inline-link${isTarget('link') ? ' is-coachmark-target' : ''}${!training && selectedAction === 'click-link' ? ' is-clicked' : ''}`}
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

              {attachments.length > 0 && hasTool('attachment') && (
                <div className="gmail-attachments">
                  {attachments.map((attachment, index) => {
                    const detailsOpen = Boolean(openAttachments[index]) ||
                      (showRedFlags && attachment.isSuspicious);
                    const highlightPart =
                      attachment.flagPart ??
                      (attachment.realName.endsWith('.pdf.exe') ? '.pdf.exe' : undefined);
                    return (
                      <div className="gmail-attachment-item" key={`${attachment.realName}-${index}`}>
                        <button
                          type="button"
                          className={`gmail-attachment-tile${isTarget('attachment') ? ' is-coachmark-target' : ''}${activatedZones.attachment ? ' is-inspected' : ''}${showRedFlags && attachment.isSuspicious ? ' is-flagged' : ''}`}
                          onClick={() => {
                            setOpenAttachments((prev) => ({
                              ...prev,
                              [index]: !prev[index],
                            }));
                            onZoneActivate?.('attachment');
                            onAttachmentInspect?.(index);
                          }}
                          aria-expanded={detailsOpen}
                          data-testid={index === 0 ? 'zone-attachment' : `zone-attachment-${index}`}
                        >
                          <span className="gmail-attachment-icon" aria-hidden="true">
                            {revealHints && attachment.isSuspicious && detailsOpen ? (
                              <FileWarning size={18} />
                            ) : (
                              <FileText size={18} />
                            )}
                          </span>
                          <span className="gmail-attachment-text">
                            <strong>{attachment.displayName}</strong>
                            <span>{attachment.size}{!training && ' · Podgląd metadanych'}</span>
                          </span>
                        </button>

                        {detailsOpen && (
                          <div
                            className={`gmail-attachment-meta-card${revealHints && attachment.isSuspicious ? ' is-warning' : ''}`}
                            data-testid={index === 0 ? 'attachment-details' : `attachment-details-${index}`}
                          >
                            <div className="gmail-attachment-realname">
                              <strong>{training ? 'Plik: ' : 'Pełna nazwa pliku: '}</strong>
                              {renderWithHighlight(
                                attachment.realName,
                                highlightPart,
                                (training ? training.highlight === 'attachment' && index === 0 : revealHints) && attachment.isSuspicious,
                              )}
                              {training && ` · ${attachment.size}`}
                            </div>
                            {showDetailNotes && attachment.explanation && (
                              <p className="gmail-detail-note">{attachment.explanation}</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {!training && verificationResult}
        </div>

        {email.link && hasTool('linkPreview') && (!training || showUrlPreview) && (
          <div className="gmail-status-footer">
            {showUrlPreview ? (
              <div
                className={`gmail-url-status-bar${revealHints && email.link.isSuspicious ? ' is-warning' : ''}`}
                role="status"
                aria-live="polite"
                data-testid="link-preview"
              >
                <div className="gmail-url-status-line">
                  {!training && <Lock size={13} aria-hidden="true" />}
                  {renderWithHighlight(
                    email.link.realUrl,
                    email.link.suspiciousDomainPart,
                    highlightLink && email.link.isSuspicious,
                  )}
                </div>
                {showDetailNotes && email.link.httpsNote && (
                  <span className="gmail-url-status-note">{email.link.httpsNote}</span>
                )}
              </div>
            ) : (
              <div className="gmail-url-status-placeholder">
                <Lock size={13} aria-hidden="true" />
                <span>Najedź lub stuknij link, aby zobaczyć prawdziwy adres URL.</span>
              </div>
            )}
          </div>
        )}
      </div>

      {!training && (hasTool('verification') || (hasTool('glossary') && onOpenGlossary)) && (
      <aside className="gmail-right-rail" aria-label="Narzędzia pomocnicze">
        {verifyButton}

        {hasTool('glossary') && onOpenGlossary && (
          <button
            type="button"
            className="gmail-rail-btn"
            onClick={onOpenGlossary}
            data-testid="gmail-open-glossary"
          >
            <BookOpen size={18} aria-hidden="true" />
            <span>Słowniczek</span>
          </button>
        )}
      </aside>
      )}
    </div>
  );
}
