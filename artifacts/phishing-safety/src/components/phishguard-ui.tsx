import { tr } from "../lib/i18n";
import { useEffect, useId, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import { Link } from 'wouter';

type ButtonStyleProps = {
  variant?: 'primary' | 'secondary' | 'quiet';
  size?: 'default' | 'small';
  className?: string;
  children?: ReactNode;
};

type LinkButtonProps = ButtonStyleProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
type NativeButtonProps = ButtonStyleProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: never };

export function Button(props: LinkButtonProps | NativeButtonProps) {
  const { variant = 'primary', size = 'default', className = '', children } = props;
  const classes = `button button-${variant}${size === 'small' ? ' button-small' : ''}${className ? ` ${className}` : ''}`;

  if ('href' in props && typeof props.href === 'string') {
    const { href, variant: _variant, size: _size, className: _className, children: _children, ...linkProps } = props as LinkButtonProps;
    if (href.startsWith('/')) {
      return <Link className={classes} href={href} {...linkProps}>{children}</Link>;
    }
    return <a className={classes} href={href} {...linkProps}>{children}</a>;
  }

  const { type, variant: _variant, size: _size, className: _className, children: _children, ...buttonProps } = props as NativeButtonProps;
  return <button className={classes} type={type ?? 'button'} {...buttonProps}>{children}</button>;
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <article className={`module-card${className ? ` ${className}` : ''}`}>{children}</article>;
}

export function Badge({ variant, children }: { variant: 'safe' | 'suspicious'; children: ReactNode }) {
  return (
    <span className={`badge badge-${variant}`}>
      {variant === 'safe' ? <Check size={15} aria-hidden="true" /> : <AlertTriangle size={15} aria-hidden="true" />}{children}
    </span>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const boundedValue = Math.max(0, Math.min(100, value));
  return (
    <div
      className="journey-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={boundedValue}
    >
      <span style={{ width: `${boundedValue}%` }} />
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  className = '',
  closeLabel = tr("Rozumiem"),
  hideFooterButton = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
  closeLabel?: string;
  hideFooterButton?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const focusable = () => panel?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    focusable()?.[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key === 'Tab') {
        const items = focusable();
        if (!items?.length) {
          event.preventDefault();
          panel?.focus();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div
        className={`modal-panel${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={panelRef}
      >
        <div className="modal-top">
          <h2 id={titleId}>{title}</h2>
          <button className="icon-button modal-close" type="button" onClick={onClose} aria-label={tr("Zamknij okno")}>
            <X size={19} />
          </button>
        </div>
        {children}
        {!hideFooterButton && (
          <div className="modal-footer">
            <Button variant="secondary" size="small" type="button" onClick={onClose}>{closeLabel}</Button>
          </div>
        )}
      </div>
    </div>
  );
}
