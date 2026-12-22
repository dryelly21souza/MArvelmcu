import type { CharacterVoiceConfig, SpeechItem } from '../types';

interface TtsRequestKey {
  text: string;
  voiceId: string;
  pitch: string;
  rate: string;
  emotion: string;
  speedMultiplier: number;
}

class ComicAudioEngine {
  private urlCache = new Map<string, string>();
  private inflight = new Map<string, Promise<string>>();
  private currentAudio: HTMLAudioElement | null = null;
  private pauseTimer: number | null = null;
  private activeToken = 0;

  private makeKey(req: TtsRequestKey): string {
    return `${req.voiceId}|${req.pitch}|${req.rate}|${req.emotion}|${req.speedMultiplier.toFixed(2)}|${req.text}`;
  }

  private buildRequest(
    item: SpeechItem,
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
  ): TtsRequestKey {
    const cfg = cast[item.speaker];
    return {
      text: item.text,
      voiceId: cfg?.voiceId || 'pt-BR-AntonioNeural',
      pitch: cfg?.pitch || '+0Hz',
      rate: cfg?.rate || '+0%',
      emotion: item.emotion || 'calm',
      speedMultiplier,
    };
  }

  async fetchAudioUrl(
    item: SpeechItem,
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
  ): Promise<string> {
    const req = this.buildRequest(item, cast, speedMultiplier);
    const key = this.makeKey(req);

    const cached = this.urlCache.get(key);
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
          pitch: req.pitch,
          rate: req.rate,
          emotion: req.emotion,
          speedMultiplier: req.speedMultiplier,
        }),
      });

      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || `Falha no TTS (${resp.status})`);
      }

      const blob = await resp.blob();
      const objectUrl = URL.createObjectURL(blob);
      this.urlCache.set(key, objectUrl);
      return objectUrl;
    })();

    this.inflight.set(key, promise);
    try {
      return await promise;
    } finally {
      this.inflight.delete(key);
    }
  }

  /** Warm up audio for upcoming bubbles so playback is completely seamless */
  prefetch(
    items: SpeechItem[],
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
  ) {
    for (const item of items) {
      if (!item.text.trim()) continue;
      this.fetchAudioUrl(item, cast, speedMultiplier).catch(() => {});
    }
  }

  stop() {
    this.activeToken++;
    if (this.pauseTimer !== null) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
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

  async playItem(
    item: SpeechItem,
    cast: Record<string, CharacterVoiceConfig>,
    speedMultiplier: number,
    callbacks: {
      onAudioStart?: () => void;
      onFinished?: () => void;
      onError?: (err: Error) => void;
    } = {},
  ): Promise<void> {
    this.stop();
    const token = this.activeToken;

    try {
      const url = await this.fetchAudioUrl(item, cast, speedMultiplier);
      if (token !== this.activeToken) return;

      const audio = new Audio(url);
      this.currentAudio = audio;

      audio.onended = () => {
        if (token !== this.activeToken) return;
        const pauseMs = Math.max(
          120,
          Math.round((item.pauseAfterMs ?? 380) / Math.max(0.8, speedMultiplier)),
        );
        this.pauseTimer = window.setTimeout(() => {
          if (token !== this.activeToken) return;
          callbacks.onFinished?.();
        }, pauseMs);
      };

      audio.onerror = () => {
        if (token !== this.activeToken) return;
        callbacks.onError?.(new Error('Erro ao reproduzir o áudio gerado.'));
      };

      callbacks.onAudioStart?.();
      await audio.play();
    } catch (err) {
      if (token !== this.activeToken) return;

      // Graceful browser fallback if backend TTS is temporarily unreachable
      if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance(item.text);
        utter.lang = 'pt-BR';
        utter.rate = speedMultiplier;
        utter.onend = () => {
          if (token !== this.activeToken) return;
          callbacks.onFinished?.();
        };
        callbacks.onAudioStart?.();
        window.speechSynthesis.speak(utter);
      } else {
        callbacks.onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    }
  }

  async previewVoice(voiceId: string, pitch: string, rate: string, sampleText: string) {
    this.stop();
    const token = this.activeToken;
    const resp = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: sampleText,
        voice: voiceId,
        pitch,
        rate,
        emotion: 'dramatic',
        speedMultiplier: 1.0,
      }),
    });
    if (!resp.ok) return;
    const blob = await resp.blob();
    if (token !== this.activeToken) return;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    this.currentAudio = audio;
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  }
}

export const audioEngine = new ComicAudioEngine();
