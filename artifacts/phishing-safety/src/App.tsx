import { type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Detector from '@/pages/detector';
import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  Clock3,
  Eye,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { MailAnalyzer } from './components/mail-analyzer';
import { MatrixLoader } from './components/matrix-loader';
import { AsciiSentinelHero } from './components/ascii-sentinel-hero';
import './components/certificate-section.css';
import { Button, Card, Modal } from '@/components/phishguard-ui';
import { TrainingModule } from '@/components/TrainingModule';

import SimulationAdmin from '@/pages/simulation-admin';

import { ExtensionDownloadFab } from '@/components/extension-download-fab';

const queryClient = new QueryClient();

function AppLayout({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const [modalOpen, setModalOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem('phishguard-theme') !== 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.documentElement.classList.toggle('light', !darkMode);
  }, [darkMode]);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location]);

  const toggleTheme = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    document.documentElement.classList.toggle('light', !nextDark);
    window.localStorage.setItem('phishguard-theme', nextDark ? 'dark' : 'light');
  };

  const closeMenu = () => setMenuOpen(false);
  const handleGoBack = () => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      setLocation('/');
    }
  };

  return (
    <div className="page-shell" id="top">
      <header className="topbar">
        <nav className="container nav-wrap" aria-label="Nawigacja główna">
          <Link
            className="brand"
            href="/"
            aria-label="PhishGuard — strona główna"
            data-testid="link-home"
            onClick={closeMenu}
          >
            <span className="brand-mark" aria-hidden="true">
              <Eye size={21} strokeWidth={2.2} />
            </span>
            <span>PhishGuard</span>
          </Link>

          <div id="primary-navigation" className={`nav-links${menuOpen ? ' is-open' : ''}`}>
            <Link
              className="nav-link"
              href="/szkolenie"
              aria-current={location === '/szkolenie' ? 'page' : undefined}
              data-testid="link-training"
              onClick={closeMenu}
            >
              Szkolenie
            </Link>
            <Link
              className="nav-link"
              href="/symulacja"
              aria-current={location === '/symulacja' ? 'page' : undefined}
              data-testid="link-simulation"
              onClick={closeMenu}
            >
              Symulacja
            </Link>
            <Link
              className="nav-link"
              href="/sprawdz-maila"
              aria-current={location === '/sprawdz-maila' ? 'page' : undefined}
              data-testid="link-check-email"
              onClick={closeMenu}
            >
              Sprawdź maila
            </Link>
          </div>

          <div className="nav-actions">
            <button
              className="icon-button"
              type="button"
              aria-label={darkMode ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
              title={darkMode ? 'Włącz jasny motyw' : 'Włącz ciemny motyw'}
              onClick={toggleTheme}
              data-testid="button-toggle-theme"
            >
              {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button
              className="icon-button menu-toggle"
              type="button"
              aria-label={menuOpen ? 'Zamknij nawigację' : 'Otwórz nawigację'}
              aria-expanded={menuOpen}
              aria-controls="primary-navigation"
              onClick={() => setMenuOpen(!menuOpen)}
              data-testid="button-toggle-menu"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>
      </header>

      <main className="page-main">
        {location !== '/' && (
          <div className="container subpage-back-bar">
            <button
              type="button"
              className="back-nav-button"
              onClick={handleGoBack}
              data-testid="button-go-back"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Wróć</span>
            </button>
          </div>
        )}
        {children}
      </main>

      <footer className="footer">
        <div className="container footer-row">
          <div className="footer-links">
            <Button size="small" variant="quiet" onClick={() => setModalOpen(true)}>
              O projekcie
            </Button>
            <Button
              size="small"
              variant="quiet"
              onClick={() => setPrivacyOpen(true)}
              data-testid="button-footer-privacy"
            >
              Polityka prywatności
            </Button>
          </div>
          <div className="footer-links">
            <Link href="/szkolenie" data-testid="link-footer-training">
              Szkolenie
            </Link>
            <Link href="/symulacja" data-testid="link-footer-simulation">
              Symulacja
            </Link>
            <Link href="/sprawdz-maila" data-testid="link-footer-check-email">
              Sprawdź maila
            </Link>
          </div>
        </div>
      </footer>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="O PhishGuard">
        <p>
          PhishGuard to bezpieczna przestrzeń do ćwiczenia rozpoznawania phishingu i sprawdzania
          podejrzanych wiadomości e-mail we własnym tempie.
        </p>
      </Modal>

      <Modal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title="Polityka prywatności"
      >
        <p>
          <strong>Nie pobieramy danych osobowych i nigdzie ich nie zapisujemy.</strong>
        </p>
        <p>
          Wszystkie ćwiczenia i analizy wiadomości działają wyłącznie doraźnie na Twoje żądanie —
          nie gromadzimy danych użytkowników, nie tworzymy profili i nie przechowujemy sprawdzanych
          treści ani zrzutów ekranu.
        </p>
      </Modal>
    </div>
  );
}

function WelcomePage() {
  return (
    <AppLayout>
      <MatrixLoader />
      <section className="welcome-section" aria-labelledby="welcome-title">
        <div className="container welcome-grid">
          <div className="welcome-inner">
            <h1 id="welcome-title">Zanim klikniesz — sprawdź.</h1>
            <p className="welcome-description">
              PhishGuard to kompleksowe, całkowicie bezpłatne narzędzie, które przygotuje Cię do
              rozpoznawania phishingu w codziennej poczcie. Przejdź praktyczne szkolenie, sprawdź się
              w realistycznym teście w symulacji skrzynki i zdobądź imienny certyfikat ukończenia
              gotowy do dodania do CV — a na co dzień chroń swoją skrzynkę lekkim pluginem do
              przeglądarki.
            </p>
            <div className="welcome-actions">
              <Button href="/szkolenie" data-testid="link-start-training">
                Rozpocznij szkolenie <ArrowRight size={18} aria-hidden="true" />
              </Button>
            </div>
          </div>

          <AsciiSentinelHero />
        </div>
      </section>
    </AppLayout>
  );
}

function TrainingPage() {
  return (
    <AppLayout>
      <section className="subpage-section" aria-labelledby="training-title">
        <div className="container">
          <div className="subpage-header">
            <h1 id="training-title">Szkolenie</h1>
            <p>Krok po kroku przećwicz sprawdzanie i obsługę podejrzanych wiadomości.</p>
          </div>
          <TrainingModule />
        </div>
      </section>
    </AppLayout>
  );
}

function SimulationPage() {
  return (
    <AppLayout>
      <section className="subpage-section" aria-labelledby="simulation-title">
        <div className="container">
          <div className="subpage-header">
            <h1 id="simulation-title">Symulacja</h1>
            <p>Dedykowany moduł do utrwalania nawyków — w przygotowaniu.</p>
          </div>
          <Card className="module-card">
            <div className="module-meta">
              <Clock3 size={16} aria-hidden="true" /> Moduł w przygotowaniu
            </div>
            <div className="eyebrow">
              <span className="eyebrow-dot" />
              Zapowiedź modułu
            </div>
            <h3>Tu pojawi się symulacja</h3>
            <p>Przestrzeń na przyszłe ćwiczenia praktyczne w bezpiecznym otoczeniu.</p>
            <span className="coming-soon">
              <CircleHelp size={15} aria-hidden="true" /> Bez aktywnej symulacji
            </span>
          </Card>
        </div>
      </section>
    </AppLayout>
  );
}

function CheckEmailPage() {
  return (
    <AppLayout>
      <section className="subpage-section" aria-labelledby="check-email-title">
        <div className="container">
          <div className="subpage-header">
            <h1 id="check-email-title">Sprawdź maila</h1>
            <p>Wybierz przykład lub wklej wiadomość, aby ocenić nadawcę, treść i linki.</p>
          </div>
          <MailAnalyzer />
        </div>
      </section>
    </AppLayout>
  );
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={WelcomePage} />
        <Route path="/szkolenie" component={TrainingPage} />
        <Route path="/symulacja" component={SimulationPage} />
        <Route path="/sprawdz-maila" component={CheckEmailPage} />
        <Route path="/admin" component={SimulationAdmin} />
        <Route path="/detector" component={Detector} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  useEffect(() => {
    const useDark = window.localStorage.getItem('phishguard-theme') !== 'light';
    document.documentElement.classList.toggle('dark', useDark);
    document.documentElement.classList.toggle('light', !useDark);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <ExtensionDownloadFab />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
