import { WaveformBucket } from '../types/dj';

/**
 * Generates Serato-style RGB frequency-band waveforms (Low/Mid/High)
 * from an AudioBuffer using fast single-pole IIR crossover separation.
 */
export function analyzeWaveform(buffer: AudioBuffer, numBuckets: number): WaveformBucket[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const totalSamples = buffer.length;
  const step = Math.max(1, Math.floor(totalSamples / numBuckets));
  const sr = buffer.sampleRate;

  // Crossover coefficients (~240 Hz lowpass, ~2600 Hz highpass)
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 240) / sr);
  const hpAlpha = Math.exp((-2 * Math.PI * 2600) / sr);

  const buckets: WaveformBucket[] = new Array(numBuckets);
  let lp = 0;
  let hp = 0;
  let prevSample = 0;

  // Downsample inner step for rapid analysis on long audio files on mobile
  const innerStride = step > 512 ? Math.floor(step / 256) : 1;

  for (let b = 0; b < numBuckets; b++) {
    const start = b * step;
    const end = Math.min(totalSamples, start + step);

    let lowPeak = 0;
    let midPeak = 0;
    let highPeak = 0;
    let totalPeak = 0;

    for (let i = start; i < end; i += innerStride) {
      const s = (ch0[i] + ch1[i]) * 0.5;
      lp += lpAlpha * (s - lp);
      hp = hpAlpha * (hp + s - prevSample);
      prevSample = s;
      const mid = s - lp - hp;

      const absS = Math.abs(s);
      const absL = Math.abs(lp);
      const absM = Math.abs(mid);
      const absH = Math.abs(hp);

      if (absS > totalPeak) totalPeak = absS;
      if (absL > lowPeak) lowPeak = absL;
      if (absM > midPeak) midPeak = absM;
      if (absH > highPeak) highPeak = absH;
    }

    buckets[b] = {
      low: Math.min(1, lowPeak * 1.15),
      mid: Math.min(1, midPeak * 1.45),
      high: Math.min(1, highPeak * 1.85),
      peak: Math.min(1, totalPeak),
    };
  }

  return buckets;
}

/**
 * Estimates BPM from an uploaded AudioBuffer using energy onset peaks.
 */
export function detectBPM(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  // Analyze up to first 45 seconds for speed
  const maxSamples = Math.min(data.length, sr * 45);
  const windowSize = Math.floor(sr * 0.02); // 20ms windows (50 fps)
  const energies: number[] = [];

  for (let i = 0; i < maxSamples - windowSize; i += windowSize) {
    let sum = 0;
    for (let j = 0; j < windowSize; j += 4) {
      const v = data[i + j];
      sum += v * v;
    }
    energies.push(sum / (windowSize / 4));
  }

  // Onset flux
  const peaks: number[] = [];
  const thresholdWindow = 15;
  for (let i = 2; i < energies.length - 2; i++) {
    let localAvg = 0;
    const start = Math.max(0, i - thresholdWindow);
    const end = Math.min(energies.length, i + thresholdWindow);
    for (let k = start; k < end; k++) localAvg += energies[k];
    localAvg /= end - start;

    if (
      energies[i] > localAvg * 1.45 &&
      energies[i] > energies[i - 1] &&
      energies[i] >= energies[i + 1]
    ) {
      peaks.push(i);
    }
  }

  if (peaks.length < 4) return 124;

  const intervals: Record<number, number> = {};
  for (let i = 0; i < peaks.length; i++) {
    for (let j = 1; j <= 8 && i + j < peaks.length; j++) {
      const diffFrames = peaks[i + j] - peaks[i];
      const diffSec = diffFrames * 0.02;
      if (diffSec < 0.25 || diffSec > 1.2) continue;
      let bpm = 60 / diffSec;
      while (bpm < 80) bpm *= 2;
      while (bpm > 176) bpm /= 2;
      const rounded = Math.round(bpm);
      intervals[rounded] = (intervals[rounded] || 0) + 1;
    }
  }

  let bestBpm = 124;
  let bestCount = 0;
  for (const [bpmStr, count] of Object.entries(intervals)) {
    if (count > bestCount) {
      bestCount = count;
      bestBpm = Number(bpmStr);
    }
  }

  return bestBpm;
}
