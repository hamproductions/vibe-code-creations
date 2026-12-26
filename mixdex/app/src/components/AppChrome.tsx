import { BookOpen, CircleHelp, ListChecks, Megaphone, Moon, Sun, type LucideIcon } from 'lucide-react';
import { CATALOG } from '../data/catalog';
import { FAMILY_GROUPS } from '../data/families';
import { useDisplay } from '../display';
import { AccountLine } from '../personal/account';
import type { AppView, ThemeMode } from '../types';
import { cx, IconButton } from './ui';

interface NavProps {
  current: AppView;
  learningCount: number;
  onNavigate: (to: AppView) => void;
}

function useDestinations(): { to: AppView; label: string; icon: LucideIcon }[] {
  const { d } = useDisplay();
  return [
    { to: 'codex', label: d.navCodex, icon: BookOpen },
    { to: 'practice', label: d.navPractice, icon: Megaphone },
    { to: 'mine', label: d.navMine, icon: ListChecks },
  ];
}

export function AppHeader({
  current,
  learningCount,
  onNavigate,
  theme,
  onToggleTheme,
  onToggleLang,
  onOpenGuide,
}: NavProps & {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onOpenGuide: () => void;
}) {
  const { d, lang } = useDisplay();
  const destinations = useDestinations();
  return (
    <header className="border-b border-line bg-canvas md:sticky md:top-0 md:z-30">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('codex')}
          className="ctl rounded text-xl font-extrabold tracking-tight"
        >
          MIX<span className="text-accent">DEX</span>
        </button>

        <nav aria-label={d.navLabel} className="hidden h-full gap-7 md:flex">
          {destinations.map(({ to, label }) => (
            <button
              key={to}
              type="button"
              aria-current={current === to ? 'page' : undefined}
              onClick={() => onNavigate(to)}
              className={cx(
                'flex items-center gap-1.5 border-y-2 border-t-transparent text-sm font-semibold transition-colors',
                current === to
                  ? 'border-b-accent text-ink'
                  : 'border-b-transparent text-ink-2 hover:text-ink'
              )}
            >
              {label}
              {to === 'mine' && learningCount > 0 && (
                <span className="text-xs tabular-nums text-ink-3"> {learningCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="-mr-2 flex items-center">
          <IconButton label={d.navGuide} icon={CircleHelp} onClick={onOpenGuide} />
          <IconButton
            label={theme === 'dark' ? d.themeLight : d.themeDark}
            icon={theme === 'dark' ? Sun : Moon}
            onClick={onToggleTheme}
          />
          <button
            type="button"
            lang={lang === 'en' ? 'ja' : 'en'}
            aria-label={d.langToggleLabel}
            onClick={onToggleLang}
            className="ctl min-w-11 rounded-lg px-2 text-sm font-bold text-ink-2 transition-colors hover:bg-sunken hover:text-ink"
          >
            {d.langToggle}
          </button>
        </div>
      </div>
    </header>
  );
}

export function TabBar({ current, learningCount, onNavigate }: NavProps) {
  const { d } = useDisplay();
  return (
    <nav
      aria-label={d.navLabel}
      className="fixed inset-x-0 bottom-0 z-30 grid h-[var(--tabbar)] grid-cols-3 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {useDestinations().map(({ to, label, icon: Icon }) => {
        const active = current === to;
        return (
          <button
            key={to}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(to)}
            className={cx(
              '-mt-px flex flex-col items-center justify-center gap-0.5 border-t-2 text-xs font-semibold',
              active ? 'border-accent text-ink' : 'border-transparent text-ink-2'
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            <span>
              {label}
              {to === 'mine' && learningCount > 0 && (
                <span className="tabular-nums"> {learningCount}</span>
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export function AppFooter({ onOpenGuide }: { onOpenGuide: () => void }) {
  const { d } = useDisplay();
  return (
    <footer className="border-t border-line pb-[var(--tabbar)] md:pb-0">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 text-xs text-ink-3 sm:px-6">
        <span>{d.footerCount(FAMILY_GROUPS.length, CATALOG.length)}</span>
        <AccountLine connectLabel={d.syncWithAccount} />
        <button
          type="button"
          onClick={onOpenGuide}
          className="ctl rounded font-semibold text-ink-2 underline-offset-4 hover:text-ink hover:underline"
        >
          {d.navGuide}
        </button>
      </div>
    </footer>
  );
}
