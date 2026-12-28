import { useMemo, useRef } from 'react';
import { Check, Copy } from 'lucide-react';
import { mixTitle } from '../data/i18n';
import { useDisplay } from '../display';
import { useCopy } from '../hooks/useCopy';
import { QrCode } from '../utils/qrcodegen';
import type { MixItem } from '../types';
import { Button, Dialog } from './ui';

const QUIET_ZONE = 4;

function qrPath(text: string): { size: number; path: string } {
  const qr = QrCode.encodeText(text, QrCode.Ecc.MEDIUM);
  let path = '';
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.getModule(x, y)) path += `M${x + QUIET_ZONE},${y + QUIET_ZONE}h1v1h-1z `;
    }
  }
  return { size: qr.size + QUIET_ZONE * 2, path };
}

export function QrModal({ mix, onClose }: { mix: MixItem; onClose: () => void }) {
  const { d, lang } = useDisplay();
  const [copyState, copy] = useCopy();
  const linkRef = useRef<HTMLInputElement>(null);

  const shareUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.hash = `#/mix/${encodeURIComponent(mix.slug)}?lang=${lang}`;
    return url.toString();
  }, [mix.slug, lang]);
  const qr = useMemo(() => qrPath(shareUrl), [shareUrl]);

  const copyLabel = copyState === 'copied' ? d.copied : copyState === 'failed' ? d.copyFailed : d.copyLink;

  return (
    <Dialog
      title={d.shareTitle}
      subtitle={mixTitle(mix, lang)}
      onClose={onClose}
      className="sm:max-w-sm"
    >
      <div className="space-y-4 px-4 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6">
        <svg
          viewBox={`0 0 ${qr.size} ${qr.size}`}
          className="mx-auto size-56 rounded-lg"
          role="img"
          aria-label={`QR: ${mixTitle(mix, lang)}`}
        >
          <rect width="100%" height="100%" fill="#ffffff" />
          <path d={qr.path} fill="#141418" />
        </svg>
        <p className="text-sm text-ink-2">{d.shareHelp}</p>
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1 text-xs font-semibold text-ink-2">
            {d.shareLink}
            <input
              ref={linkRef}
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
              className="ctl mt-1 block w-full rounded-lg border border-edge bg-surface px-3 text-base font-normal text-ink md:text-sm"
            />
          </label>
          <Button
            aria-label={copyLabel}
            variant="primary"
            icon={copyState === 'copied' ? Check : Copy}
            onClick={() => {
              linkRef.current?.select();
              void copy(shareUrl);
            }}
          >
            <span role="status">{copyLabel}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
