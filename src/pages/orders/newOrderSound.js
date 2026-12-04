import { useCallback, useState } from "react";

// The "New-order sound" switch on Live orders. The choice is remembered on
// this device (the counter tablet keeps its own setting).
const STORAGE_KEY = "esweet-admin-new-order-sound";

const readSetting = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
};

export const useSoundSetting = () => {
  const [on, setOn] = useState(readSetting);
  const update = useCallback((next) => {
    setOn(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
    } catch {
      // Storage blocked: the switch still works until the page closes.
    }
  }, []);
  return [on, update];
};

// Two short rising beeps. Drawn with Web Audio so there's no sound file to
// ship. Browsers only allow sound after someone has tapped the page, which
// staff always have by the time an order lands.
let audioContext = null;

export const playNewOrderChime = () => {
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    audioContext ??= new AudioContext();
    const start = audioContext.currentTime;
    [880, 1320].forEach((frequency, index) => {
      const at = start + index * 0.18;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.18);
    });
  } catch {
    // No audio on this device; the red NEW card still shows.
  }
};
