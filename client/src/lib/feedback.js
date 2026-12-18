// Short beeps and vibration for the gate scanner, so volunteers don't have to
// look at the screen for every person.
let audioContext

function tone(frequency, start, duration, ctx) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + start)
  gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + start + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start(ctx.currentTime + start)
  osc.stop(ctx.currentTime + start + duration + 0.05)
}

export function playScanFeedback(ok, soundOn = true) {
  if (navigator.vibrate) navigator.vibrate(ok ? 80 : [120, 80, 120])
  if (!soundOn) return
  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)()
    if (ok) {
      tone(880, 0, 0.12, audioContext)
      tone(1320, 0.1, 0.16, audioContext)
    } else {
      tone(220, 0, 0.18, audioContext)
      tone(180, 0.22, 0.22, audioContext)
    }
  } catch {
    // Audio isn't available; vibration and the screen still show the result.
  }
}
