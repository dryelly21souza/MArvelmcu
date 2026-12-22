import type {
  AudioFxPreset,
  CharacterVoiceConfig,
  SpeechItem,
  TtsEngine,
} from '../types';
import { resolveVoiceOption } from '../data/voiceCatalog';

export interface TtsApiKeys {
  geminiApiKey?: string;
  elevenLabsApiKey?: string;
}

interface TtsRequestKey {
  text: string;
  voiceId: string;
  engine: TtsEngine;
  pitch: string;
  rate: string;
  emotion: string;
  speaker: string;
  actingPrompt: string;
  speedMultiplier: number;
}

function makeDistortionCurve(amount = 14) {
  const nSamples = 4096;
  const curve = new Float32Array(nSamples);
  const deg = Math.PI / 180;
  for (let i = 0; i < nSamples; ++i) {
    const x = (i * 2) / nSamples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

class ComicAudioEngine {
  private blobCache = new Map<string, Blob>();
  private inflight = new Map<string, Promise<Blob>>();
  private currentAudio: HTMLAudioElement | null = null;
  private currentSourceNode: AudioBufferSourceNode | null = null;
  private audioCtx: AudioContext | null = null;
  private pauseTimer: number | null = null;
  private activeToken = 0;
  private onFallbackCallback: ((reason: string) => void) | null = null;
  private notifiedReasons = new Set<string>();

  setFallbackListener(cb: ((reason: string) => void) | null) {
    this.onFallbackCallback = cb;
  }

  private getAudioContext(): AudioContext {
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private makeKey(req: TtsRequestKey): string {
    return `${req.engine}|${req.voiceId}|${req.pitch}|${req.rate}|${req.emotion}|${req.actingPrompt}|${req.speedMultiplier.toFixed(2)}|${req.text}`;
  }

  private buildRequest(
    item: SpeechItem,
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
  ): TtsRequestKey {
    const cfg = cast[item.speaker];
    const resolved = resolveVoiceOption(cfg?.voiceId);
    const engine: TtsEngine = cfg?.engine || resolved.engine || 'edge';

    return {
      text: item.text,
      voiceId: cfg?.voiceId || resolved.id,
      engine,
      pitch: cfg?.pitch || resolved.defaultPitch || '+0Hz',
      rate: cfg?.rate || resolved.defaultRate || '+0%',
      emotion: item.emotion || 'calm',
      speaker: item.speaker,
      actingPrompt: cfg?.actingPrompt || resolved.actingHint || '',
      speedMultiplier,
    };
  }

  async fetchAudioBlob(
    item: SpeechItem,
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
    keys: TtsApiKeys = {},
  ): Promise<Blob> {
    const req = this.buildRequest(item, cast, speedMultiplier);
    const key = this.makeKey(req);

    const cached = this.blobCache.get(key);
    if (cached) return cached;

    const existing = this.inflight.get(key);
    if (existing) return existing;

    const promise = (async () => {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: req.text,
          voice: req.voiceId,
          engine: req.engine,
          pitch: req.pitch,
          rate: req.rate,
          emotion: req.emotion,
          speaker: req.speaker,
          actingPrompt: req.actingPrompt,
          speedMultiplier: req.speedMultiplier,
          geminiApiKey: keys.geminiApiKey || undefined,
          elevenLabsApiKey: keys.elevenLabsApiKey || undefined,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || `Falha no TTS (${resp.status})`);
      }

      const fallbackReason = resp.headers.get('X-Fallback-Reason');
      if (fallbackReason && !this.notifiedReasons.has(fallbackReason)) {
        this.notifiedReasons.add(fallbackReason);
        this.onFallbackCallback?.(fallbackReason);
      }

      const blob = await resp.blob();
      this.blobCache.set(key, blob);
      return blob;
    })();

    this.inflight.set(key, promise);
    try {
      return await promise;
    } finally {
      this.inflight.delete(key);
    }
  }

  prefetch(
    items: SpeechItem[],
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
    keys: TtsApiKeys = {},
  ) {
    for (const item of items) {
      if (!item.text.trim()) continue;
      this.fetchAudioBlob(item, cast, speedMultiplier, keys).catch(() => {});
    }
  }

  stop() {
    this.activeToken++;
    if (this.pauseTimer !== null) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.currentSourceNode) {
      try {
        this.currentSourceNode.onended = null;
        this.currentSourceNode.stop();
        this.currentSourceNode.disconnect();
      } catch {
        // already stopped
      }
      this.currentSourceNode = null;
    }
    if (this.currentAudio) {
      this.currentAudio.onended = null;
      this.currentAudio.onerror = null;
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /** Plays a decoded AudioBuffer through a real-time studio FX chain */
  private async playBlobWithFx(
    blob: Blob,
    fx: AudioFxPreset,
    playbackRate: number,
    token: number,
    onStart?: () => void,
    onEnded?: () => void,
  ): Promise<void> {
    if (fx === 'none') {
      const objectUrl = URL.createObjectURL(blob);
      const audio = new Audio(objectUrl);
      audio.playbackRate = playbackRate;
      this.currentAudio = audio;

      audio.onended = () => {
        URL.revokeObjectURL(objectUrl);
        if (token !== this.activeToken) return;
        onEnded?.();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        if (token !== this.activeToken) return;
        onEnded?.();
      };

      onStart?.();
      await audio.play();
      return;
    }

    const ctx = this.getAudioContext();
    const arrayBuf = await blob.arrayBuffer();
    if (token !== this.activeToken) return;

    const audioBuffer = await ctx.decodeAudioData(arrayBuf.slice(0));
    if (token !== this.activeToken) return;

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value =
      fx === 'monster' ? Math.max(0.82, playbackRate * 0.94) : playbackRate;

    if (fx === 'helmet') {
      // Metallic armor comms (Iron Man style)
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 330;

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1850;
      mid.Q.value = 1.6;
      mid.gain.value = 6.5;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3900;

      const shaper = ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(12);
      shaper.oversample = '2x';

      const outGain = ctx.createGain();
      outGain.gain.value = 1.05;

      source.connect(hp);
      hp.connect(mid);
      mid.connect(shaper);
      shaper.connect(lp);
      lp.connect(outGain);
      outGain.connect(ctx.destination);
    } else if (fx === 'god_echo') {
      // Asgardian hall / internal thought ambience
      const dry = ctx.createGain();
      dry.gain.value = 0.95;

      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.115;

      const feedback = ctx.createGain();
      feedback.gain.value = 0.24;

      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 2100;

      const wet = ctx.createGain();
      wet.gain.value = 0.28;

      source.connect(dry);
      dry.connect(ctx.destination);

      source.connect(delay);
      delay.connect(damp);
      damp.connect(feedback);
      feedback.connect(delay);
      damp.connect(wet);
      wet.connect(ctx.destination);
    } else if (fx === 'monster') {
      // Deep Frost Giant / Titan chest resonance
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 190;
      low.gain.value = 8.5;

      const slap = ctx.createDelay(0.2);
      slap.delayTime.value = 0.055;

      const wet = ctx.createGain();
      wet.gain.value = 0.22;

      source.connect(low);
      low.connect(ctx.destination);
      low.connect(slap);
      slap.connect(wet);
      wet.connect(ctx.destination);
    } else if (fx === 'cosmic') {
      // Dual stereo mystical chorus
      const dry = ctx.createGain();
      dry.gain.value = 0.9;

      const d1 = ctx.createDelay(0.1);
      d1.delayTime.value = 0.022;
      const d2 = ctx.createDelay(0.1);
      d2.delayTime.value = 0.036;

      const wet = ctx.createGain();
      wet.gain.value = 0.26;

      source.connect(dry);
      dry.connect(ctx.destination);
      source.connect(d1);
      source.connect(d2);
      d1.connect(wet);
      d2.connect(wet);
      wet.connect(ctx.destination);
    } else {
      source.connect(ctx.destination);
    }

    this.currentSourceNode = source;
    source.onended = () => {
      if (token !== this.activeToken) return;
      onEnded?.();
    };

    onStart?.();
    source.start(0);
  }

  async playItem(
    item: SpeechItem,
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
    keys: TtsApiKeys = {},
    callbacks: {
      onAudioStart?: () => void;
      onFinished?: () => void;
      onError?: (err: Error) => void;
    } = {},
  ): Promise<void> {
    this.stop();
    const token = this.activeToken;
    const cfg = cast[item.speaker];
    const resolved = resolveVoiceOption(cfg?.voiceId);
    const engine = cfg?.engine || resolved.engine || 'edge';
    const fx: AudioFxPreset =
      cfg?.fx ||
      (item.type === 'thought' ? 'god_echo' : resolved.defaultFx || 'none');

    // For Gemini & ElevenLabs, speedMultiplier is applied cleanly at playback rate
    const playbackRate = engine === 'edge' ? 1.0 : speedMultiplier;

    try {
      const blob = await this.fetchAudioBlob(item, cast, speedMultiplier, keys);
      if (token !== this.activeToken) return;

      await this.playBlobWithFx(
        blob,
        fx,
        playbackRate,
        token,
        callbacks.onAudioStart,
        () => {
          const pauseMs = Math.max(
            120,
            Math.round((item.pauseAfterMs ?? 380) / Math.max(0.8, speedMultiplier)),
          );
          this.pauseTimer = window.setTimeout(() => {
            if (token !== this.activeToken) return;
            callbacks.onFinished?.();
          }, pauseMs);
        },
      );
    } catch (err) {
      if (token !== this.activeToken) return;
      callbacks.onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  }

  async previewCharacterVoice(
    char: CharacterVoiceConfig,
    sampleText: string,
    keys: TtsApiKeys = {},
    onError?: (msg: string) => void,
  ) {
    this.stop();
    const token = this.activeToken;
    const resolved = resolveVoiceOption(char.voiceId);
    const engine = char.engine || resolved.engine || 'edge';
    const fx = char.fx || resolved.defaultFx || 'none';

    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sampleText,
          voice: char.voiceId,
          engine,
          pitch: char.pitch,
          rate: char.rate,
          emotion: 'dramatic',
          speaker: char.speaker,
          actingPrompt: char.actingPrompt || resolved.actingHint || '',
          speedMultiplier: 1.0,
          geminiApiKey: keys.geminiApiKey || undefined,
          elevenLabsApiKey: keys.elevenLabsApiKey || undefined,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || `Falha ao testar voz (${resp.status})`);
      }

      const fallbackReason = resp.headers.get('X-Fallback-Reason');
      if (fallbackReason && !this.notifiedReasons.has(fallbackReason)) {
        this.notifiedReasons.add(fallbackReason);
        this.onFallbackCallback?.(fallbackReason);
      }

      const blob = await resp.blob();
      if (token !== this.activeToken) return;

      await this.playBlobWithFx(blob, fx, 1.0, token);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Erro ao testar voz.');
    }
  }
}

export const audioEngine = new ComicAudioEngine();
