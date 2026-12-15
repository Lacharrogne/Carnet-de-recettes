/**
 * Signal de fin de minuteur : vibration + trois bips. Ne plante jamais : si
 * le navigateur refuse le son ou la vibration, on se tait simplement.
 */
export function signalAlarm() {
  try {
    navigator.vibrate?.([300, 150, 300, 150, 300])
  } catch {
    /* vibration indisponible */
  }

  try {
    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return

    const context = new AudioContextClass()
    for (let index = 0; index < 3; index += 1) {
      const start = context.currentTime + index * 0.45
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = 880
      gain.gain.setValueAtTime(0.25, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.35)
    }
    window.setTimeout(() => void context.close().catch(() => undefined), 2000)
  } catch {
    /* son indisponible */
  }
}
