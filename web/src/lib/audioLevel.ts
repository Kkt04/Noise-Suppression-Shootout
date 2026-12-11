interface AudioNodeCache {
  ctx: AudioContext;
  analyser: AnalyserNode;
  source: MediaElementAudioSourceNode;
  data: Uint8Array<ArrayBuffer>;
}

const ELEMENT_AUDIO_CACHE = new WeakMap<HTMLAudioElement, AudioNodeCache>();

export function createAudioLevel(audioEl: HTMLAudioElement | null): {
  getLevel: () => number;
  cleanup: () => void;
} {
  if (!audioEl || typeof window === "undefined") {
    return { getLevel: () => 0, cleanup: () => {} };
  }

  let cached = ELEMENT_AUDIO_CACHE.get(audioEl);
  if (!cached) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;

    const source = ctx.createMediaElementSource(audioEl);
    source.connect(analyser);
    analyser.connect(ctx.destination);

    const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    cached = { ctx, analyser, source, data };
    ELEMENT_AUDIO_CACHE.set(audioEl, cached);
  }

  const onPlay = () => {
    if (cached && cached.ctx.state === "suspended") {
      cached.ctx.resume().catch(() => {});
    }
  };
  audioEl.addEventListener("play", onPlay);

  const getLevel = () => {
    if (!cached || audioEl.paused || audioEl.ended) return 0;
    cached.analyser.getByteFrequencyData(cached.data);
    let sum = 0;
    for (let i = 0; i < cached.data.length; i++) {
      sum += cached.data[i];
    }
    return Math.min(1, (sum / (cached.data.length * 255)) * 2.2);
  };

  const cleanup = () => {
    audioEl.removeEventListener("play", onPlay);
  };

  return { getLevel, cleanup };
}
