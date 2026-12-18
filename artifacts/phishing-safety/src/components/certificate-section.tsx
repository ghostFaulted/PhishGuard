import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Info,
  Lock,
  Pencil,
  Printer,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/phishguard-ui';
import {
  MAX_CERTIFICATE_ISSUANCES,
  collapseNameWhitespace,
  loadCertificateIssuance,
  saveCertificateIssuance,
  validateCertificateNameCorrection,
  type CertificateIssuanceRecord,
} from '@/lib/certificate-issuance';

const COMPANY_NAME = 'PhishGuard';
const COURSE_TITLE = 'Kurs rozpoznawania phishingu i bezpiecznej obsługi poczty e-mail';

function buildLinkedInCertUrl(
  certCode: string,
  issueDate: Date,
  courseTitle: string = COURSE_TITLE,
): string {
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `${courseTitle} (${COMPANY_NAME})`,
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
  runKey?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function renderCertificateDataUrl(
  recipientName: string,
  issueDate: string,
  certCode: string,
  courseTitle: string,
  confirmationLead: string,
): string | null {
  const width = 1600;
  const height = 980;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Obsidian Sentinel dark background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#09110c');
  bg.addColorStop(0.5, '#040705');
  bg.addColorStop(1, '#000000');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Radial neon green glow behind right seal + subtle top-left glow
  const sealGlow = ctx.createRadialGradient(1250, 490, 30, 1250, 490, 420);
  sealGlow.addColorStop(0, 'rgba(45, 255, 114, 0.2)');
  sealGlow.addColorStop(0.55, 'rgba(45, 255, 114, 0.06)');
  sealGlow.addColorStop(1, 'rgba(45, 255, 114, 0)');
  ctx.fillStyle = sealGlow;
  ctx.fillRect(0, 0, width, height);

  const cornerGlow = ctx.createRadialGradient(180, 140, 10, 180, 140, 360);
  cornerGlow.addColorStop(0, 'rgba(45, 255, 114, 0.09)');
  cornerGlow.addColorStop(1, 'rgba(45, 255, 114, 0)');
  ctx.fillStyle = cornerGlow;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle green cyber grid (matching .cert-sheet-grid)
  ctx.strokeStyle = 'rgba(45, 255, 114, 0.055)';
  ctx.lineWidth = 1;
  for (let x = 40; x < width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 40; y < height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // 3. Outer neon-green border & inner hairline frame
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 22);
  ctx.strokeStyle = 'rgba(45, 255, 114, 0.48)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  drawRoundedRect(ctx, 44, 44, width - 88, height - 88, 16);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const leftX = 96;
  const leftMaxWidth = 880;

  // 4. Top header row: unified circular PhishGuard Eye badge + CYBERBEZPIECZEŃSTWO · 2026 pill
  const logoCx = leftX + 24;
  const logoCy = 110;
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoCx, logoCy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#2dff72';
  ctx.shadowColor = 'rgba(45, 255, 114, 0.45)';
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.restore();

  // Exact Lucide <Eye /> geometry centered inside circular badge (24x24 viewBox -> 26px)
  ctx.save();
  const eyeScale = 26 / 24;
  ctx.translate(logoCx - 13, logoCy - 13);
  ctx.scale(eyeScale, eyeScale);
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const eyeOutline = new Path2D(
    'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
  );
  ctx.stroke(eyeOutline);
  ctx.beginPath();
  ctx.arc(12, 12, 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(COMPANY_NAME, leftX + 64, 111);

  // Top-right pill inside left column
  const pillText = `CYBERBEZPIECZEŃSTWO · ${new Date().getFullYear()}`;
  ctx.font = '600 16px "JetBrains Mono", ui-monospace, monospace';
  const pillW = ctx.measureText(pillText).width + 36;
  const pillX = leftX + leftMaxWidth - pillW;
  drawRoundedRect(ctx, pillX, 91, pillW, 38, 999);
  ctx.fillStyle = 'rgba(45, 255, 114, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(45, 255, 114, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#2dff72';
  ctx.textAlign = 'center';
  ctx.fillText(pillText, pillX + pillW / 2, 111);

  // 5. Kicker & Headline
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#2dff72';
  ctx.font = '700 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('CERTYFIKAT UKOŃCZENIA KURSU', leftX, 206);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 48px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Potwierdzenie zdobytych kompetencji', leftX, 264);

  // 6. Recipient block
  ctx.fillStyle = '#ffffff';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Niniejszym potwierdza się, że', leftX, 342);

  let nameFontSize = 62;
  ctx.font = `700 ${nameFontSize}px "Chakra Petch", "Plus Jakarta Sans", sans-serif`;
  while (ctx.measureText(recipientName).width > leftMaxWidth && nameFontSize > 34) {
    nameFontSize -= 2;
    ctx.font = `700 ${nameFontSize}px "Chakra Petch", "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(recipientName, leftX, 418);

  const lineGrad = ctx.createLinearGradient(leftX, 0, leftX + 760, 0);
  lineGrad.addColorStop(0, '#2dff72');
  lineGrad.addColorStop(0.7, 'rgba(45, 255, 114, 0.32)');
  lineGrad.addColorStop(1, 'rgba(45, 255, 114, 0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(leftX, 444, 760, 3);

  // 7. Confirmation paragraph
  ctx.fillStyle = '#d3ded7';
  ctx.font = '400 23px "Plus Jakarta Sans", sans-serif';
  const confirmationBody = `${confirmationLead} ${courseTitle} organizowany przez firmę ${COMPANY_NAME}, potwierdzając umiejętność rozpoznawania podejrzanych nadawców, fałszywych linków oraz prób wyłudzenia danych.`;
  const afterParagraphY = drawWrappedText(ctx, confirmationBody, leftX, 506, leftMaxWidth, 36);

  // 8. Three skill tags (matching .cert-tags)
  const tags = ['Wykrywanie phishingu', 'Bezpieczeństwo e-mail', 'Higiena cyfrowa'];
  let tagX = leftX;
  const tagY = Math.max(afterParagraphY + 26, 650);
  ctx.font = '600 17px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';
  for (const tag of tags) {
    const tw = ctx.measureText(tag).width + 32;
    drawRoundedRect(ctx, tagX, tagY, tw, 40, 8);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#e5efe9';
    ctx.textAlign = 'center';
    ctx.fillText(tag, tagX + tw / 2, tagY + 20);
    tagX += tw + 14;
  }

  // 9. Footer metadata row (matching .cert-meta-row)
  const metaTopY = 768;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(leftX, metaTopY);
  ctx.lineTo(leftX + leftMaxWidth, metaTopY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#98a8a0';
  ctx.font = '600 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('WYSTAWCA', leftX, metaTopY + 42);
  ctx.fillText('DATA UKOŃCZENIA', leftX + 260, metaTopY + 42);
  ctx.fillText('NUMER CERTYFIKATU', leftX + 580, metaTopY + 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(COMPANY_NAME, leftX, metaTopY + 80);
  ctx.fillText(issueDate, leftX + 260, metaTopY + 80);

  ctx.fillStyle = '#2dff72';
  ctx.font = '700 23px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(certCode, leftX + 580, metaTopY + 80);

  // 10. Right seal column: dashed orbit + BEZPIECZNA POCZTA / UKOŃCZONO + hexagonal badge
  const cx = 1275;
  const cy = 490;
  ctx.save();

  // Dashed outer orbit
  ctx.strokeStyle = 'rgba(45, 255, 114, 0.36)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, 184, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbit top & bottom pills
  const drawOrbitPill = (label: string, pillCenterY: number) => {
    ctx.font = '700 14px "JetBrains Mono", ui-monospace, monospace';
    const w = ctx.measureText(label).width + 30;
    const h = 32;
    drawRoundedRect(ctx, cx - w / 2, pillCenterY - h / 2, w, h, 999);
    ctx.fillStyle = '#050806';
    ctx.fill();
    ctx.strokeStyle = 'rgba(45, 255, 114, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#2dff72';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, pillCenterY + 1);
  };
  drawOrbitPill('BEZPIECZNA POCZTA', cy - 184);
  drawOrbitPill('UKOŃCZONO', cy + 184);

  // Hexagon badge
  const drawHex = (radius: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      const hx = cx + radius * Math.cos(angle);
      const hy = cy + radius * Math.sin(angle);
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
  };

  drawHex(130);
  const hexGrad = ctx.createLinearGradient(cx - 110, cy - 110, cx + 110, cy + 110);
  hexGrad.addColorStop(0, '#0c2416');
  hexGrad.addColorStop(1, '#040a06');
  ctx.fillStyle = hexGrad;
  ctx.shadowColor = 'rgba(45, 255, 114, 0.28)';
  ctx.shadowBlur = 32;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#2dff72';
  ctx.lineWidth = 3;
  ctx.stroke();

  drawHex(112);
  ctx.strokeStyle = 'rgba(45, 255, 114, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // ShieldCheck icon inside hexagon
  ctx.save();
  ctx.strokeStyle = '#2dff72';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 68);
  ctx.lineTo(cx + 28, cy - 56);
  ctx.lineTo(cx + 28, cy - 30);
  ctx.quadraticCurveTo(cx + 28, cy - 6, cx, cy + 6);
  ctx.quadraticCurveTo(cx - 28, cy - 6, cx - 28, cy - 30);
  ctx.lineTo(cx - 28, cy - 56);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - 10, cy - 32);
  ctx.lineTo(cx - 2, cy - 23);
  ctx.lineTo(cx + 12, cy - 41);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 24px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(COMPANY_NAME, cx, cy + 36);

  ctx.fillStyle = '#2dff72';
  ctx.font = '700 15px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('CERTIFIED', cx, cy + 66);

  ctx.restore();

  return canvas.toDataURL('image/png');
}

async function captureCertificateSheetPng(node: HTMLElement): Promise<string | null> {
  try {
    if ('fonts' in document && document.fonts?.ready) {
      await document.fonts.ready;
    }
    return await toPng(node, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#000000',
    });
  } catch {
    return null;
  }
}

function triggerPngDownload(dataUrl: string, recipientName: string) {
  const link = document.createElement('a');
  const safeFile = recipientName
    .toLowerCase()
    .replace(/[^a-z0-9ąćęłńóśźż]+/gi, '-')
    .replace(/^-|-$/g, '');
  link.download = `certyfikat-phishguard-${safeFile || 'uczestnik'}.png`;
  link.href = dataUrl;
  link.click();
}

function openPrintIframeWithDataUrl(dataUrl: string, recipientName: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 500);
  };

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    cleanup();
    window.print();
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html lang="pl">
  <head>
    <meta charset="utf-8" />
    <title>Certyfikat PhishGuard — ${recipientName.replace(/[<>&"]/g, '')}</title>
    <style>
      @page { size: landscape; margin: 8mm; }
      html, body {
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100%;
        background: #000000;
        display: flex;
        align-items: center;
        justify-content: center;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      img {
        display: block;
        max-width: 100%;
        max-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
      }
    </style>
  </head>
  <body>
    <img src="${dataUrl}" alt="Certyfikat PhishGuard" />
  </body>
</html>`);
  doc.close();

  const img = doc.querySelector('img');
  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };

  if (img && !img.complete) {
    img.onload = triggerPrint;
    img.onerror = () => {
      cleanup();
      window.print();
    };
  } else {
    window.setTimeout(triggerPrint, 80);
  }
}

function downloadCertificatePng(
  recipientName: string,
  issueDate: string,
  certCode: string,
  courseTitle: string,
  confirmationLead: string,
) {
  const dataUrl = renderCertificateDataUrl(
    recipientName,
    issueDate,
    certCode,
    courseTitle,
    confirmationLead,
  );
  if (!dataUrl) return;
  triggerPngDownload(dataUrl, recipientName);
}

function printCertificateOnly(
  recipientName: string,
  issueDate: string,
  certCode: string,
  courseTitle: string,
  confirmationLead: string,
) {
  const dataUrl = renderCertificateDataUrl(
    recipientName,
    issueDate,
    certCode,
    courseTitle,
    confirmationLead,
  );
  if (!dataUrl) {
    window.print();
    return;
  }
  openPrintIframeWithDataUrl(dataUrl, recipientName);
}

export function CertificateSection({
  courseTitle = COURSE_TITLE,
  description,
  confirmationLead = 'pomyślnie ukończył(a)',
  runKey,
}: CertificateSectionProps = {}) {
  const storageRunKey = runKey ?? 'default';

  const [record, setRecord] = useState<CertificateIssuanceRecord | null>(() =>
    loadCertificateIssuance(storageRunKey),
  );
  const [nameInput, setNameInput] = useState<string>(
    () => loadCertificateIssuance(storageRunKey)?.issuedName ?? '',
  );
  const [isEditingCorrection, setIsEditingCorrection] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    const stored = loadCertificateIssuance(storageRunKey);
    setRecord(stored);
    setNameInput(stored?.issuedName ?? '');
    setIsEditingCorrection(false);
    setValidationError(null);
  }, [storageRunKey]);

  const issuanceCount = record?.issuanceCount ?? 0;
  const hasIssued = record !== null;
  const isPermanentlyLocked = issuanceCount >= MAX_CERTIFICATE_ISSUANCES;
  const remainingCorrections = hasIssued
    ? Math.max(0, MAX_CERTIFICATE_ISSUANCES - issuanceCount)
    : 1;
  const isFormLocked = hasIssued && !isEditingCorrection;

  const issuedName = record?.issuedName ?? null;
  const issuedAt = useMemo(
    () => (record ? new Date(record.issuedAtIso) : new Date()),
    [record],
  );
  const issueDate = useMemo(() => formatPolishDate(issuedAt), [issuedAt]);
  const issuedCertCode = useMemo(
    () => (issuedName ? createCertificateCode(issuedName) : null),
    [issuedName],
  );
  const linkedInUrl = useMemo(
    () =>
      issuedCertCode
        ? buildLinkedInCertUrl(issuedCertCode, issuedAt, courseTitle)
        : null,
    [issuedCertCode, issuedAt, courseTitle],
  );

  const draftName = collapseNameWhitespace(nameInput);
  const isPreviewDraft = !hasIssued || isEditingCorrection;
  const previewName =
    isFormLocked && issuedName
      ? issuedName
      : draftName || issuedName || 'Imię i nazwisko';
  const previewCertCode =
    !isPreviewDraft && issuedCertCode ? issuedCertCode : 'DO WYSTAWIENIA';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (isPermanentlyLocked || isFormLocked) return;

    const candidate = collapseNameWhitespace(nameInput);
    if (!candidate) {
      setValidationError(
        'Wpisz imię i nazwisko przed wystawieniem certyfikatu.',
      );
      return;
    }

    if (!record) {
      const nextRecord: CertificateIssuanceRecord = {
        originalName: candidate,
        issuedName: candidate,
        issuedAtIso: new Date().toISOString(),
        issuanceCount: 1,
      };
      saveCertificateIssuance(storageRunKey, nextRecord);
      setRecord(nextRecord);
      setNameInput(candidate);
      setIsEditingCorrection(false);
      setValidationError(null);
      return;
    }

    const check = validateCertificateNameCorrection(
      record.originalName,
      candidate,
    );
    if (!check.allowed) {
      setValidationError(
        check.message ??
          'Nie można zapisać tej zmiany. Dozwolona jest wyłącznie poprawka własnych danych.',
      );
      return;
    }

    const nextRecord: CertificateIssuanceRecord = {
      originalName: record.originalName,
      issuedName: candidate,
      issuedAtIso: new Date().toISOString(),
      issuanceCount: MAX_CERTIFICATE_ISSUANCES,
    };
    saveCertificateIssuance(storageRunKey, nextRecord);
    setRecord(nextRecord);
    setNameInput(candidate);
    setIsEditingCorrection(false);
    setValidationError(null);
  };

  const handleStartCorrection = () => {
    if (!record || isPermanentlyLocked) return;
    setNameInput(record.issuedName);
    setValidationError(null);
    setIsEditingCorrection(true);
  };

  const handleCancelCorrection = () => {
    if (!record) return;
    setNameInput(record.issuedName);
    setValidationError(null);
    setIsEditingCorrection(false);
  };

  const sheetRef = useRef<HTMLElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const handleDownloadPng = async () => {
    if (!issuedName || !issuedCertCode || isExporting) return;
    setIsExporting(true);
    try {
      const capturedUrl =
        !isEditingCorrection && sheetRef.current
          ? await captureCertificateSheetPng(sheetRef.current)
          : null;
      if (capturedUrl) {
        triggerPngDownload(capturedUrl, issuedName);
        return;
      }
      downloadCertificatePng(
        issuedName,
        issueDate,
        issuedCertCode,
        courseTitle,
        confirmationLead,
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrintPdf = async () => {
    if (!issuedName || !issuedCertCode || isExporting) return;
    setIsExporting(true);
    try {
      const capturedUrl =
        !isEditingCorrection && sheetRef.current
          ? await captureCertificateSheetPng(sheetRef.current)
          : null;
      if (capturedUrl) {
        openPrintIframeWithDataUrl(capturedUrl, issuedName);
        return;
      }
      printCertificateOnly(
        issuedName,
        issueDate,
        issuedCertCode,
        courseTitle,
        confirmationLead,
      );
    } finally {
      setIsExporting(false);
    }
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
                `Wpisz imię i nazwisko i wystaw certyfikat ukończenia kursu ${COMPANY_NAME}, aby odblokować pobieranie PNG, PDF oraz dodanie do LinkedIn.`}
            </p>
          </div>
        </div>

        {!hasIssued && (
          <div
            className="cert-reminder-banner"
            data-testid="certificate-spelling-reminder"
          >
            <Info size={18} aria-hidden="true" />
            <span>
              Sprawdź dokładnie pisownię imienia i nazwiska przed kliknięciem{' '}
              <strong>Wystaw certyfikat</strong> — po wystawieniu przysługuje
              tylko jedna korekta (np. poprawa literówki).
            </span>
          </div>
        )}

        {isEditingCorrection && (
          <div
            className="cert-reminder-banner is-correction"
            data-testid="certificate-correction-reminder"
          >
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              Wprowadzasz jedyną dostępną korektę dla tego podejścia. Możesz
              poprawić literówkę, polskie znaki, kolejność lub brakujący człon —
              po zapisaniu dane zostaną trwale zablokowane.
            </span>
          </div>
        )}

        <form className="cert-form" onSubmit={handleSubmit}>
          <div className="cert-field">
            <div className="cert-field-label-row">
              <label htmlFor="certificate-full-name">
                Imię i nazwisko na certyfikacie
              </label>
              {isFormLocked && (
                <span
                  className={`cert-lock-badge${isPermanentlyLocked ? ' is-final' : ''}`}
                  data-testid="certificate-lock-badge"
                >
                  <Lock size={13} aria-hidden="true" />
                  {isPermanentlyLocked
                    ? 'Zablokowane na stałe'
                    : 'Wystawiono · pozostała 1 korekta'}
                </span>
              )}
            </div>
            <input
              id="certificate-full-name"
              type="text"
              value={nameInput}
              onChange={(event) => {
                setNameInput(event.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Np. Jan Nowak"
              autoComplete="name"
              maxLength={80}
              disabled={isFormLocked}
              className={isFormLocked ? 'is-locked' : undefined}
              aria-invalid={validationError ? 'true' : undefined}
              data-testid="input-certificate-name"
            />
          </div>

          {validationError && (
            <div
              className="cert-error-banner"
              role="alert"
              data-testid="certificate-validation-error"
            >
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="cert-form-actions">
            {!hasIssued && (
              <Button
                type="submit"
                disabled={!draftName}
                data-testid="button-generate-certificate"
              >
                <Sparkles size={18} />
                Wystaw certyfikat
              </Button>
            )}

            {isEditingCorrection && (
              <>
                <Button
                  type="submit"
                  disabled={!draftName}
                  data-testid="button-save-certificate-correction"
                >
                  <CheckCircle2 size={18} />
                  Zapisz poprawkę
                </Button>
                <Button
                  type="button"
                  variant="quiet"
                  onClick={handleCancelCorrection}
                  data-testid="button-cancel-certificate-correction"
                >
                  Anuluj
                </Button>
              </>
            )}

            {isFormLocked && remainingCorrections > 0 && (
              <Button
                type="button"
                variant="secondary"
                className="cert-correction-btn"
                onClick={handleStartCorrection}
                data-testid="button-edit-certificate-name"
              >
                <Pencil size={17} />
                Popraw dane (pozostała 1 zmiana)
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              disabled={!hasIssued || isExporting}
              onClick={handleDownloadPng}
              data-testid="button-download-certificate"
            >
              <Download size={18} />
              Pobierz PNG
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!hasIssued || isExporting}
              onClick={handlePrintPdf}
              data-testid="button-print-certificate"
            >
              <Printer size={18} />
              Drukuj / PDF
            </Button>
            {hasIssued && linkedInUrl ? (
              <a
                href={linkedInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="button button-secondary button-linkedin"
                data-testid="link-add-to-linkedin"
              >
                <span className="linkedin-mark" aria-hidden="true">
                  in
                </span>
                Dodaj do LinkedIn
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="button button-secondary button-linkedin"
                data-testid="link-add-to-linkedin"
              >
                <span className="linkedin-mark" aria-hidden="true">
                  in
                </span>
                Dodaj do LinkedIn
                <ExternalLink size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </form>

        <div
          className={`cert-status-note${isPermanentlyLocked ? ' is-locked-final' : ''}`}
          role="status"
          aria-live="polite"
          data-testid="certificate-status-note"
        >
          {!hasIssued ? (
            <>
              <Lock size={18} aria-hidden="true" />
              <span>
                Pobieranie PNG, zapis do PDF i dodanie do LinkedIn odblokują się
                po wpisaniu imienia i nazwiska oraz kliknięciu „Wystaw
                certyfikat”.
              </span>
            </>
          ) : isPermanentlyLocked ? (
            <>
              <Lock size={18} aria-hidden="true" />
              <span>
                Certyfikat wystawiony ostatecznie dla:{' '}
                <strong>{issuedName}</strong>. Limit korekt (1/1) został
                wykorzystany — możesz pobierać ten certyfikat dowolną liczbę
                razy. Aby wystawić certyfikat na inne dane, ukończ nową
                symulację.
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>
                Certyfikat wystawiony dla: <strong>{issuedName}</strong>. Możesz
                pobierać go dowolną liczbę razy jako PNG, PDF lub dodać do
                LinkedIn. W razie literówki przysługuje 1 jednorazowa korekta.
              </span>
            </>
          )}
        </div>
      </div>

      <div
        className={`cert-preview-bar${isPreviewDraft ? ' is-draft' : ' is-issued'}`}
        data-testid="certificate-preview-status"
      >
        <span className="cert-preview-pill">
          {!hasIssued
            ? 'Podgląd roboczy'
            : isEditingCorrection
              ? 'Podgląd poprawki'
              : 'Certyfikat wystawiony'}
        </span>
        <span className="cert-preview-caption">
          {!hasIssued
            ? 'Podgląd aktualizuje się na żywo — kliknij „Wystaw certyfikat”, aby zatwierdzić dane i odblokować eksport.'
            : isEditingCorrection
              ? `Pobierane pliki i link LinkedIn dotyczą aktualnie wystawionego certyfikatu (${issuedName}) do czasu zapisania poprawki.`
              : `Wszystkie eksporty (PNG, PDF, LinkedIn) zostaną wygenerowane dla: ${issuedName}.`}
        </span>
      </div>

      <article
        ref={sheetRef}
        className="cert-sheet"
        aria-label={`Certyfikat ukończenia kursu ${COMPANY_NAME} dla ${previewName}`}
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
                {previewName}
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
                <strong className="cert-code" data-testid="certificate-code">
                  {previewCertCode}
                </strong>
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
