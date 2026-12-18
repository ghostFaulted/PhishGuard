import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Laptop, LoaderCircle, Monitor, Puzzle, ShieldCheck, Terminal } from 'lucide-react';
import { Modal } from '@/components/phishguard-ui';

type PlatformId = 'windows' | 'apple' | 'linux';

type CopyTarget = {
  id: string;
  label: string;
  value: string;
};

type InstallStep = {
  title: string;
  detail: string;
};

type DownloadOption = {
  id: string;
  label: string;
  filename: string;
  variant: 'primary' | 'secondary';
};

type PlatformConfig = {
  id: PlatformId;
  label: string;
  eyebrow: string;
  lead: string;
  downloads: DownloadOption[];
  copyHeading: string;
  copyTargets: CopyTarget[];
  steps: InstallStep[];
  videoFile?: string;
  videoAriaLabel?: string;
};

const PLATFORM_CONFIGS: Record<PlatformId, PlatformConfig> = {
  windows: {
    id: 'windows',
    label: 'Windows',
    eyebrow: 'Windows · Chrome, Microsoft Edge i Firefox',
    lead: 'Sprawdzaj podejrzane wiadomości lokalnie w Gmailu i Outlooku w swojej przeglądarce na Windows.',
    downloads: [
      {
        id: 'win-chromium',
        label: 'Pobierz dla Chrome i Edge',
        filename: 'phishguard-extension.zip',
        variant: 'primary',
      },
      {
        id: 'win-firefox',
        label: 'Pobierz dla Firefox',
        filename: 'phishguard-extension-firefox.zip',
        variant: 'secondary',
      },
    ],
    copyHeading: 'Adres strony rozszerzeń',
    copyTargets: [
      { id: 'chrome', label: 'Google Chrome', value: 'chrome://extensions' },
      { id: 'edge', label: 'Microsoft Edge', value: 'edge://extensions' },
      { id: 'firefox', label: 'Mozilla Firefox', value: 'about:debugging#/runtime/this-firefox' },
    ],
    steps: [
      {
        title: 'Pobierz i rozpakuj archiwum',
        detail: 'Kliknij prawym przyciskiem myszy na pobrany plik ZIP i wybierz „Wyodrębnij wszystkie...” do stałego folderu (np. w Dokumentach).',
      },
      {
        title: 'Otwórz stronę rozszerzeń',
        detail: 'Skopiuj adres dla Chrome, Edge lub Firefox powyżej i wklej go w pasek adresu nowej karty (Ctrl+V, potem Enter).',
      },
      {
        title: 'Chrome / Edge: włącz „Tryb dewelopera” i załaduj folder',
        detail: 'Włącz przełącznik „Tryb dewelopera”, kliknij „Załaduj rozpakowane” i wskaż rozpakowany folder z plikiem manifest.json.',
      },
      {
        title: 'Firefox: wczytaj dodatek jednym kliknięciem',
        detail: 'Na stronie about:debugging kliknij „Wczytaj tymczasowy dodatek...” i wskaż pobrany plik phishguard-extension-firefox.zip lub manifest.json.',
      },
      {
        title: 'Przypnij ikonę i odśwież Gmaila lub Outlooka (F5)',
        detail: 'Przypnij ikonę PhishGuard do paska przeglądarki i odśwież kartę poczty. Przy zwykłych mailach zobaczysz plakietkę „N”, a przy podejrzanych — baner ostrzegawczy.',
      },
    ],
    videoFile: 'phishguard-install-windows.mp4',
    videoAriaLabel: 'Film instruktażowy instalacji wtyczki PhishGuard w systemie Windows',
  },
  apple: {
    id: 'apple',
    label: 'Apple',
    eyebrow: 'Apple macOS · Safari (oraz Chrome, Edge, Firefox)',
    lead: 'Zainstaluj wtyczkę PhishGuard w Apple Safari na macOS lub wybierz gotową paczkę dla Chrome, Edge albo Firefox na Macu.',
    downloads: [
      {
        id: 'apple-safari',
        label: 'Pobierz dla Safari (macOS)',
        filename: 'phishguard-extension-safari.zip',
        variant: 'primary',
      },
      {
        id: 'apple-chromium',
        label: 'Chrome / Edge (macOS)',
        filename: 'phishguard-extension.zip',
        variant: 'secondary',
      },
      {
        id: 'apple-firefox',
        label: 'Firefox (macOS)',
        filename: 'phishguard-extension-firefox.zip',
        variant: 'secondary',
      },
    ],
    copyHeading: 'Przydatne skróty i adresy dla macOS',
    copyTargets: [
      {
        id: 'safari-cmd',
        label: 'Safari — konwerter Xcode (opcjonalnie w Terminalu)',
        value: 'xcrun safari-web-extension-converter ./web-extension --app-name "PhishGuard"',
      },
      {
        id: 'mac-firefox',
        label: 'Mozilla Firefox (macOS)',
        value: 'about:debugging#/runtime/this-firefox',
      },
    ],
    steps: [
      {
        title: 'Pobierz i rozpakuj phishguard-extension-safari.zip',
        detail: 'W Finderze otwórz folder Pobrane i kliknij dwukrotnie pobrany plik ZIP — macOS automatycznie go rozpakuje.',
      },
      {
        title: 'Uruchom plik zainstaluj-w-safari.command',
        detail: 'Kliknij dwukrotnie zainstaluj-w-safari.command (wymaga bezpłatnego Xcode z App Store). Jeśli macOS zapyta o zgodę, kliknij prawym przyciskiem → Otwórz.',
      },
      {
        title: 'Kliknij Uruchom (▶) w oknie Xcode',
        detail: 'W otwartym oknie Xcode kliknij przycisk trójkąta ▶ w lewym górnym rogu, aby zbudować i zarejestrować rozszerzenie PhishGuard w Safari.',
      },
      {
        title: 'Włącz rozszerzenie w ustawieniach Safari',
        detail: 'Otwórz Safari → Ustawienia → Zaawansowane → zaznacz „Pokazuj funkcje dla deweloperów stron”, w menu Deweloper wybierz „Zezwól na niepodpisane rozszerzenia”, a następnie w Ustawienia → Rozszerzenia zaznacz PhishGuard.',
      },
      {
        title: 'Odśwież Gmaila lub Outlooka (⌘R)',
        detail: 'Zezwól rozszerzeniu na dostęp do mail.google.com lub Outlooka i odśwież kartę poczty, aby zobaczyć status i ostrzeżenia PhishGuard.',
      },
    ],
    videoFile: 'phishguard-install-apple.mp4',
    videoAriaLabel: 'Film instruktażowy instalacji wtyczki PhishGuard w Apple Safari na macOS',
  },
  linux: {
    id: 'linux',
    label: 'Linux',
    eyebrow: 'Linux · Chrome, Chromium, Brave, Edge i Firefox',
    lead: 'Sprawdzaj podejrzane wiadomości lokalnie w Gmailu i Outlooku w przeglądarkach opartych na Chromium lub w Firefoxie na systemie Linux.',
    downloads: [
      {
        id: 'linux-chromium',
        label: 'Pobierz dla Chrome / Chromium / Brave / Edge',
        filename: 'phishguard-extension.zip',
        variant: 'primary',
      },
      {
        id: 'linux-firefox',
        label: 'Pobierz dla Firefox (Linux)',
        filename: 'phishguard-extension-firefox.zip',
        variant: 'secondary',
      },
    ],
    copyHeading: 'Adres strony rozszerzeń i rozpakowanie',
    copyTargets: [
      { id: 'linux-chrome', label: 'Chrome / Chromium / Brave', value: 'chrome://extensions' },
      { id: 'linux-edge', label: 'Microsoft Edge (Linux)', value: 'edge://extensions' },
      { id: 'linux-firefox', label: 'Mozilla Firefox (Linux)', value: 'about:debugging#/runtime/this-firefox' },
      { id: 'linux-unzip', label: 'Rozpakowanie w terminalu', value: 'unzip ~/Pobrane/phishguard-extension.zip -d ~/phishguard-extension' },
    ],
    steps: [
      {
        title: 'Pobierz i rozpakuj archiwum ZIP',
        detail: 'W menedżerze plików kliknij prawym przyciskiem pobrany plik ZIP i wybierz „Wypakuj tutaj” lub użyj polecenia unzip powyżej, aby zapisać folder na stałe (np. ~/phishguard-extension).',
      },
      {
        title: 'Otwórz stronę rozszerzeń w przeglądarce',
        detail: 'Skopiuj adres dla Chrome/Chromium, Edge lub Firefox powyżej i wklej go w pasek adresu nowej karty (Ctrl+V, Enter).',
      },
      {
        title: 'Chrome / Chromium / Brave / Edge: włącz „Tryb dewelopera” i załaduj katalog',
        detail: 'Włącz przełącznik „Tryb dewelopera”, kliknij „Załaduj rozpakowane” i wskaż rozpakowany katalog zawierający plik manifest.json.',
      },
      {
        title: 'Firefox: wczytaj dodatek tymczasowo',
        detail: 'Na stronie about:debugging kliknij „Wczytaj tymczasowy dodatek...” i wskaż pobrany plik phishguard-extension-firefox.zip lub rozpakowany plik manifest.json.',
      },
      {
        title: 'Przypnij ikonę i odśwież Gmaila lub Outlooka (F5)',
        detail: 'Przypnij ikonę PhishGuard do paska narzędzi przeglądarki i odśwież kartę poczty. Przy zwykłych mailach zobaczysz plakietkę „N”, a przy podejrzanych — baner ostrzegawczy.',
      },
    ],
    videoFile: 'phishguard-install-linux.mp4',
    videoAriaLabel: 'Film instruktażowy instalacji wtyczki PhishGuard w systemie Linux',
  },
};

function detectDefaultPlatform(): PlatformId {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`.toLowerCase();
  if (/mac|iphone|ipad|ipod/.test(ua)) return 'apple';
  if (/linux|x11/.test(ua) && !/android/.test(ua)) return 'linux';
  return 'windows';
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when Clipboard API is restricted in embedded contexts.
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ExtensionDownloadFab() {
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<PlatformId>(() => detectDefaultPlatform());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyStatusMessage, setCopyStatusMessage] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const resetTimerRef = useRef<number | null>(null);

  const config = PLATFORM_CONFIGS[platform];
  const guideVideoUrl = config.videoFile ? `${import.meta.env.BASE_URL}${config.videoFile}` : null;

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handlePlatformChange = (nextPlatform: PlatformId) => {
    setPlatform(nextPlatform);
    setDownloadError('');
    setCopiedId(null);
    setCopyStatusMessage('');
  };

  const handleDownload = async (option: DownloadOption) => {
    if (downloadingId) return;
    setDownloadingId(option.id);
    setDownloadError('');

    try {
      const url = `${import.meta.env.BASE_URL}${option.filename}`;
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = option.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      setDownloadError('Nie udało się pobrać paczki. Spróbuj ponownie za chwilę.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopy = async (target: CopyTarget) => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }

    const copied = await copyTextToClipboard(target.value);
    if (copied) {
      setCopiedId(target.id);
      setCopyStatusMessage(`Skopiowano ${target.value} dla ${target.label}.`);
    } else {
      setCopiedId(null);
      setCopyStatusMessage(`Nie udało się skopiować automatycznie. Zaznacz ręcznie ${target.value}.`);
    }

    resetTimerRef.current = window.setTimeout(() => {
      setCopiedId(null);
      setCopyStatusMessage('');
      resetTimerRef.current = null;
    }, 2600);
  };

  const primaryDownload = config.downloads[0];
  const secondaryDownloads = config.downloads.slice(1);

  return (
    <>
      <div className="extension-fab-wrap">
        <button
          type="button"
          className="extension-fab"
          onClick={() => setOpen(true)}
          aria-label="Pobierz wtyczkę PhishGuard do Chrome, Edge, Firefox i Safari"
          aria-haspopup="dialog"
          aria-expanded={open}
          title="Pobierz wtyczkę PhishGuard"
          data-testid="button-extension-fab"
        >
          <Puzzle size={24} strokeWidth={2.1} aria-hidden="true" />
        </button>
        <span className="extension-fab-tooltip" aria-hidden="true">
          Wtyczka do poczty
        </span>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Wtyczka PhishGuard do poczty"
        className="extension-modal-panel"
        closeLabel="Zamknij"
      >
        <div className="extension-modal-body" data-testid="extension-install-modal">
          <div
            className="extension-platform-tabs"
            role="tablist"
            aria-label="Wybierz system operacyjny"
          >
            <button
              type="button"
              role="tab"
              aria-selected={platform === 'windows'}
              className={`extension-platform-tab${platform === 'windows' ? ' is-active' : ''}`}
              onClick={() => handlePlatformChange('windows')}
              data-testid="tab-platform-windows"
            >
              <Monitor size={16} aria-hidden="true" />
              Windows
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={platform === 'apple'}
              className={`extension-platform-tab${platform === 'apple' ? ' is-active' : ''}`}
              onClick={() => handlePlatformChange('apple')}
              data-testid="tab-platform-apple"
            >
              <Laptop size={16} aria-hidden="true" />
              Apple
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={platform === 'linux'}
              className={`extension-platform-tab${platform === 'linux' ? ' is-active' : ''}`}
              onClick={() => handlePlatformChange('linux')}
              data-testid="tab-platform-linux"
            >
              <Terminal size={16} aria-hidden="true" />
              Linux
            </button>
          </div>

          <div className="extension-modal-meta">
            <span className="eyebrow">
              <span className="eyebrow-dot" />
              {config.eyebrow}
            </span>
          </div>

          <p className="extension-modal-lead">{config.lead}</p>

          <div className="extension-download-card">
            <button
              type="button"
              className="button button-primary extension-download-btn"
              onClick={() => handleDownload(primaryDownload)}
              disabled={downloadingId !== null}
              data-testid="link-download-extension"
            >
              {downloadingId === primaryDownload.id ? (
                <>
                  <LoaderCircle size={18} className="detector-spinner" aria-hidden="true" />
                  Przygotowywanie paczki...
                </>
              ) : (
                <>
                  <Download size={18} aria-hidden="true" />
                  {primaryDownload.label}
                </>
              )}
            </button>

            {secondaryDownloads.length > 0 && (
              <div className={`extension-secondary-downloads${secondaryDownloads.length > 1 ? ' is-two-col' : ''}`}>
                {secondaryDownloads.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="button button-secondary button-small extension-download-btn"
                    onClick={() => handleDownload(option)}
                    disabled={downloadingId !== null}
                    data-testid={`button-download-${option.id}`}
                  >
                    {downloadingId === option.id ? (
                      <>
                        <LoaderCircle size={16} className="detector-spinner" aria-hidden="true" />
                        Pobieranie...
                      </>
                    ) : (
                      <>
                        <Download size={16} aria-hidden="true" />
                        {option.label}
                      </>
                    )}
                  </button>
                ))}
              </div>
            )}

            {downloadError && (
              <p className="extension-download-error" role="alert">
                {downloadError}
              </p>
            )}
          </div>

          <section className="extension-section" aria-labelledby="extension-copy-heading">
            <h3 id="extension-copy-heading">{config.copyHeading}</h3>
            <div className="extension-copy-grid">
              {config.copyTargets.map((target) => {
                const isCopied = copiedId === target.id;
                return (
                  <div className="extension-copy-item" key={target.id}>
                    <div className="extension-copy-info">
                      <span className="extension-copy-browser">{target.label}</span>
                      <code className="extension-copy-url">{target.value}</code>
                    </div>
                    <button
                      type="button"
                      className={`extension-copy-btn${isCopied ? ' is-copied' : ''}`}
                      onClick={() => handleCopy(target)}
                      aria-label={`Skopiuj ${target.value} dla ${target.label}`}
                      data-testid={`button-copy-${target.id}-url`}
                    >
                      {isCopied ? (
                        <>
                          <Check size={15} aria-hidden="true" />
                          Skopiowano
                        </>
                      ) : (
                        <>
                          <Copy size={15} aria-hidden="true" />
                          Kopiuj
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="sr-only" role="status" aria-live="polite">
              {copyStatusMessage}
            </p>
          </section>

          <section className="extension-section" aria-labelledby="extension-steps-heading">
            <h3 id="extension-steps-heading">Instrukcja instalacji krok po kroku</h3>
            <ol className="extension-steps">
              {config.steps.map((step, index) => (
                <li key={step.title} className="extension-step">
                  <span className="extension-step-index" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className="extension-step-content">
                    <strong>{step.title}</strong>
                    <span>{step.detail}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {guideVideoUrl && (
            <section className="extension-section" aria-labelledby="extension-video-heading">
              <h3 id="extension-video-heading">Film instruktażowy ({config.label})</h3>
              <div className="extension-video-card">
                <video
                  key={platform}
                  className="extension-video-player"
                  src={guideVideoUrl}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={config.videoAriaLabel}
                  data-testid="video-extension-install-guide"
                >
                  Twoja przeglądarka nie obsługuje odtwarzania wideo MP4.
                </video>
              </div>
            </section>
          )}

          <div className="extension-privacy" data-testid="extension-privacy-note">
            <ShieldCheck size={19} aria-hidden="true" />
            <div>
              <strong>Pełna prywatność — działanie lokalne</strong>
              <p>
                Rozszerzenie analizuje wyłącznie aktualnie otwartą wiadomość lokalnie w przeglądarce. Nie łączy kont pocztowych (brak OAuth i API) i nie wysyła treści e-maili na żadne serwery.
              </p>
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
