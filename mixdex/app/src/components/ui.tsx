import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react';
import { Search, X, type LucideIcon } from 'lucide-react';
import { useDisplay } from '../display';
import type { Lang } from '../types';

export const cx = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(' ');

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> };

const VARIANT = {
  primary:
    'bg-accent-fill text-white hover:bg-accent-fill-hover active:bg-accent-fill-hover disabled:bg-sunken disabled:text-ink-3',
  secondary:
    'border border-line bg-surface text-ink hover:border-edge active:bg-sunken disabled:text-ink-3',
  ghost:
    'text-ink-2 hover:bg-sunken hover:text-ink active:bg-line disabled:text-ink-3 aria-disabled:bg-transparent aria-disabled:text-ink-3',
};

export function Button({
  variant = 'secondary',
  icon: Icon,
  className,
  children,
  ...props
}: ButtonProps & { variant?: keyof typeof VARIANT; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      className={cx(
        'ctl inline-flex items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors',
        VARIANT[variant],
        className
      )}
      {...props}
    >
      {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  icon: Icon,
  filled,
  className,
  ...props
}: Omit<ButtonProps, 'children'> & { label: string; icon: LucideIcon; filled?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'ctl-sq inline-flex shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-sunken active:bg-line disabled:text-ink-3 aria-disabled:bg-transparent aria-disabled:text-ink-3',
        filled ? 'text-accent' : 'text-ink-2 hover:text-ink',
        className
      )}
      {...props}
    >
      <Icon className={cx('size-[1.125rem]', filled && 'fill-current')} aria-hidden="true" />
    </button>
  );
}

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  iconOnly?: boolean;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  stretch = false,
}: {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  stretch?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cx('inline-flex rounded-lg bg-sunken px-0.5', stretch && 'w-full')}
    >
      {options.map(({ value: option, label: text, icon: Icon, iconOnly }) => {
        const active = option === value;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            aria-label={iconOnly ? text : undefined}
            title={iconOnly ? text : undefined}
            onClick={() => onChange(option)}
            className={cx(
              'ctl flex items-stretch rounded-lg px-0.5 py-1',
              stretch && 'flex-auto'
            )}
          >
            <span
              className={cx(
                'flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-[0.8125rem] font-semibold transition-colors',
                iconOnly ? 'px-2' : stretch ? 'px-1 sm:px-2.5' : 'px-2 sm:px-2.5',
                active ? 'bg-surface text-ink ring-1 ring-edge' : 'text-ink-2 hover:text-ink'
              )}
            >
              {Icon && (
                <Icon
                  className={cx('size-4 shrink-0', !iconOnly && 'max-sm:hidden')}
                  aria-hidden="true"
                />
              )}
              {!iconOnly && <span className="truncate">{text}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Chip({
  active,
  icon: Icon,
  className,
  children,
  ...props
}: ButtonProps & { active?: boolean; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cx('group ctl inline-flex shrink-0 items-center rounded-lg', className)}
      {...props}
    >
      <span
        className={cx(
          'inline-flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[0.8125rem] font-semibold transition-colors',
          active
            ? 'bg-ink text-canvas'
            : active === false
              ? 'bg-sunken text-ink-2 group-hover:text-ink'
              : 'border border-edge text-ink group-hover:bg-sunken'
        )}
      >
        {Icon && <Icon className="size-3.5" aria-hidden="true" />}
        {children}
      </span>
    </button>
  );
}

export function ScrollRow({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cx('no-scrollbar -mx-4 -my-1 flex gap-1.5 overflow-x-auto px-4 py-1', className)}
    >
      {children}
    </div>
  );
}

export function SearchField({
  label,
  value,
  onChange,
  inputRef,
  shortcut,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  shortcut?: string;
}) {
  const { d } = useDisplay();
  const ownRef = useRef<HTMLInputElement>(null);
  const ref = inputRef ?? ownRef;
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3"
        aria-hidden="true"
      />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        className="ctl w-full rounded-lg border border-edge bg-surface pl-9 pr-11 text-base text-ink placeholder:text-ink-3 focus:border-accent md:text-sm"
      />
      {value ? (
        <button
          type="button"
          aria-label={d.clearSearch}
          onClick={() => {
            onChange('');
            ref.current?.focus();
          }}
          className="ctl-sq absolute right-0 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-lg text-ink-2 hover:text-ink"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : (
        shortcut && (
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 font-sans text-xs text-ink-3 md:pointer-fine:block">
            {shortcut}
          </kbd>
        )
      )}
    </div>
  );
}

const DIALOG_SHAPE = {
  side: 'ml-auto mr-0 my-0 h-dvh max-h-none w-full max-w-2xl sm:border-l starting:translate-x-6',
  center:
    'mx-auto mb-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-2xl sm:my-auto sm:max-h-[86dvh] sm:w-[calc(100%-2.5rem)] sm:rounded-2xl sm:border starting:translate-y-4',
};

export function Dialog({
  title,
  subtitle,
  subtitleLang,
  meta,
  variant = 'center',
  className,
  action,
  top,
  footer,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  subtitleLang?: Lang;
  meta?: ReactNode;
  variant?: keyof typeof DIALOG_SHAPE;
  className?: string;
  /** Beside the close button. */
  action?: ReactNode;
  /** Stays above the part that scrolls. */
  top?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const { d } = useDisplay();
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let pressedBackdrop = false;
    const onDown = (e: PointerEvent) => {
      pressedBackdrop = e.target === el;
    };
    const onClick = (e: MouseEvent) => {
      if (pressedBackdrop && e.target === el) close.current();
    };
    const onCancel = (e: Event) => {
      if (e.target !== el) return;
      e.preventDefault();
      close.current();
    };
    const onNativeClose = (e: Event) => {
      if (e.target === el) close.current();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('click', onClick);
    el.addEventListener('cancel', onCancel);
    el.addEventListener('close', onNativeClose);
    el.showModal();
    el.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('click', onClick);
      el.removeEventListener('cancel', onCancel);
      el.removeEventListener('close', onNativeClose);
      el.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={cx(
        'overflow-hidden border-line bg-canvas p-0 text-ink transition duration-200 ease-out backdrop:bg-black/55 starting:opacity-0',
        DIALOG_SHAPE[variant],
        className
      )}
    >
      <div className={cx('flex flex-col', variant === 'side' ? 'h-full' : 'max-h-[inherit]')}>
        <header className="flex items-start justify-between gap-3 border-b border-line py-3 pl-4 pr-2 short:py-0 sm:pl-6 sm:pr-4">
          <div className="min-w-0 py-1.5">
            {meta}
            <h2 className="text-xl font-extrabold leading-tight tracking-tight text-balance">
              {title}
            </h2>
            {subtitle && (
              <p lang={subtitleLang} className="mt-1 text-sm text-ink-2">
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center">
            {action}
            <IconButton label={d.close} icon={X} onClick={onClose} />
          </div>
        </header>
        {top}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && (
          <footer className="border-t border-line bg-canvas px-4 short:has-data-away:hidden pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 short:pb-[calc(0.375rem+env(safe-area-inset-bottom))] short:pt-1.5 sm:px-6">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}

export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 py-12 sm:items-center sm:py-20 sm:text-center">
      <h2 className="text-lg font-bold">{title}</h2>
      {body && <p className="max-w-md text-sm leading-relaxed text-ink-2">{body}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

export function ProgressBar({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      className="h-1 overflow-hidden bg-sunken"
    >
      <div
        className="h-full bg-ink transition-[width] duration-200"
        style={{ width: `${total ? (value / total) * 100 : 0}%` }}
      />
    </div>
  );
}

export interface ToastMessage {
  text: string;
  onUndo: () => void;
}

export function Toast({ toast, onDone }: { toast: ToastMessage | null; onDone: () => void }) {
  const { d } = useDisplay();
  const [held, setHeld] = useState(false);
  useEffect(() => setHeld(false), [toast]);
  useEffect(() => {
    if (!toast || held) return;
    const timer = window.setTimeout(onDone, 7000);
    return () => window.clearTimeout(timer);
  }, [toast, held, onDone]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar)+0.75rem)] z-40 flex justify-center px-4 md:bottom-6"
    >
      {toast && (
        <div
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg bg-ink py-1 pl-4 pr-1 text-sm text-canvas"
        >
          <span className="truncate">{toast.text}</span>
          <button
            type="button"
            onClick={() => {
              toast.onUndo();
              onDone();
            }}
            className="ctl shrink-0 rounded-md px-3 font-bold underline underline-offset-4"
          >
            {d.undo}
          </button>
        </div>
      )}
    </div>
  );
}
