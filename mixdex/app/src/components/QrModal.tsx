import React, { useMemo, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { QrCode } from '../utils/qrcodegen';
import { getDict, mixTitle } from '../data/i18n';
import type { Lang, MixItem } from '../types';

interface QrModalProps {
  mix: MixItem;
  lang: Lang;
  onClose: () => void;
}

export function QrModal({ mix, lang, onClose }: QrModalProps) {
  const d = getDict(lang);
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const u = new URL(window.location.href);
    u.hash = `#/mix/${encodeURIComponent(mix.slug)}?lang=${lang}`;
    return u.toString();
  }, [mix.slug, lang]);

  const qrSvg = useMemo(() => {
    const qr = QrCode.encodeText(shareUrl || `https://mixdex.app/#/mix/${mix.slug}`, QrCode.Ecc.MEDIUM);
    const pad = 4;
    const size = qr.size + pad * 2;
    let path = '';
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) {
        if (qr.getModule(x, y)) {
          path += `M${x + pad},${y + pad}h1v1h-1z `;
        }
      }
    }
    return { size, path };
  }, [shareUrl, mix.slug]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-dialog-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#E6E4DF] bg-[#FAF9F6] p-6 shadow-xl dark:border-[#262630] dark:bg-[#14141A]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="qr-dialog-title" className="text-lg font-bold text-[#141418] dark:text-[#F3F2EE]">
              {d.shareTitle}
            </h3>
            <p className="mt-0.5 text-sm text-[#66645E] dark:text-[#9A99A6]">
              {mixTitle(mix, lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={d.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#66645E] hover:bg-[#EFECE6] hover:text-[#141418] dark:text-[#9A99A6] dark:hover:bg-[#22222C] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-5 flex justify-center rounded-xl border border-[#E6E4DF] bg-white p-4 dark:border-[#262630]">
          <svg
            viewBox={`0 0 ${qrSvg.size} ${qrSvg.size}`}
            className="h-48 w-48"
            role="img"
            aria-label={`${d.shareTitle}: ${mixTitle(mix, lang)}`}
          >
            <rect width="100%" height="100%" fill="#ffffff" />
            <path d={qrSvg.path} fill="#141418" />
          </svg>
        </div>

        <p className="mb-3 text-xs text-[#66645E] dark:text-[#9A99A6]">{d.shareHelp}</p>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label={d.shareTitle}
            className="min-w-0 flex-1 rounded-lg border border-[#E6E4DF] bg-white px-3 py-2 font-mono-tabular text-xs text-[#35343B] dark:border-[#262630] dark:bg-[#0E0E13] dark:text-[#D1D0DA]"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#141418] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2A2A34] dark:bg-[#F3F2EE] dark:text-[#141418] dark:hover:bg-white whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? d.linkCopied : d.copyLink}
          </button>
        </div>
      </div>
    </div>
  );
}
