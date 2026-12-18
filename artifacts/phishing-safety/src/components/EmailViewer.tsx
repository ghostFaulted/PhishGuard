import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  FileWarning,
  Lock,
  Mail,
  Paperclip,
  PhoneCall,
  Play,
  Search,
  Square,
  Volume2,
} from 'lucide-react';
import './EmailViewer.css';

export type InspectionZone = 'sender' | 'link' | 'attachment' | 'verify';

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
  guidedZones?: InspectionZone[];
  activatedZones?: Partial<Record<InspectionZone, boolean>>;
  onZoneActivate?: (zone: InspectionZone) => void;
  showRedFlags?: boolean;
  showVerifyAction?: boolean;
  onVerifyAction?: () => void;
}

function renderEmailWithHighlight(emailAddress: string, flagPart?: string, showFlag?: boolean) {
  if (!showFlag || !flagPart || !emailAddress.includes(flagPart)) {
    return <span className="email-reveal-code">{emailAddress}</span>;
  }
  const index = emailAddress.indexOf(flagPart);
  const before = emailAddress.slice(0, index);
  const after = emailAddress.slice(index + flagPart.length);
  return (
    <span className="email-reveal-code">
      {before}
      <mark className="email-flag-highlight">{flagPart}</mark>
      {after}
    </span>
  );
}

export function EmailViewer({
  email,
  guidedZones = [],
  activatedZones = {},
  onZoneActivate,
  showRedFlags = false,
  showVerifyAction = true,
  onVerifyAction,
}: EmailViewerProps) {
  const [senderOpen, setSenderOpen] = useState(false);
  const [linkHovered, setLinkHovered] = useState(false);
  const [linkPinned, setLinkPinned] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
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

  // Reset local inspection panels and stop any active audio whenever the email changes
  useEffect(() => {
    setSenderOpen(false);
    setLinkHovered(false);
    setLinkPinned(false);
    setAttachmentOpen(false);
    setVerifyOpen(false);
    setSpeechStatus(null);
    stopSpeech();
    return () => {
      stopSpeech();
    };
  }, [email.id, stopSpeech]);

  const isGuided = (zone: InspectionZone) =>
    guidedZones.includes(zone) && !activatedZones[zone];

  const isChecked = (zone: InspectionZone) =>
    guidedZones.includes(zone) && Boolean(activatedZones[zone]);

  const handleSenderToggle = () => {
    setSenderOpen((prev) => !prev);
    onZoneActivate?.('sender');
  };

  const handleLinkActivate = () => {
    setLinkPinned((prev) => !prev);
    onZoneActivate?.('link');
  };

  const handleAttachmentToggle = () => {
    setAttachmentOpen((prev) => !prev);
    onZoneActivate?.('attachment');
  };

  const handleVerifyClick = () => {
    setVerifyOpen((prev) => !prev);
    onZoneActivate?.('verify');
    onVerifyAction?.();
  };

  const handleToggleVoice = () => {
    if (!email.voiceNote) return;

    if (isSpeaking) {
      stopSpeech();
      return;
    }

    if (!speechSupported) {
      setSpeechStatus(
        'Twoja przeglądarka nie obsługuje syntezy mowy — przeczytaj transkrypcję poniżej.',
      );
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
        setSpeechStatus(
          'Nie udało się odtworzyć głosu w tej przeglądarce — skorzystaj z transkrypcji poniżej.',
        );
      };

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
      setSpeechStatus(
        'Odtwarzanie głosu jest niedostępne — pełna treść nagrania znajduje się w transkrypcji.',
      );
    }
  };

  const showSenderDetails = senderOpen || showRedFlags;
  const showLinkPreview = linkHovered || linkPinned || showRedFlags;
  const showAttachmentDetails = attachmentOpen || (showRedFlags && Boolean(email.attachment?.isSuspicious));

  return (
    <div className="email-viewer" data-testid={`email-viewer-${email.id}`}>
      <div className="email-viewer-bar">
        <span className="email-viewer-bar-left">
          <Mail size={17} aria-hidden="true" />
          Podgląd wiadomości (bezpieczny tryb ćwiczeń)
        </span>
        <span>{email.date}</span>
      </div>

      <div className="email-viewer-header">
        <h3 className="email-viewer-subject">{email.subject}</h3>

        <div className="email-viewer-meta">
          <div className="email-viewer-sender-wrap">
            <span>Od:</span>
            <button
              type="button"
              className={`email-zone-trigger${isGuided('sender') ? ' is-guided' : ''}${isChecked('sender') ? ' is-checked' : ''}${showRedFlags && email.senderFlagPart ? ' is-flagged' : ''}`}
              onClick={handleSenderToggle}
              aria-expanded={showSenderDetails}
              data-testid="zone-sender"
            >
              <span>{email.senderName}</span>
              {isChecked('sender') ? (
                <span className="email-zone-badge">
                  <Check size={13} aria-hidden="true" /> Sprawdzono
                </span>
              ) : (
                <span className="email-zone-badge">
                  {isGuided('sender') ? 'Kliknij nadawcę' : 'Pokaż adres'}
                </span>
              )}
            </button>
          </div>
          <span>Do: {email.recipient}</span>
        </div>

        {showSenderDetails && (
          <div
            className={`email-reveal-box${email.senderFlagPart ? ' is-warning' : ''}`}
            data-testid="sender-details"
          >
            <div>
              <strong>Prawdziwy adres nadawcy: </strong>
              {renderEmailWithHighlight(
                email.senderEmail,
                email.senderFlagPart,
                Boolean(email.senderFlagPart),
              )}
              {showRedFlags && email.senderFlagLabel && (
                <span className="email-flag-tag">
                  <AlertTriangle size={12} aria-hidden="true" />
                  {email.senderFlagLabel}
                </span>
              )}
            </div>
            <p style={{ margin: '6px 0 0' }}>{email.senderExplanation}</p>
          </div>
        )}
      </div>

      <div className="email-viewer-body">
        {email.bodyParagraphs.map((paragraph, pIdx) => (
          <p key={pIdx}>
            {paragraph.map((segment, sIdx) =>
              showRedFlags && segment.redFlagLabel ? (
                <span key={sIdx}>
                  <mark className="email-flag-highlight">{segment.text}</mark>
                  <span className="email-flag-tag">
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
          <div className="email-voice-box" data-testid="voice-note-player">
            <div className="email-voice-top">
              <button
                type="button"
                className="email-voice-play"
                onClick={handleToggleVoice}
                aria-pressed={isSpeaking}
                data-testid="button-voice-toggle"
              >
                {isSpeaking ? (
                  <>
                    <Square size={15} aria-hidden="true" /> Zatrzymaj głos
                  </>
                ) : (
                  <>
                    <Play size={15} aria-hidden="true" /> Odtwórz notatkę
                  </>
                )}
              </button>

              <div className="email-voice-info">
                <strong>{email.voiceNote.title}</strong>
                <span>Czas trwania: {email.voiceNote.durationLabel} · Wiadomość głosowa</span>
              </div>

              <div
                className={`email-waveform${isSpeaking ? ' is-playing' : ''}`}
                aria-hidden="true"
              >
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>

            {speechStatus && (
              <p className="email-voice-fallback" role="status">
                {speechStatus}
              </p>
            )}

            <div className="email-transcript" data-testid="voice-transcript">
              <div className="email-transcript-label">
                <Volume2 size={14} aria-hidden="true" /> Transkrypcja nagrania (zawsze dostępna)
              </div>
              <p>{email.voiceNote.transcript}</p>
            </div>
          </div>
        )}

        {email.link && (
          <div className="email-link-row">
            <button
              type="button"
              className="email-fake-link"
              onClick={handleLinkActivate}
              onMouseEnter={() => setLinkHovered(true)}
              onMouseLeave={() => setLinkHovered(false)}
              aria-expanded={showLinkPreview}
              data-testid="zone-link-text"
            >
              <ExternalLink size={15} aria-hidden="true" />
              {email.link.label}
            </button>

            <button
              type="button"
              className={`email-zone-trigger${isGuided('link') ? ' is-guided' : ''}${isChecked('link') ? ' is-checked' : ''}${showRedFlags && email.link.isSuspicious ? ' is-flagged' : ''}`}
              onClick={handleLinkActivate}
              onMouseEnter={() => setLinkHovered(true)}
              onMouseLeave={() => setLinkHovered(false)}
              onFocus={() => setLinkHovered(true)}
              onBlur={() => setLinkHovered(false)}
              aria-expanded={showLinkPreview}
              aria-label="Sprawdź prawdziwy adres docelowy linku bez jego otwierania"
              data-testid="zone-link"
            >
              <Search size={16} aria-hidden="true" />
              <span>Sprawdź cel linku</span>
              {isChecked('link') ? (
                <span className="email-zone-badge">
                  <Check size={13} aria-hidden="true" /> Sprawdzono
                </span>
              ) : isGuided('link') ? (
                <span className="email-zone-badge">Kliknij lupę</span>
              ) : null}
            </button>

            {showLinkPreview && (
              <div
                className={`email-reveal-box${email.link.isSuspicious ? ' is-warning' : ''}`}
                style={{ width: '100%' }}
                data-testid="link-preview"
              >
                <div>
                  <Lock size={14} aria-hidden="true" style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }} />
                  <strong>Prawdziwy adres docelowy (nieotwierany): </strong>
                  {renderEmailWithHighlight(
                    email.link.realUrl,
                    email.link.suspiciousDomainPart,
                    email.link.isSuspicious,
                  )}
                </div>
                <p style={{ margin: '6px 0 0' }}>{email.link.httpsNote}</p>
              </div>
            )}
          </div>
        )}

        {email.attachment && (
          <div className="email-attachment-row">
            <div>
              <button
                type="button"
                className={`email-zone-trigger${isGuided('attachment') ? ' is-guided' : ''}${isChecked('attachment') ? ' is-checked' : ''}${showRedFlags && email.attachment.isSuspicious ? ' is-flagged' : ''}`}
                onClick={handleAttachmentToggle}
                aria-expanded={showAttachmentDetails}
                data-testid="zone-attachment"
              >
                <Paperclip size={16} aria-hidden="true" />
                <span>
                  {email.attachment.displayName}{' '}
                  <span className="email-attachment-meta">({email.attachment.size})</span>
                </span>
                {isChecked('attachment') ? (
                  <span className="email-zone-badge">
                    <Check size={13} aria-hidden="true" /> Sprawdzono
                  </span>
                ) : (
                  <span className="email-zone-badge">
                    {isGuided('attachment') ? 'Sprawdź plik' : 'Pokaż rozszerzenie'}
                  </span>
                )}
              </button>
            </div>

            {showAttachmentDetails && (
              <div
                className={`email-reveal-box${email.attachment.isSuspicious ? ' is-warning' : ''}`}
                data-testid="attachment-details"
              >
                <div>
                  {email.attachment.isSuspicious && (
                    <FileWarning
                      size={15}
                      aria-hidden="true"
                      style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px', color: 'var(--red)' }}
                    />
                  )}
                  <strong>Prawdziwa nazwa pliku (niepobierany): </strong>
                  {renderEmailWithHighlight(
                    email.attachment.realName,
                    '.pdf.exe',
                    email.attachment.isSuspicious,
                  )}
                </div>
                <p style={{ margin: '6px 0 0' }}>{email.attachment.explanation}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {showVerifyAction && (
        <div className="email-viewer-tools">
          <div className="email-viewer-tools-row">
            <span className="email-viewer-tools-hint">
              Masz wątpliwości? Żadne kliknięcie tutaj nie otwiera linku ani nie wysyła pieniędzy.
            </span>
            <button
              type="button"
              className={`email-zone-trigger${isGuided('verify') ? ' is-guided' : ''}${isChecked('verify') ? ' is-checked' : ''}`}
              onClick={handleVerifyClick}
              aria-expanded={verifyOpen}
              data-testid="zone-verify"
            >
              <PhoneCall size={16} aria-hidden="true" />
              <span>Zweryfikuj innym kanałem</span>
              {isChecked('verify') ? (
                <span className="email-zone-badge">
                  <Check size={13} aria-hidden="true" /> Sprawdzono
                </span>
              ) : isGuided('verify') ? (
                <span className="email-zone-badge">Kliknij tutaj</span>
              ) : null}
            </button>
          </div>

          {verifyOpen && (
            <div className="email-reveal-box" data-testid="verify-details">
              <strong>Zasada drugiego kanału:</strong>
              <p style={{ margin: '4px 0 0' }}>{email.verifyExplanation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
