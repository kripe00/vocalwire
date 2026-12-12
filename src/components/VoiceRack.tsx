import React from 'react';
import { VoiceConfig } from '../dsp/types';

export interface VoiceRackItemState extends VoiceConfig {
  effectiveScale: number;
}

interface VoiceRackProps {
  voices: VoiceRackItemState[];
  onToggleMute: (index: number) => void;
  onToggleSolo: (index: number) => void;
  onChangeTractScale: (index: number, scale: number) => void;
  onChangePan: (index: number, pan: number) => void;
  onChangeTenseness: (index: number, tenseness: number) => void;
}

function formatPan(pan: number): string {
  if (Math.abs(pan) < 0.04) return 'C';
  return pan < 0 ? `L${Math.round(Math.abs(pan) * 100)}` : `R${Math.round(pan * 100)}`;
}

export const VoiceRack: React.FC<VoiceRackProps> = ({
  voices,
  onToggleMute,
  onToggleSolo,
  onChangeTractScale,
  onChangePan,
  onChangeTenseness,
}) => {
  return (
    <section
      aria-label="Per-Voice Vocal Tract Mixer"
      className="studio-surface rounded-xl p-4 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-wide text-[#eef5ff]">
          Choir Voice Architecture
        </h2>
        <span className="font-mono text-[11px] text-[#7f8fa8]">
          TRACT LENGTH · STEREO FIELD · GLOTTAL TENSENESS
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {voices.map((v, idx) => (
          <div
            key={v.id}
            className="studio-inset rounded-lg px-3 py-2.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: v.color,
                    boxShadow: `0 0 8px ${v.color}`,
                  }}
                />
                <span className="text-xs font-semibold text-[#eef5ff] truncate">
                  {v.name}
                </span>
                <span className="font-mono text-[10px] text-[#7f8fa8]">
                  {v.effectiveScale.toFixed(2)}x
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  id={`btn-rack-solo-${idx}`}
                  type="button"
                  onClick={() => onToggleSolo(idx)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                    v.solo
                      ? 'bg-[#ffb020]/25 text-[#ffb020] border-[#ffb020]/60'
                      : 'bg-[#111824] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
                  }`}
                >
                  S
                </button>
                <button
                  id={`btn-rack-mute-${idx}`}
                  type="button"
                  onClick={() => onToggleMute(idx)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition cursor-pointer ${
                    v.muted
                      ? 'bg-[#ff2e93]/25 text-[#ff2e93] border-[#ff2e93]/60'
                      : 'bg-[#111824] text-[#7f8fa8] border-white/10 hover:text-[#eef5ff]'
                  }`}
                >
                  M
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[#7f8fa8]">
                  <span>TRACT</span>
                  <span className="text-[#cfe6ff]">{v.tractLengthScale.toFixed(2)}</span>
                </div>
                <input
                  id={`slider-voice-tract-${idx}`}
                  aria-label={`${v.name} Tract Length`}
                  type="range"
                  min={0.80}
                  max={1.22}
                  step={0.01}
                  value={v.tractLengthScale}
                  onChange={(e) => onChangeTractScale(idx, Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[#7f8fa8]">
                  <span>PAN</span>
                  <span className="text-[#cfe6ff]">{formatPan(v.pan)}</span>
                </div>
                <input
                  id={`slider-voice-pan-${idx}`}
                  aria-label={`${v.name} Pan`}
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={v.pan}
                  onChange={(e) => onChangePan(idx, Number(e.target.value))}
                  className="studio-slider slider-amber w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[#7f8fa8]">
                  <span>TENSE</span>
                  <span className="text-[#cfe6ff]">{Math.round(v.baseTenseness * 100)}%</span>
                </div>
                <input
                  id={`slider-voice-tense-${idx}`}
                  aria-label={`${v.name} Glottal Tenseness`}
                  type="range"
                  min={0.25}
                  max={0.92}
                  step={0.01}
                  value={v.baseTenseness}
                  onChange={(e) => onChangeTenseness(idx, Number(e.target.value))}
                  className="studio-slider slider-magenta w-full"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
