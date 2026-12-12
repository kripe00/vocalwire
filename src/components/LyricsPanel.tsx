import React, { useMemo } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { LanguageCode } from '../dsp/types';
import { parseLyricsToSyllables } from '../sequencer/g2p';

interface LyricsPanelProps {
  lyrics: string;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeLyrics: (lyrics: string) => void;
  onResetLyrics: () => void;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({
  lyrics,
  language,
  onChangeLanguage,
  onChangeLyrics,
  onResetLyrics,
}) => {
  const parsed = useMemo(() => parseLyricsToSyllables(lyrics, language), [lyrics, language]);

  return (
    <section
      aria-label="Lyrics and ARPABET G2P Phonetic Editor"
      className="studio-surface rounded-xl p-3 sm:p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#00f0ff]" />
          <h2 className="text-sm font-semibold tracking-wide text-[#eef5ff]">
            Choral Lyrics &amp; ARPABET Syllabifier
          </h2>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#00e5a0]/10 text-[#00e5a0] border border-[#00e5a0]/25">
            {parsed.syllables.length} SYLLABLES
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Pronunciation Language"
            className="inline-flex rounded-md bg-[#0b1018] border border-white/10 p-0.5"
          >
            <button
              id="btn-lang-en"
              type="button"
              onClick={() => onChangeLanguage('en')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                language === 'en'
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff] font-semibold'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff]'
              }`}
            >
              EN
            </button>
            <button
              id="btn-lang-no"
              type="button"
              onClick={() => onChangeLanguage('no')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                language === 'no'
                  ? 'bg-[#00e5a0]/20 text-[#00e5a0] font-semibold'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff]'
              }`}
            >
              NO
            </button>
          </div>

          <button
            id="btn-reset-lyrics"
            type="button"
            onClick={onResetLyrics}
            className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-mono text-[#9fb1ca] hover:text-[#eef5ff] bg-[#111824] hover:bg-[#192334] border border-white/10 transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
      </div>

      <textarea
        id="textarea-lyrics"
        aria-label="Custom Choir Lyrics"
        rows={4}
        value={lyrics}
        onChange={(e) => onChangeLyrics(e.target.value)}
        placeholder={
          language === 'no'
            ? 'Skriv valgfri norsk sangtekst (valgfrie bindestreker som stjer-ne-lys)...'
            : 'Type any English lyrics (optional hyphens like hal-le-lu-jah)...'
        }
        className="studio-inset w-full rounded-lg px-3 py-2 text-base sm:text-sm text-[#eef5ff] placeholder:text-[#56657d] font-mono leading-relaxed focus:outline-none focus:border-[#00f0ff]/50 resize-y"
      />

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-mono text-[#7f8fa8]">
          <span className="sm:hidden">G2P PHONEMES [ONSET · NUCLEUS · CODA]</span>
          <span className="hidden sm:inline">LIVE G2P PHONEME DECOMPOSITION [ONSET · NUCLEUS · CODA]</span>
          <span>CYAN = DICT · AMBER = RULE</span>
        </div>

        <div
          id="phonetic-preview-chips"
          className="studio-inset rounded-lg p-2.5 max-h-36 overflow-y-auto flex flex-wrap gap-1.5"
        >
          {parsed.syllables.slice(0, 64).map((syl, idx) => {
            const isDict = syl.source === 'dict';
            const onsetStr = syl.onset.join(' ');
            const codaStr = syl.coda.join(' ');
            return (
              <div
                key={`${syl.word}-${idx}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-mono ${
                  isDict
                    ? 'bg-[#00f0ff]/8 border-[#00f0ff]/25 text-[#d7f7ff]'
                    : 'bg-[#ffb020]/10 border-[#ffb020]/30 text-[#ffe6b3]'
                }`}
              >
                <span className="font-sans font-semibold text-[#eef5ff]">{syl.text}</span>
                <span className="text-[#697a94]">:</span>
                {onsetStr && <span className="text-[#8da4c2]">{onsetStr}</span>}
                <span className={isDict ? 'text-[#00f0ff] font-bold' : 'text-[#ffb020] font-bold'}>
                  {syl.nucleus}
                </span>
                {codaStr && <span className="text-[#ff2e93]">{codaStr}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
