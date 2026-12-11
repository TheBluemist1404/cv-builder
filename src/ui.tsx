import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';

import { auth } from './auth';

export function Navigation() {
  const navigate = useNavigate();
  const user = useSyncExternalStore(auth.subscribe, auth.getUser);
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });

  const isHome = pathname === '/';
  const isLibrary = pathname.startsWith('/my-cvs');

  const handleSignOut = () => {
    auth.clear();
    void navigate({ to: '/' });
  };

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-line bg-white">
      <div className="mx-auto flex h-full max-w-[1184px] items-center justify-between px-7 lg:px-12">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <span className="flex size-[30px] items-center justify-center rounded-md bg-primary font-mono text-[13px] font-semibold text-white">
              CV
            </span>
            <span className="text-base font-semibold text-primary">
              CV Builder
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1.5">
            <Link
              to="/"
              aria-current={isHome ? 'page' : undefined}
              className={`inline-flex h-[34px] items-center rounded-md px-2.5 text-sm transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                isHome
                  ? 'bg-primary-white font-semibold text-primary'
                  : 'text-tertiary hover:text-primary'
              }`}
            >
              Home
            </Link>
            <Link
              to="/my-cvs"
              aria-current={isLibrary ? 'page' : undefined}
              className={`inline-flex h-[34px] items-center rounded-md px-2.5 text-sm transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                isLibrary
                  ? 'bg-primary-white font-semibold text-primary'
                  : 'text-tertiary hover:text-primary'
              }`}
            >
              My CVs
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {(user?.name || user?.email) && (
            <span className="hidden sm:inline font-mono text-xs text-tertiary">
              {user.name || user.email}
            </span>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-9 items-center rounded-md px-3 text-sm font-medium text-primary transition-colors duration-150 ease-out hover:bg-primary-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

const SPINNER_SIZES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'size-4',
  md: 'size-5',
  lg: 'size-7',
};

export function Spinner({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
} = {}) {
  return (
    <span role="status" aria-label="Loading" className={`inline-flex ${className}`}>
      <Loader2
        className={`${SPINNER_SIZES[size]} animate-spin text-primary`}
        aria-hidden="true"
      />
    </span>
  );
}

export interface SegmentedOption {
  id: string;
  label: string;
  count?: number;
  ariaControls?: string;
}

interface SegmentedControlProps {
  options: SegmentedOption[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
  variant?: 'primary' | 'muted';
  className?: string;
}

export function SegmentedControl({
  options,
  value,
  onChange,
  ariaLabel,
  variant = 'primary',
  className = '',
}: SegmentedControlProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const trackClass =
    variant === 'muted'
      ? 'inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-line bg-ground p-[3px]'
      : 'inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-line bg-white p-[3px]';

  const focusAndSelect = (nextIndex: number) => {
    const nextOption = options[nextIndex];
    if (!nextOption) return;
    onChange(nextOption.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${trackClass} ${className}`}
    >
      {options.map((option, index) => {
        const isActive = option.id === value;
        const activeClass =
          variant === 'muted'
            ? 'bg-white font-semibold text-primary ring-1 ring-line'
            : 'bg-primary text-white';

        return (
          <button
            key={option.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            tabIndex={isActive ? 0 : -1}
            aria-selected={isActive}
            aria-controls={option.ariaControls}
            onClick={() => onChange(option.id)}
            onKeyDown={(event) => {
              if (options.length === 0) return;
              if (event.key === 'ArrowRight') {
                event.preventDefault();
                focusAndSelect((index + 1) % options.length);
              } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                focusAndSelect((index - 1 + options.length) % options.length);
              } else if (event.key === 'Home') {
                event.preventDefault();
                focusAndSelect(0);
              } else if (event.key === 'End') {
                event.preventDefault();
                focusAndSelect(options.length - 1);
              }
            }}
            className={`inline-flex h-[32px] items-center gap-1.5 rounded-[5px] px-3 text-sm transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 ${
              isActive
                ? activeClass
                : 'text-tertiary hover:text-primary'
            }`}
          >
            <span>{option.label}</span>
            {option.count !== undefined && (
              <span
                className={`font-mono text-xs ${
                  isActive && variant === 'primary'
                    ? 'text-white/85'
                    : 'text-tertiary'
                }`}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface PaginationControlsProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}

export function PaginationControls({
  page,
  pageSize,
  total,
  onPageChange,
}: PaginationControlsProps) {
  if (total <= pageSize) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const canGoPrev = page > 1;
  const canGoNext = page < totalPages;

  return (
    <div className="mt-7 flex items-center justify-between border-t border-line pt-4">
      <p className="font-mono text-xs text-tertiary">
        Page {page} of {totalPages} ({total} items)
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex size-9 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors duration-150 ease-out hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-ground disabled:text-btn-disabled"
        >
          <span className="sr-only">Previous page</span>
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>

        <span
          aria-current="page"
          className="inline-flex size-9 items-center justify-center rounded-md border border-primary bg-white font-mono text-xs font-medium text-primary"
        >
          {page}
        </span>

        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex size-9 items-center justify-center rounded-md border border-line bg-white text-tertiary transition-colors duration-150 ease-out hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-ground disabled:text-btn-disabled"
        >
          <span className="sr-only">Next page</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

const openModalStack: symbol[] = [];
let savedBodyOverflow: string | null = null;
let rootHadInertBeforeModal = false;

const MODAL_SIZE_CLASS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
};

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  role?: 'dialog' | 'alertdialog';
  size?: 'sm' | 'md' | 'lg';
  disableClose?: boolean;
  hideCloseButton?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusTo?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  title,
  description,
  ariaLabel,
  ariaLabelledBy,
  ariaDescribedBy,
  role = 'dialog',
  size = 'md',
  disableClose = false,
  hideCloseButton = false,
  initialFocusRef,
  returnFocusTo,
  children,
}: ModalDialogProps) {
  const autoTitleId = useId();
  const autoDescriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  const initialFocusRefHolder = useRef(initialFocusRef);
  const returnFocusToRef = useRef(returnFocusTo);

  onCloseRef.current = onClose;
  disableCloseRef.current = disableClose;
  initialFocusRefHolder.current = initialFocusRef;
  returnFocusToRef.current = returnFocusTo;

  useEffect(() => {
    if (!open) return;

    const modalId = Symbol('modal-dialog');
    const isFirstModal = openModalStack.length === 0;
    openModalStack.push(modalId);
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const appRoot = document.getElementById('root');
    if (isFirstModal) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      rootHadInertBeforeModal = appRoot?.hasAttribute('inert') ?? false;
      if (appRoot && !rootHadInertBeforeModal) {
        appRoot.setAttribute('inert', '');
      }
    }

    const focusableSelector =
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const raf = requestAnimationFrame(() => {
      if (openModalStack[openModalStack.length - 1] !== modalId) return;
      const preferred = initialFocusRefHolder.current?.current;
      if (
        preferred &&
        preferred.isConnected &&
        !preferred.hasAttribute('disabled') &&
        preferred.getAttribute('aria-disabled') !== 'true'
      ) {
        preferred.focus();
        return;
      }
      const firstFocusable =
        dialogRef.current?.querySelector<HTMLElement>(focusableSelector);
      firstFocusable?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openModalStack[openModalStack.length - 1] !== modalId) {
        return;
      }

      if (event.key === 'Escape') {
        if (!disableCloseRef.current) {
          event.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(focusableSelector),
        ).filter(
          (el) => el.offsetParent !== null || el === document.activeElement,
        );

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!active || !dialogRef.current.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', handleKeyDown);

      const idx = openModalStack.lastIndexOf(modalId);
      if (idx !== -1) {
        openModalStack.splice(idx, 1);
      }

      if (openModalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow ?? '';
        savedBodyOverflow = null;
        if (appRoot && !rootHadInertBeforeModal) {
          appRoot.removeAttribute('inert');
        }
        rootHadInertBeforeModal = false;
      }

      const previous = previousFocusRef.current;
      const fallback = returnFocusToRef.current?.current;
      const target =
        fallback && fallback.isConnected
          ? fallback
          : previous && previous.isConnected && previous !== document.body
            ? previous
            : null;
      target?.focus?.();
    };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const labelledBy = ariaLabelledBy ?? (title ? autoTitleId : undefined);
  const describedBy =
    ariaDescribedBy ?? (description ? autoDescriptionId : undefined);

  return createPortal(
    <div
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget && !disableClose) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-default-text/30 p-4 backdrop-blur-[1px]"
    >
      <div
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-label={labelledBy ? undefined : ariaLabel}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        onClick={(event) => event.stopPropagation()}
        className={`w-full ${MODAL_SIZE_CLASS[size]} rounded-[10px] border border-line bg-white p-6 shadow-lg`}
      >
        {title && (
          <div className="mb-4 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2
                id={autoTitleId}
                className="text-lg font-semibold text-primary"
              >
                {title}
              </h2>
              {description && (
                <p
                  id={autoDescriptionId}
                  className="mt-1 text-sm leading-relaxed text-tertiary"
                >
                  {description}
                </p>
              )}
            </div>
            {!hideCloseButton && (
              <button
                type="button"
                aria-label="Close dialog"
                disabled={disableClose}
                onClick={() => {
                  if (!disableClose) onClose();
                }}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-tertiary transition-colors duration-150 ease-out hover:bg-primary-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  isPending?: boolean;
  returnFocusTo?: RefObject<HTMLElement | null>;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  isPending = false,
  returnFocusTo,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  return (
    <ModalDialog
      open={open}
      onClose={onCancel}
      role="alertdialog"
      size="md"
      disableClose={isPending}
      hideCloseButton
      ariaLabelledBy={titleId}
      ariaDescribedBy={descriptionId}
      initialFocusRef={cancelRef}
      returnFocusTo={returnFocusTo}
    >
      <div className="flex items-start gap-3.5">
        {danger && (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red/10 text-red">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-semibold text-primary">
            {title}
          </h2>
          <p
            id={descriptionId}
            className="mt-1.5 text-sm leading-relaxed text-tertiary"
          >
            {description}
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          ref={cancelRef}
          type="button"
          aria-disabled={isPending || undefined}
          onClick={() => {
            if (!isPending) onCancel();
          }}
          className={`inline-flex h-9 items-center justify-center rounded-md border border-line bg-white px-4 text-sm font-medium text-primary transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
            isPending ? 'cursor-not-allowed opacity-50' : 'hover:border-primary'
          }`}
        >
          {cancelLabel}
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={onConfirm}
          className={`inline-flex h-9 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium text-white transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
            danger
              ? 'bg-red hover:opacity-90 focus-visible:ring-red'
              : 'bg-primary hover:bg-primary-hover active:bg-primary-darken focus-visible:ring-primary'
          }`}
        >
          {isPending && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </ModalDialog>
  );
}
