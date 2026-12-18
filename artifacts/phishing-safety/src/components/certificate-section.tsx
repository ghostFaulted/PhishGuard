import { type FormEvent, useMemo, useState } from 'react';
import { Award, CheckCircle2, Download, ExternalLink, Eye, Printer, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/phishguard-ui';

const COMPANY_NAME = 'PhishGuard';
const COURSE_TITLE = 'Kurs rozpoznawania phishingu i bezpiecznej obsługi poczty e-mail';

function buildLinkedInCertUrl(certCode: string, issueDate: Date): string {
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `${COURSE_TITLE} (${COMPANY_NAME})`,
    organizationName: COMPANY_NAME,
    issueYear: String(issueDate.getFullYear()),
    issueMonth: String(issueDate.getMonth() + 1),
    certId: certCode,
  });
  if (typeof window !== 'undefined' && window.location.origin) {
    params.set('certUrl', window.location.origin);
  }
  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

function formatPolishDate(date: Date): string {
  return new Intl.DateTimeFormat('pl-PL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function createCertificateCode(fullName: string): string {
  const cleaned = fullName.trim().toUpperCase();
  let hash = 2026;
  for (let i = 0; i < cleaned.length; i++) {
    hash = (hash * 31 + cleaned.charCodeAt(i)) % 100000;
  }
  return `PG-${new Date().getFullYear()}-${String(hash).padStart(5, '0')}`;
}

export interface CertificateSectionProps {
  courseTitle?: string;
  description?: string;
  confirmationLead?: string;
}

function downloadCertificatePng(
  recipientName: string,
  issueDate: string,
  certCode: string,
  courseTitle: string,
) {
  const width = 1600;
  const height = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep cyber-navy background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#071423');
  bg.addColorStop(0.55, '#0c2138');
  bg.addColorStop(1, '#081a2c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Radial teal glow
  const glow = ctx.createRadialGradient(1220, 480, 40, 1220, 480, 460);
  glow.addColorStop(0, 'rgba(31, 181, 168, 0.24)');
  glow.addColorStop(1, 'rgba(31, 181, 168, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle grid pattern
  ctx.strokeStyle = 'rgba(148, 226, 218, 0.05)';
  ctx.lineWidth = 1;
  for (let x = 60; x < width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 60; y < height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Outer & inner frames
  ctx.strokeStyle = 'rgba(31, 181, 168, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(60, 60, width - 120, height - 120);

  // Header brand
  ctx.fillStyle = '#1fb5a8';
  ctx.font = '700 26px "Manrope", "DM Sans", sans-serif';
  ctx.fillText('PHISHGUARD  //  CYBERBEZPIECZEŃSTWO', 110, 140);

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 66px "Manrope", "DM Sans", sans-serif';
  ctx.fillText('CERTYFIKAT', 110, 240);
  ctx.fillStyle = '#6fe6da';
  ctx.font = '700 34px "Manrope", "DM Sans", sans-serif';
  ctx.fillText('UKOŃCZENIA KURSU CYBERBEZPIECZEŃSTWA', 110, 294);

  // Confirmation lead
  ctx.fillStyle = '#b4c9d8';
  ctx.font = '500 26px "DM Sans", sans-serif';
  ctx.fillText('Niniejszym potwierdza się, że', 110, 392);

  // Recipient name
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 60px "Manrope", "DM Sans", sans-serif';
  ctx.fillText(recipientName, 110, 476);

  // Accent divider
  const lineGrad = ctx.createLinearGradient(110, 0, 860, 0);
  lineGrad.addColorStop(0, '#1fb5a8');
  lineGrad.addColorStop(1, 'rgba(31, 181, 168, 0.1)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(110, 506, 750, 4);

  // Course completion confirmation
  ctx.fillStyle = '#dce9f2';
  ctx.font = '500 28px "DM Sans", sans-serif';
  ctx.fillText('pomyślnie ukończył(a) szkolenie:', 110, 574);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px "Manrope", "DM Sans", sans-serif';
  ctx.fillText(courseTitle, 110, 622);
  ctx.fillStyle = '#9bb6c9';
  ctx.font = '400 22px "DM Sans", sans-serif';
  ctx.fillText('Potwierdzenie umiejętności rozpoznawania podejrzanych wiadomości, linków i prób phishingu.', 110, 670);

  // Verified seal on the right
  const cx = 1270;
  const cy = 485;
  ctx.save();
  ctx.strokeStyle = 'rgba(111, 230, 218, 0.35)';
  ctx.setLineDash([8, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 170, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer seal circle
  const sealGrad = ctx.createLinearGradient(cx - 115, cy - 115, cx + 115, cy + 115);
  sealGrad.addColorStop(0, '#1fb5a8');
  sealGrad.addColorStop(1, '#0b5c58');
  ctx.fillStyle = sealGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#081d2f';
  ctx.beginPath();
  ctx.arc(cx, cy, 90, 0, Math.PI * 2);
  ctx.fill();

  // Checkmark inside seal
  ctx.strokeStyle = '#6fe6da';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy + 2);
  ctx.lineTo(cx - 8, cy + 28);
  ctx.lineTo(cx + 38, cy - 26);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Manrope", "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ZWERYFIKOWANO', cx, cy + 154);
  ctx.fillStyle = '#6fe6da';
  ctx.font = '700 18px ui-monospace, monospace';
  ctx.fillText(COMPANY_NAME.toUpperCase(), cx, cy + 184);
  ctx.restore();

  // Footer metadata
  ctx.fillStyle = '#8da7ba';
  ctx.font = '600 18px ui-monospace, monospace';
  ctx.fillText('WYSTAWCA', 110, 815);
  ctx.fillText('DATA UKOŃCZENIA', 520, 815);
  ctx.fillText('NUMER CERTYFIKATU', 960, 815);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px "Manrope", "DM Sans", sans-serif';
  ctx.fillText(COMPANY_NAME, 110, 855);
  ctx.fillText(issueDate, 520, 855);
  ctx.font = '700 24px ui-monospace, monospace';
  ctx.fillText(certCode, 960, 855);

  const link = document.createElement('a');
  const safeFile = recipientName
    .toLowerCase()
    .replace(/[^a-z0-9ąćęłńóśźż]+/gi, '-')
    .replace(/^-|-$/g, '');
  link.download = `certyfikat-phishguard-${safeFile || 'uczestnik'}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function CertificateSection({
  courseTitle = COURSE_TITLE,
  description,
  confirmationLead = 'pomyślnie ukończył(a)',
}: CertificateSectionProps = {}) {
  const [nameInput, setNameInput] = useState('');
  const [issuedName, setIssuedName] = useState('Anna Kowalska');
  const [isPersonalized, setIsPersonalized] = useState(false);

  const issuedAt = useMemo(() => new Date(), []);
  const issueDate = useMemo(() => formatPolishDate(issuedAt), [issuedAt]);
  const activeName = (nameInput.trim() || issuedName).trim();
  const certCode = useMemo(() => createCertificateCode(activeName), [activeName]);
  const linkedInUrl = useMemo(
    () => buildLinkedInCertUrl(certCode, issuedAt),
    [certCode, issuedAt],
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    setIssuedName(trimmed);
    setIsPersonalized(true);
  };

  return (
    <div className="cert-workspace">
      <div className="cert-controls-card">
        <div className="cert-controls-head">
          <span className="cert-controls-icon" aria-hidden="true">
            <Award size={22} />
          </span>
          <div>
            <h3>Personalizuj swój certyfikat</h3>
            <p>
              {description ??
                `Wpisz imię i nazwisko, aby wygenerować potwierdzenie ukończenia kursu ${COMPANY_NAME} — gotowe do pobrania i dodania do CV.`}
            </p>
          </div>
        </div>

        <form className="cert-form" onSubmit={handleSubmit}>
          <div className="cert-field">
            <label htmlFor="certificate-full-name">Imię i nazwisko na certyfikacie</label>
            <input
              id="certificate-full-name"
              type="text"
              value={nameInput}
              onChange={(event) => {
                setNameInput(event.target.value);
                if (event.target.value.trim()) setIsPersonalized(true);
              }}
              placeholder="Np. Jan Nowak"
              autoComplete="name"
              maxLength={80}
              data-testid="input-certificate-name"
            />
          </div>

          <div className="cert-form-actions">
            <Button type="submit" data-testid="button-generate-certificate">
              <Sparkles size={18} />
              Wystaw certyfikat
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => downloadCertificatePng(activeName, issueDate, certCode, courseTitle)}
              data-testid="button-download-certificate"
            >
              <Download size={18} />
              Pobierz PNG
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => window.print()}
              data-testid="button-print-certificate"
            >
              <Printer size={18} />
              Drukuj / PDF
            </Button>
            <a
              href={linkedInUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-secondary button-linkedin"
              data-testid="link-add-to-linkedin"
            >
              <span className="linkedin-mark" aria-hidden="true">in</span>
              Dodaj do LinkedIn
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>
        </form>

        <div className="cert-status-note" role="status" aria-live="polite">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>
            {isPersonalized
              ? `Certyfikat gotowy dla: ${activeName}. Możesz go pobrać jako PNG lub zapisać jako PDF.`
              : 'Podgląd certyfikatu aktualizuje się na żywo podczas wpisywania imienia i nazwiska.'}
          </span>
        </div>
      </div>

      <article
        className="cert-sheet"
        aria-label={`Certyfikat ukończenia kursu ${COMPANY_NAME} dla ${activeName}`}
        data-testid="certificate-preview"
      >
        <div className="cert-sheet-grid" aria-hidden="true" />
        <div className="cert-sheet-glow" aria-hidden="true" />

        <div className="cert-sheet-inner">
          <div className="cert-sheet-main">
            <div className="cert-sheet-top">
              <div className="cert-company-mark">
                <span className="cert-company-icon" aria-hidden="true">
                  <Eye size={18} strokeWidth={2.2} />
                </span>
                <span className="cert-company-name">{COMPANY_NAME}</span>
              </div>
              <span className="cert-pill">CYBERBEZPIECZEŃSTWO · 2026</span>
            </div>

            <div className="cert-headline">
              <span className="cert-kicker">CERTYFIKAT UKOŃCZENIA KURSU</span>
              <h3>Potwierdzenie zdobytych kompetencji</h3>
            </div>

            <div className="cert-recipient-block">
              <span className="cert-recipient-label">Niniejszym potwierdza się, że</span>
              <div className="cert-recipient-name" data-testid="certificate-recipient-name">
                {activeName}
              </div>
            </div>

            <p className="cert-confirmation-text">
              {confirmationLead} <strong>{courseTitle}</strong> organizowany przez firmę{' '}
              <strong>{COMPANY_NAME}</strong>, potwierdzając umiejętność rozpoznawania podejrzanych
              nadawców, fałszywych linków oraz prób wyłudzenia danych.
            </p>

            <div className="cert-tags" aria-label="Zakres szkolenia">
              <span>Wykrywanie phishingu</span>
              <span>Bezpieczeństwo e-mail</span>
              <span>Higiena cyfrowa</span>
            </div>

            <div className="cert-meta-row">
              <div>
                <span>Wystawca</span>
                <strong>{COMPANY_NAME}</strong>
              </div>
              <div>
                <span>Data ukończenia</span>
                <strong>{issueDate}</strong>
              </div>
              <div>
                <span>Numer certyfikatu</span>
                <strong className="cert-code">{certCode}</strong>
              </div>
            </div>
          </div>

          <div className="cert-seal-column" aria-hidden="true">
            <div className="cert-orbit">
              <span className="cert-orbit-tag cert-orbit-tag-top">BEZPIECZNA POCZTA</span>
              <span className="cert-orbit-tag cert-orbit-tag-bottom">UKOŃCZONO</span>
              <div className="cert-hex-badge">
                <div className="cert-hex-inner">
                  <ShieldCheck size={34} strokeWidth={2.2} />
                  <strong>{COMPANY_NAME}</strong>
                  <span>CERTIFIED</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
