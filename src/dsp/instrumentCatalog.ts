import { InstrumentType } from './types';

export type InstrumentFamily =
  | 'vocal'
  | 'keys'
  | 'strings'
  | 'wind'
  | 'reed'
  | 'synth'
  | 'percussion';

export interface InstrumentOption {
  id: InstrumentType;
  label: string;
  shortLabel: string;
  family: InstrumentFamily;
  description: string;
}

export const INSTRUMENT_OPTIONS: ReadonlyArray<InstrumentOption> = [
  {
    id: 'vocal',
    label: 'Vocal (Singing)',
    shortLabel: 'VOC',
    family: 'vocal',
    description: 'Physical vocal-tract waveguide choir singer with full lyrics and phonemes',
  },
  {
    id: 'piano',
    label: 'Piano / E-Piano',
    shortLabel: 'PNO',
    family: 'keys',
    description: 'Warm hammered string piano and Rhodes-like electric tone',
  },
  {
    id: 'strings',
    label: 'Strings (Vln/Cello/Bass)',
    shortLabel: 'STR',
    family: 'strings',
    description: 'Bowed string section voiced to register (contrabass, cello, violin)',
  },
  {
    id: 'organ',
    label: 'Pipe Organ',
    shortLabel: 'ORG',
    family: 'keys',
    description: 'Classic church drawbar and pipe organ with gentle air chiff',
  },
  {
    id: 'plucked',
    label: 'Plucked (Harp/Guitar)',
    shortLabel: 'PLK',
    family: 'strings',
    description: 'Karplus-Strong physical plucked string for harp and acoustic guitar',
  },
  {
    id: 'flute',
    label: 'Flute',
    shortLabel: 'FLT',
    family: 'wind',
    description: 'Airy blown transverse flute with soft chiff and expressive vibrato',
  },
  {
    id: 'brass',
    label: 'Brass Horn',
    shortLabel: 'BRS',
    family: 'wind',
    description: 'Warm blooming brass horn with resonant bell filter envelope',
  },
  {
    id: 'accordion',
    label: 'Accordion',
    shortLabel: 'ACC',
    family: 'reed',
    description: 'Free-reed musette accordion with detuned reeds and wooden body resonance',
  },
  {
    id: 'synth',
    label: 'Analog Synth / Pad',
    shortLabel: 'SYN',
    family: 'synth',
    description: 'Warm dual-detuned analog saw and sub pad through a resonant SVF filter',
  },
  {
    id: 'bells',
    label: 'Bells / Marimba',
    shortLabel: 'BEL',
    family: 'percussion',
    description: 'Modal celesta, warm marimba, and shimmering bells scaled to pitch register',
  },
];

export function getInstrumentOption(id?: InstrumentType): InstrumentOption {
  const target = id ?? 'vocal';
  return INSTRUMENT_OPTIONS.find((opt) => opt.id === target) ?? INSTRUMENT_OPTIONS[0];
}

export function isInstrumentVoice(id?: InstrumentType): boolean {
  return Boolean(id && id !== 'vocal');
}
