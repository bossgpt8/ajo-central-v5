import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

export type SoundCue =
  | 'signin'
  | 'preview'
  | 'saved'
  | 'payout'
  | 'notification'
  | 'pending'
  | 'error'
  | 'offline'
  | 'online';

const PREFERENCE_KEY = 'ajo-central.sound-effects';
const cueCooldowns = new Map<SoundCue, number>();
const subscribers = new Set<(enabled: boolean) => void>();

const cueNotes: Record<SoundCue, { notes: number[]; duration: number; gap: number; volume: number; wave: OscillatorType }> = {
  signin: { notes: [587.33, 783.99], duration: 0.13, gap: 0.045, volume: 0.055, wave: 'sine' },
  preview: { notes: [440], duration: 0.09, gap: 0, volume: 0.035, wave: 'sine' },
  saved: { notes: [523.25, 659.25, 783.99], duration: 0.115, gap: 0.035, volume: 0.055, wave: 'sine' },
  payout: { notes: [392, 523.25, 659.25], duration: 0.12, gap: 0.04, volume: 0.05, wave: 'sine' },
  notification: { notes: [698.46, 880], duration: 0.1, gap: 0.075, volume: 0.04, wave: 'sine' },
  pending: { notes: [493.88, 440], duration: 0.11, gap: 0.055, volume: 0.04, wave: 'sine' },
  error: { notes: [392, 329.63], duration: 0.12, gap: 0.045, volume: 0.045, wave: 'sine' },
  offline: { notes: [440, 349.23], duration: 0.13, gap: 0.045, volume: 0.045, wave: 'sine' },
  online: { notes: [440, 587.33], duration: 0.11, gap: 0.045, volume: 0.04, wave: 'sine' },
};

let preferenceCache: boolean | null = null;
let audioContext: AudioContext | null = null;

function readPreference(): boolean {
  if (preferenceCache !== null) return preferenceCache;
  if (typeof window === 'undefined') return true;
  try {
    const saved = window.localStorage.getItem(PREFERENCE_KEY);
    preferenceCache = saved === null ? true : saved === 'on';
  } catch {
    preferenceCache = true;
  }
  return preferenceCache;
}

function notifySubscribers(enabled: boolean) {
  subscribers.forEach((subscriber) => subscriber(enabled));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioContext && audioContext.state !== 'closed') return audioContext;
  const audioWindow = window as Window & { webkitAudioContext?: typeof AudioContext };
  const AudioContextConstructor = window.AudioContext ?? audioWindow.webkitAudioContext;
  if (!AudioContextConstructor) return null;
  try {
    audioContext = new AudioContextConstructor();
    return audioContext;
  } catch {
    return null;
  }
}

export function getSoundEffectsEnabled(): boolean {
  return readPreference();
}

export function setSoundEffectsEnabled(enabled: boolean) {
  preferenceCache = enabled;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREFERENCE_KEY, enabled ? 'on' : 'off');
      window.dispatchEvent(new Event('ajo-sound-preference'));
    } catch {
      // Keep the setting active for this page even when storage is unavailable.
    }
  }
  notifySubscribers(enabled);
  if (enabled) unlockSoundEffects();
}

function subscribe(subscriber: (enabled: boolean) => void) {
  subscribers.add(subscriber);
  return () => subscribers.delete(subscriber);
}

export function unlockSoundEffects() {
  if (!readPreference()) return;
  const context = getAudioContext();
  if (context?.state === 'suspended') void context.resume().catch(() => undefined);
}

export function playSoundEffect(cue: SoundCue) {
  if (!readPreference() || typeof window === 'undefined') return;
  const now = Date.now();
  if (now - (cueCooldowns.get(cue) ?? 0) < 700) return;
  cueCooldowns.set(cue, now);

  const context = getAudioContext();
  if (!context) return;
  const schedule = () => {
    const settings = cueNotes[cue];
    let startAt = context.currentTime + 0.012;
    settings.notes.forEach((frequency) => {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = settings.wave;
      oscillator.frequency.setValueAtTime(frequency, startAt);
      envelope.gain.setValueAtTime(0.0001, startAt);
      envelope.gain.exponentialRampToValueAtTime(settings.volume, startAt + 0.018);
      envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + settings.duration);
      oscillator.connect(envelope);
      envelope.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + settings.duration + 0.025);
      startAt += settings.duration + settings.gap;
    });
  };

  if (context.state === 'suspended') {
    void context.resume().then(schedule).catch(() => undefined);
  } else {
    schedule();
  }
}

export function playFailureSound(outcomeUnconfirmed = false) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    playSoundEffect('offline');
    return;
  }
  playSoundEffect(outcomeUnconfirmed ? 'pending' : 'error');
}

export function SoundEffectsToggle({ compact = false }: { compact?: boolean }) {
  const [enabled, setEnabled] = useState(readPreference);

  useEffect(() => {
    const unsubscribe = subscribe(setEnabled);
    const onStorage = (event: StorageEvent) => {
      if (event.key === PREFERENCE_KEY) {
        const next = event.newValue !== 'off';
        preferenceCache = next;
        notifySubscribers(next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return (
    <button
      type="button"
      className={`ajo-sound-toggle${compact ? ' compact' : ''}${enabled ? ' enabled' : ' disabled'}`}
      aria-label="Sound effects"
      aria-pressed={enabled}
      title={`Sound effects are ${enabled ? 'on' : 'off'}`}
      onPointerDown={unlockSoundEffects}
      onClick={() => setSoundEffectsEnabled(!enabled)}
      data-testid="button-sound-effects-toggle"
    >
      {enabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
      <span>{compact ? `Sound ${enabled ? 'on' : 'off'}` : `Sound effects ${enabled ? 'on' : 'off'}`}</span>
    </button>
  );
}

export function SoundEffectsRuntime() {
  useEffect(() => {
    let online = navigator.onLine;
    const onGesture = () => unlockSoundEffects();
    const setOnline = (next: boolean) => {
      if (online === next) return;
      online = next;
      playSoundEffect(next ? 'online' : 'offline');
    };
    const onNativeNetwork = (event: Event) => {
      const detail = (event as CustomEvent<{ online?: boolean; initial?: boolean }>).detail;
      if (typeof detail?.online !== 'boolean') return;
      if (detail.initial) {
        online = detail.online;
        return;
      }
      setOnline(detail.online);
    };
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onPreferenceChange = () => {
      if (readPreference()) unlockSoundEffects();
    };

    document.addEventListener('pointerdown', onGesture, { passive: true });
    document.addEventListener('keydown', onGesture);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('ajo-network-status', onNativeNetwork);
    window.addEventListener('ajo-sound-preference', onPreferenceChange);
    return () => {
      document.removeEventListener('pointerdown', onGesture);
      document.removeEventListener('keydown', onGesture);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('ajo-network-status', onNativeNetwork);
      window.removeEventListener('ajo-sound-preference', onPreferenceChange);
    };
  }, []);

  return null;
}
