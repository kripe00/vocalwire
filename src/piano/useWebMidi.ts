import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseWebMidiOptions {
  onNoteOn: (midiNote: number, velocity: number) => void;
  onNoteOff: (midiNote: number) => void;
  onSustainChange: (down: boolean) => void;
}

export interface UseWebMidiState {
  supported: boolean;
  connected: boolean;
  connecting: boolean;
  deviceNames: string[];
  error: string | null;
  connect: () => Promise<void>;
  disconnect: () => void;
}

interface MidiInputLike {
  id: string;
  name?: string;
  state?: string;
  onmidimessage: ((event: { data: Uint8Array | null }) => void) | null;
}

interface MidiAccessLike {
  inputs: Map<string, MidiInputLike>;
  onstatechange: (() => void) | null;
}

function getRequestMidiAccess(): (() => Promise<MidiAccessLike>) | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as {
    requestMIDIAccess?: (options?: { sysex?: boolean }) => Promise<MidiAccessLike>;
  };
  return typeof nav.requestMIDIAccess === 'function'
    ? () => nav.requestMIDIAccess!({ sysex: false })
    : null;
}

export function useWebMidi({
  onNoteOn,
  onNoteOff,
  onSustainChange,
}: UseWebMidiOptions): UseWebMidiState {
  const [supported] = useState<boolean>(() => getRequestMidiAccess() !== null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [deviceNames, setDeviceNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const accessRef = useRef<MidiAccessLike | null>(null);
  const callbacksRef = useRef({ onNoteOn, onNoteOff, onSustainChange });
  callbacksRef.current = { onNoteOn, onNoteOff, onSustainChange };

  const detachInputs = useCallback(() => {
    const access = accessRef.current;
    if (!access) return;
    access.inputs.forEach((input) => {
      input.onmidimessage = null;
    });
    access.onstatechange = null;
  }, []);

  const bindInputs = useCallback((access: MidiAccessLike) => {
    const names: string[] = [];
    access.inputs.forEach((input) => {
      if (input.state === 'disconnected') {
        input.onmidimessage = null;
        return;
      }
      names.push(input.name || 'MIDI Device');
      input.onmidimessage = (ev) => {
        const data = ev.data;
        if (!data || data.length < 2) return;
        const status = data[0] & 0xf0;
        const data1 = data[1];
        const data2 = data.length >= 3 ? data[2] : 0;

        if (status === 0x90) {
          if (data2 > 0) {
            callbacksRef.current.onNoteOn(data1, data2 / 127);
          } else {
            callbacksRef.current.onNoteOff(data1);
          }
        } else if (status === 0x80) {
          callbacksRef.current.onNoteOff(data1);
        } else if (status === 0xb0 && data1 === 64) {
          callbacksRef.current.onSustainChange(data2 >= 64);
        }
      };
    });
    setDeviceNames(names);
    setConnected(true);
  }, []);

  const connect = useCallback(async () => {
    const req = getRequestMidiAccess();
    if (!req) {
      setError('Web MIDI not supported in this browser.');
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      const access = await req();
      detachInputs();
      accessRef.current = access;
      bindInputs(access);
      access.onstatechange = () => {
        bindInputs(access);
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'MIDI access denied.');
      setConnected(false);
    } finally {
      setConnecting(false);
    }
  }, [bindInputs, detachInputs]);

  const disconnect = useCallback(() => {
    detachInputs();
    accessRef.current = null;
    setDeviceNames([]);
    setConnected(false);
    setError(null);
  }, [detachInputs]);

  useEffect(() => {
    return () => {
      detachInputs();
      accessRef.current = null;
    };
  }, [detachInputs]);

  return {
    supported,
    connected,
    connecting,
    deviceNames,
    error,
    connect,
    disconnect,
  };
}
