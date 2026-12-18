import { type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import Detector from '@/pages/detector';
import {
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
import { Button, Card, Modal } from '@/components/phishguard-ui';
import { TrainingModule } from '@/components/TrainingModule';

const queryClient = new QueryClient();

function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [modalOpen, setModalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(true);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem('phishguard-theme');
    const shouldUseDark = savedTheme !== 'light';
    setDarkMode(shouldUseDark);
    document.documentElement.classList.toggle('dark', shouldUseDark);
    document.documentElement.classList.toggle('light', !shouldUseDark);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location]);

  const toggleTheme = () => {
    const nextTheme = !darkMode;
    setDarkMode(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme);
    document.documentElement.classList.toggle('light', !nextTheme);
    window.localStorage.setItem('phishguard-theme', nextTheme ? 'dark' : 'light');
  };

  const closeMenu = () => setMenuOpen(false);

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

      <main className="page-main">{children}</main>

      <footer className="footer">
        <div className="container footer-row">
          <Link className="brand" href="/" data-testid="link-footer-home">
            <span className="brand-mark" aria-hidden="true">
              <Eye size={19} />
            </span>
            <span>PhishGuard</span>
          </Link>
          <Button size="small" variant="quiet" onClick={() => setModalOpen(true)}>
            O projekcie
          </Button>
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
    </div>
  );
}

function WelcomePage() {
  return (
    <AppLayout>
      <section className="welcome-section" aria-labelledby="welcome-title">
        <div className="container welcome-inner">
          <h1 id="welcome-title">PhishGuard</h1>
          <p className="welcome-description">
            PhishGuard pozwala ćwiczyć bezpieczną obsługę poczty w widoku przypominającym codzienną
            skrzynkę e-mail. Sprawdzasz nadawców, linki oraz załączniki i uczysz się reagować na
            podejrzane wiadomości bez presji i bez ryzyka.
          </p>
          <div className="welcome-actions">
            <Button href="/szkolenie" data-testid="link-start-training">
              Rozpocznij szkolenie <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </div>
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
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
