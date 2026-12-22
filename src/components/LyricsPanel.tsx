import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, RotateCcw, Sparkles, Undo2, Wand2 } from 'lucide-react';
import { LanguageCode } from '../dsp/types';
import { ChoirSong, VOCALISE_MODE_OPTIONS, VocaliseMode } from '../sequencer/ChoirScheduler';
import { parseLyricsToSyllables, parseTimedLrcLyrics } from '../sequencer/g2p';
import { analyzeLyricsAlignment, autoFormatLyricsForSong } from '../sequencer/lyricsFormatter';

interface LyricsPanelProps {
  song?: ChoirSong | null;
  bpm?: number;
  lyrics: string;
  language: LanguageCode;
  hasVocalVoices?: boolean;
  vocaliseMode?: VocaliseMode;
  onChangeVocaliseMode?: (mode: VocaliseMode) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  onChangeLyrics: (lyrics: string) => void;
  onResetLyrics: () => void;
}

export const LyricsPanel: React.FC<LyricsPanelProps> = ({
  song = null,
  bpm = 96,
  lyrics,
  language,
  hasVocalVoices = true,
  vocaliseMode = 'text',
  onChangeVocaliseMode,
  onChangeLanguage,
  onChangeLyrics,
  onResetLyrics,
}) => {
  const parsed = useMemo(() => parseLyricsToSyllables(lyrics, language), [lyrics, language]);
  const timedLrc = useMemo(() => parseTimedLrcLyrics(lyrics, language), [lyrics, language]);
  const alignment = useMemo(
    () => analyzeLyricsAlignment(lyrics, song, bpm, language),
    [lyrics, song, bpm, language],
  );
  const [undoRawLyrics, setUndoRawLyrics] = useState<string | null>(null);
  const lyricsFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUndoRawLyrics(null);
  }, [song?.id]);

  const applyAutoFormat = (sourceText: string) => {
    const result = autoFormatLyricsForSong(sourceText, song, bpm, language);
    if (result.changed) {
      setUndoRawLyrics(sourceText);
      onChangeLyrics(result.formatted);
    } else {
      setUndoRawLyrics(null);
      if (result.formatted !== lyrics) {
        onChangeLyrics(result.formatted);
      }
    }
  };

  const handleLyricsFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    const text = await file.text();
    applyAutoFormat(text);
  };

  const handlePaste = (ev: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = ev.clipboardData.getData('text');
    if (!pasted) return;
    const wordCount = pasted.trim().split(/\s+/).filter(Boolean).length;
    if (!pasted.includes('\n') && wordCount < 4) {
      return;
    }
    ev.preventDefault();
    const el = ev.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? lyrics.length;
    const combined = `${lyrics.slice(0, start)}${pasted}${lyrics.slice(end)}`;
    applyAutoFormat(combined);
  };

  return (
    <section
      aria-label="Lyrics and ARPABET G2P Phonetic Editor"
      className={`studio-surface rounded-xl p-3 sm:p-4 flex flex-col gap-3 transition-opacity ${
        hasVocalVoices ? '' : 'opacity-65'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#8ec0ea]" />
          <h2 className="text-sm font-semibold tracking-wide text-[#eef5ff]">
            Choral Lyrics &amp; ARPABET Syllabifier
          </h2>
          {!hasVocalVoices && (
            <span
              id="instrumental-mode-badge"
              className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#c9964c]/18 text-[#e4bf82] border border-[#c9964c]/35"
            >
              Instrumental Mode (No Vocal Tracks)
            </span>
          )}
          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#5ea88a]/14 text-[#88cfb2] border border-[#5ea88a]/30">
            {parsed.syllables.length} SYLLABLES
          </span>
          {timedLrc && (
            <span
              id="lrc-sync-badge"
              className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#5ea88a]/14 text-[#88cfb2] border border-[#5ea88a]/30"
            >
              LRC SYNC · {timedLrc.phrases.length} LINES
            </span>
          )}
          {alignment.isTimedLrc && alignment.totalLines > 0 && (
            <span
              id="lrc-match-badge"
              className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                alignment.mismatches.length === 0
                  ? 'bg-[#5ea88a]/14 text-[#88cfb2] border-[#5ea88a]/30'
                  : 'bg-[#c9964c]/14 text-[#e4bf82] border-[#c9964c]/35'
              }`}
            >
              MATCH {alignment.matchedLines}/{alignment.totalLines}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="group"
            aria-label="Pronunciation Language"
            className="inline-flex rounded-md bg-[#0b1018] border border-white/10 p-0.5"
          >
            <button
              id="btn-lang-en"
              type="button"
              title="Standard English pronunciation"
              onClick={() => onChangeLanguage('en')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                language === 'en'
                  ? 'bg-[#5b9bd5]/20 text-[#9ac7ee] font-semibold'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff]'
              }`}
            >
              EN
            </button>
            <button
              id="btn-lang-ie"
              type="button"
              title="Irish English accent"
              onClick={() => onChangeLanguage('ie')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                language === 'ie'
                  ? 'bg-[#34d399]/20 text-[#6ee7b7] font-semibold'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff]'
              }`}
            >
              IE
            </button>
            <button
              id="btn-lang-sc"
              type="button"
              title="Scottish English accent"
              onClick={() => onChangeLanguage('sc')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                language === 'sc'
                  ? 'bg-[#818cf8]/20 text-[#a5b4fc] font-semibold'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff]'
              }`}
            >
              SC
            </button>
            <button
              id="btn-lang-ru"
              type="button"
              title="Russian English accent"
              onClick={() => onChangeLanguage('ru')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                language === 'ru'
                  ? 'bg-[#e05263]/20 text-[#f59aa6] font-semibold'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff]'
              }`}
            >
              RU
            </button>
            <button
              id="btn-lang-no"
              type="button"
              title="Norwegian pronunciation"
              onClick={() => onChangeLanguage('no')}
              className={`px-2.5 py-1 sm:px-2 sm:py-0.5 rounded text-[11px] font-mono transition cursor-pointer ${
                language === 'no'
                  ? 'bg-[#5ea88a]/20 text-[#88cfb2] font-semibold'
                  : 'text-[#8fa1bc] hover:text-[#eef5ff]'
              }`}
            >
              NO
            </button>
          </div>

          <input
            ref={lyricsFileInputRef}
            id="input-lyrics-file"
            type="file"
            accept=".txt,.lrc"
            onChange={(ev) => {
              void handleLyricsFileChange(ev);
            }}
            className="hidden"
          />

          <button
            id="btn-load-lyrics-file"
            type="button"
            onClick={() => lyricsFileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-mono text-[#9fb1ca] hover:text-[#eef5ff] bg-[#111824] hover:bg-[#192334] border border-white/10 transition cursor-pointer"
          >
            <FileText className="w-3 h-3" />
            Load .txt/.lrc
          </button>

          <button
            id="btn-autofit-lyrics"
            type="button"
            onClick={() => applyAutoFormat(lyrics)}
            className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-mono text-[#9ac7ee] hover:text-[#eef5ff] bg-[#5b9bd5]/15 hover:bg-[#5b9bd5]/25 border border-[#5b9bd5]/35 transition cursor-pointer"
          >
            <Wand2 className="w-3 h-3" />
            Auto-fit
          </button>

          {undoRawLyrics !== null && (
            <button
              id="btn-undo-autofit"
              type="button"
              onClick={() => {
                onChangeLyrics(undoRawLyrics);
                setUndoRawLyrics(null);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-mono text-[#e4bf82] hover:text-[#eef5ff] bg-[#c9964c]/15 hover:bg-[#c9964c]/25 border border-[#c9964c]/35 transition cursor-pointer"
            >
              <Undo2 className="w-3 h-3" />
              Undo Auto
            </button>
          )}

          <button
            id="btn-reset-lyrics"
            type="button"
            onClick={() => {
              setUndoRawLyrics(null);
              onResetLyrics();
            }}
            className="inline-flex items-center gap-1 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md text-xs font-mono text-[#9fb1ca] hover:text-[#eef5ff] bg-[#111824] hover:bg-[#192334] border border-white/10 transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>
      </div>

      {onChangeVocaliseMode && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] tracking-wider text-[#7f8fa8]">VOCALISE</span>
            <div
              role="group"
              aria-label="Choir Vocalise Mode"
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0b1018] border border-white/10 p-1"
            >
              {VOCALISE_MODE_OPTIONS.map((opt) => {
                const active = vocaliseMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    id={`btn-vocalise-${opt.id}`}
                    type="button"
                    title={opt.description}
                    aria-pressed={active}
                    onClick={() => onChangeVocaliseMode(opt.id)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border transition cursor-pointer ${
                      active
                        ? 'bg-[#c9964c]/20 text-[#e4bf82] border-[#c9964c]/45 font-semibold'
                        : 'bg-transparent text-[#8fa1bc] border-transparent hover:text-[#eef5ff] hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
          {vocaliseMode !== 'text' && (
            <span className="font-mono text-[10px] text-[#e4bf82]">
              {vocaliseMode === 'backing-ooh'
                ? 'BACKING /OOH/ · LEAD LYRICS'
                : `ALL VOICES SINGING ${vocaliseMode.toUpperCase()}`}
            </span>
          )}
        </div>
      )}

      {alignment.isTimedLrc && alignment.mismatches.length > 0 && (
        <div
          id="lrc-mismatch-hint"
          className="text-[11px] font-mono text-[#e4bf82] bg-[#c9964c]/10 border border-[#c9964c]/25 rounded-md px-2.5 py-1"
        >
          CHECK:{' '}
          {alignment.mismatches
            .slice(0, 6)
            .map((m) => `L${m.lineNumber} (${m.syllables}/${m.notes})`)
            .join(', ')}
          {alignment.mismatches.length > 6 ? ` +${alignment.mismatches.length - 6} more` : ''}
        </div>
      )}

      <textarea
        id="textarea-lyrics"
        aria-label="Custom Choir Lyrics"
        rows={4}
        value={lyrics}
        onChange={(e) => onChangeLyrics(e.target.value)}
        onPaste={handlePaste}
        placeholder={
          language === 'no'
            ? 'Type any Norwegian lyrics (optional hyphens like stjer-ne-lys)...'
            : 'Type any English lyrics (optional hyphens like hal-le-lu-jah)...'
        }
        className="studio-inset w-full rounded-lg px-3 py-2 text-base sm:text-sm text-[#eef5ff] placeholder:text-[#56657d] font-mono leading-relaxed focus:outline-none focus:border-[#5b9bd5]/50 resize-y"
      />

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-[11px] font-mono text-[#7f8fa8]">
          <span className="sm:hidden">G2P PHONEMES [ONSET · NUCLEUS · CODA]</span>
          <span className="hidden sm:inline">LIVE G2P PHONEME DECOMPOSITION [ONSET · NUCLEUS · CODA]</span>
          <span>BLUE = DICT · OCHRE = RULE</span>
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
                    ? 'bg-[#5b9bd5]/10 border-[#5b9bd5]/28 text-[#d4e6f7]'
                    : 'bg-[#c9964c]/12 border-[#c9964c]/30 text-[#eddcc0]'
                }`}
              >
                <span className="font-sans font-semibold text-[#eef5ff]">{syl.text}</span>
                <span className="text-[#697a94]">:</span>
                {onsetStr && <span className="text-[#8da4c2]">{onsetStr}</span>}
                <span className={isDict ? 'text-[#8ec0ea] font-bold' : 'text-[#e4bf82] font-bold'}>
                  {syl.nucleus}
                </span>
                {codaStr && <span className="text-[#df94a3]">{codaStr}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
