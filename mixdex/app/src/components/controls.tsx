import { LayoutGrid, List, Volume2, VolumeX } from 'lucide-react';
import { useDisplay } from '../display';
import type { CodexDensity, ScriptMode } from '../types';
import { IconButton, Segmented } from './ui';

export function ScriptToggle() {
  const { d, scriptMode, setScriptMode } = useDisplay();
  return (
    <Segmented<ScriptMode>
      label={d.scriptLabel}
      value={scriptMode}
      onChange={setScriptMode}
      options={[
        { value: 'paired', label: d.scriptPaired },
        { value: 'romaji', label: d.scriptRomaji },
        { value: 'jp', label: d.scriptJp },
      ]}
    />
  );
}

export function DensityToggle({
  value,
  onChange,
}: {
  value: CodexDensity;
  onChange: (density: CodexDensity) => void;
}) {
  const { d } = useDisplay();
  return (
    <Segmented<CodexDensity>
      label={d.layoutLabel}
      value={value}
      onChange={onChange}
      options={[
        { value: 'cards', label: d.viewCards, icon: LayoutGrid, iconOnly: true },
        { value: 'compact', label: d.viewCompact, icon: List, iconOnly: true },
      ]}
    />
  );
}

export function EndingToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  const { d } = useDisplay();
  return (
    <label className="ctl inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-accent-fill"
      />
      {d.includeExt}
    </label>
  );
}

export function SoundToggle() {
  const { d, muted, setMuted } = useDisplay();
  return (
    <IconButton
      label={muted ? d.unmute : d.mute}
      icon={muted ? VolumeX : Volume2}
      onClick={() => setMuted(!muted)}
    />
  );
}
