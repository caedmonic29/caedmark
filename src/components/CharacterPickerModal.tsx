import { Check, Shuffle, X } from 'lucide-react';
import {
  CHARACTER_PRESETS,
  FEMALE_HAIRS,
  FEMALE_OUTFITS,
  HAIR_COLORS,
  MALE_HAIRS,
  MALE_OUTFITS,
  OUTFIT_PALETTES,
  SKIN_TONES,
  normalizeAppearanceForGender,
  randomizeAppearance,
  type CharacterAppearance,
  type CharacterGender,
  type EyewearStyle,
} from '../config/characterPresets';

interface CharacterPickerModalProps {
  appearance: CharacterAppearance;
  onChangeAppearance: (next: CharacterAppearance) => void;
  onClose: () => void;
}

const EYEWEAR_OPTIONS: { id: EyewearStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'sunglasses', label: 'Shades' },
];

export function CharacterPickerModal({
  appearance,
  onChangeAppearance,
  onClose,
}: CharacterPickerModalProps) {
  const isMale = appearance.gender === 'male';
  const genderPresets = CHARACTER_PRESETS.filter((p) => p.appearance.gender === appearance.gender);
  const outfitOptions = isMale ? MALE_OUTFITS : FEMALE_OUTFITS;
  const hairOptions = isMale ? MALE_HAIRS : FEMALE_HAIRS;

  const handleSelectGender = (gender: CharacterGender) => {
    if (gender === appearance.gender) return;
    onChangeAppearance(normalizeAppearanceForGender(appearance, gender));
  };

  const handleRandomize = () => {
    onChangeAppearance(randomizeAppearance(appearance.gender, appearance.guestName));
  };

  return (
    <aside
      role="dialog"
      aria-label="Choose character and variations"
      className="pointer-events-auto fixed top-20 right-4 bottom-4 z-30 flex w-[min(376px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900/95 text-slate-100 shadow-2xl max-sm:top-auto max-sm:max-h-[60vh]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-white">Choose Character</h2>
          <p className="text-xs text-slate-400">Drag 3D view to inspect all angles</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRandomize}
            title="Randomize look"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
            Random
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character selector"
            className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 whitespace-nowrap shrink-0 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Done
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
        {/* Guest Name Input */}
        <label className="block">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-slate-300">Your Name</span>
            <span className="text-[11px] text-slate-400">Shown above character</span>
          </div>
          <div className="relative mt-1.5">
            <input
              type="text"
              maxLength={24}
              value={appearance.guestName}
              onChange={(e) =>
                onChangeAppearance({
                  ...appearance,
                  guestName: e.target.value,
                })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              placeholder="Enter your name..."
              className="w-full rounded-xl border border-white/15 bg-slate-950/75 px-3 py-2 pr-8 text-xs font-medium text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            {appearance.guestName && (
              <button
                type="button"
                onClick={() =>
                  onChangeAppearance({
                    ...appearance,
                    guestName: '',
                  })
                }
                aria-label="Clear name"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </label>

        {/* Gender Segmented Selector */}
        <div>
          <span className="text-xs font-medium text-slate-300">Character Type</span>
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => handleSelectGender('male')}
              className={`rounded-lg py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                isMale
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              Male
            </button>
            <button
              type="button"
              onClick={() => handleSelectGender('female')}
              className={`rounded-lg py-2 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                !isMale
                  ? 'bg-sky-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              Female
            </button>
          </div>
        </div>

        {/* Ready-Made Character Presets */}
        <div>
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-slate-300">Presets</span>
            <span className="text-[11px] text-slate-400">
              {isMale ? 'Male variations' : 'Female variations'}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {genderPresets.map((preset) => {
              const active = appearance.presetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChangeAppearance({
                      ...preset.appearance,
                      guestName: appearance.guestName,
                    })
                  }
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'border-sky-400 bg-sky-500/15'
                      : 'border-white/12 bg-slate-950/55 hover:border-white/30 hover:bg-slate-800/75'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: preset.appearance.topHex }}
                      aria-hidden="true"
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: preset.appearance.accentHex }}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="mt-2 text-xs font-semibold text-white">{preset.name}</span>
                  <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                    {preset.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Outfit Style */}
        <div>
          <span className="text-xs font-medium text-slate-300">Outfit Style</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {outfitOptions.map((opt) => {
              const active = appearance.outfit === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChangeAppearance({
                      ...appearance,
                      presetId: 'custom',
                      outfit: opt.id,
                    })
                  }
                  className={`rounded-lg border px-2 py-2 text-xs font-medium whitespace-nowrap truncate transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/12 bg-slate-950/55 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairstyle */}
        <div>
          <span className="text-xs font-medium text-slate-300">Hairstyle</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {hairOptions.map((opt) => {
              const active = appearance.hairStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChangeAppearance({
                      ...appearance,
                      presetId: 'custom',
                      hairStyle: opt.id,
                    })
                  }
                  className={`rounded-lg border px-2 py-2 text-xs font-medium whitespace-nowrap truncate transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/12 bg-slate-950/55 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Eyewear */}
        <div>
          <span className="text-xs font-medium text-slate-300">Eyewear</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {EYEWEAR_OPTIONS.map((opt) => {
              const active = appearance.eyewear === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChangeAppearance({
                      ...appearance,
                      presetId: 'custom',
                      eyewear: opt.id,
                    })
                  }
                  className={`rounded-lg border px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/12 bg-slate-950/55 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Skin Tone */}
        <div>
          <span className="text-xs font-medium text-slate-300">Skin Tone</span>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            {SKIN_TONES.map((tone) => {
              const active = appearance.skinHex.toLowerCase() === tone.hex.toLowerCase();
              return (
                <button
                  key={tone.hex}
                  type="button"
                  title={tone.label}
                  aria-label={`Skin tone: ${tone.label}`}
                  onClick={() =>
                    onChangeAppearance({
                      ...appearance,
                      presetId: 'custom',
                      skinHex: tone.hex,
                    })
                  }
                  className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    active ? 'border-sky-400 ring-2 ring-sky-400/40' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: tone.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Hair Color */}
        <div>
          <span className="text-xs font-medium text-slate-300">Hair Color</span>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            {HAIR_COLORS.map((hc) => {
              const active = appearance.hairHex.toLowerCase() === hc.hex.toLowerCase();
              return (
                <button
                  key={hc.hex}
                  type="button"
                  title={hc.label}
                  aria-label={`Hair color: ${hc.label}`}
                  onClick={() =>
                    onChangeAppearance({
                      ...appearance,
                      presetId: 'custom',
                      hairHex: hc.hex,
                    })
                  }
                  className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    active ? 'border-sky-400 ring-2 ring-sky-400/40' : 'border-white/25'
                  }`}
                  style={{ backgroundColor: hc.hex }}
                />
              );
            })}
          </div>
        </div>

        {/* Outfit Color Palette */}
        <div>
          <span className="text-xs font-medium text-slate-300">Outfit Color</span>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {OUTFIT_PALETTES.map((pal) => {
              const active =
                appearance.topHex.toLowerCase() === pal.topHex.toLowerCase() &&
                appearance.accentHex.toLowerCase() === pal.accentHex.toLowerCase();
              return (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() =>
                    onChangeAppearance({
                      ...appearance,
                      presetId: 'custom',
                      topHex: pal.topHex,
                      bottomHex: pal.bottomHex,
                      accentHex: pal.accentHex,
                    })
                  }
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-white'
                      : 'border-white/12 bg-slate-950/55 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex shrink-0 overflow-hidden rounded-full border border-white/25">
                    <span
                      className="h-4 w-2"
                      style={{ backgroundColor: pal.topHex }}
                      aria-hidden="true"
                    />
                    <span
                      className="h-4 w-2"
                      style={{ backgroundColor: pal.accentHex }}
                      aria-hidden="true"
                    />
                  </span>
                  <span className="truncate text-[11px] font-medium">{pal.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle footer shortcut */}
      <div className="flex items-center justify-between border-t border-white/10 bg-slate-950/60 px-4 py-2.5 text-[11px] text-slate-400">
        <span>Saved automatically</span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
        >
          <X className="h-3 w-3" aria-hidden="true" />
          Esc to close
        </button>
      </div>
    </aside>
  );
}
