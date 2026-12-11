// Client-side Vietnamese Voice Narrator
// Uses server-side Gemini TTS (/api/tts -> audio/wav) with in-memory Blob URL caching,
// and gracefully falls back to browser Web Speech API (vi-VN) if unavailable.

export type NarratorStatus = 'idle' | 'loading' | 'speaking' | 'paused' | 'error';

export interface NarratorCallbacks {
  onStatusChange: (status: NarratorStatus, errorMsg?: string) => void;
  onEnded: () => void;
}

class VietnameseNarrator {
  private audioEl: HTMLAudioElement | null = null;
  private blobUrlCache = new Map<string, string>();
  private abortController: AbortController | null = null;
  private activeMode: 'audio' | 'speech' | null = null;
  private callbacks: NarratorCallbacks | null = null;
  private currentKey: string | null = null;

  public setCallbacks(cb: NarratorCallbacks): void {
    this.callbacks = cb;
  }

  public stop(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.audioEl) {
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
      this.audioEl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.activeMode = null;
    this.currentKey = null;
    this.callbacks?.onStatusChange('idle');
  }

  public pause(): void {
    if (this.activeMode === 'audio' && this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
      this.callbacks?.onStatusChange('paused');
    } else if (
      this.activeMode === 'speech' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.pause();
      this.callbacks?.onStatusChange('paused');
    }
  }

  public resume(): void {
    if (this.activeMode === 'audio' && this.audioEl && this.audioEl.paused) {
      this.audioEl
        .play()
        .then(() => this.callbacks?.onStatusChange('speaking'))
        .catch(() => this.callbacks?.onStatusChange('idle'));
    } else if (
      this.activeMode === 'speech' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.resume();
      this.callbacks?.onStatusChange('speaking');
    }
  }

  public async speak(cacheKey: string, text: string): Promise<void> {
    this.stop();
    this.currentKey = cacheKey;

    // 1. Instant playback if already cached in browser memory
    const cachedUrl = this.blobUrlCache.get(cacheKey);
    if (cachedUrl) {
      this.playAudioUrl(cachedUrl, cacheKey);
      return;
    }

    // 2. Request high-quality Vietnamese WAV narration from server (/api/tts)
    this.callbacks?.onStatusChange('loading');
    const controller = new AbortController();
    this.abortController = controller;

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cacheKey, text }),
        signal: controller.signal,
      });

      if (this.currentKey !== cacheKey) return;

      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('audio')) {
          const blob = await response.blob();
          if (this.currentKey !== cacheKey) return;
          const url = URL.createObjectURL(blob);
          this.blobUrlCache.set(cacheKey, url);
          this.playAudioUrl(url, cacheKey);
          return;
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return;
      }
      // Fall through to Web Speech API fallback below
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
    }

    if (this.currentKey !== cacheKey) return;

    // 3. Browser Web Speech API fallback (vi-VN)
    this.speakWithBrowserSynthesis(text, cacheKey);
  }

  private playAudioUrl(url: string, cacheKey: string): void {
    const audio = new Audio(url);
    this.audioEl = audio;
    this.activeMode = 'audio';

    audio.onended = () => {
      if (this.currentKey === cacheKey) {
        this.activeMode = null;
        this.callbacks?.onStatusChange('idle');
        this.callbacks?.onEnded();
      }
    };

    audio.onerror = () => {
      if (this.currentKey === cacheKey) {
        this.activeMode = null;
        this.callbacks?.onStatusChange('error', 'Không phát được âm thanh thuyết minh.');
      }
    };

    audio
      .play()
      .then(() => {
        if (this.currentKey === cacheKey) {
          this.callbacks?.onStatusChange('speaking');
        }
      })
      .catch(() => {
        if (this.currentKey === cacheKey) {
          this.callbacks?.onStatusChange(
            'error',
            'Trình duyệt chặn tự phát âm thanh. Hãy nhấn lại nút Nghe.'
          );
        }
      });
  }

  private speakWithBrowserSynthesis(text: string, cacheKey: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.callbacks?.onStatusChange(
        'error',
        'Trình duyệt không hỗ trợ phát giọng nói. Bạn vẫn có thể đọc phụ đề chi tiết bên dưới.'
      );
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.rate = 0.94;
    utterance.pitch = 1.08;

    const voices = window.speechSynthesis.getVoices();
    const viVoices = voices.filter(
      (v) =>
        v.lang.toLowerCase().startsWith('vi') ||
        v.lang.toLowerCase().includes('vn')
    );
    const femaleViVoice =
      viVoices.find((v) =>
        /hoaimy|linh|my|female|nu|nữ|google tiếng việt/i.test(v.name)
      ) || viVoices[0];

    if (femaleViVoice) {
      utterance.voice = femaleViVoice;
    }

    this.activeMode = 'speech';

    utterance.onstart = () => {
      if (this.currentKey === cacheKey) {
        this.callbacks?.onStatusChange('speaking');
      }
    };

    utterance.onend = () => {
      if (this.currentKey === cacheKey) {
        this.activeMode = null;
        this.callbacks?.onStatusChange('idle');
        this.callbacks?.onEnded();
      }
    };

    utterance.onerror = () => {
      if (this.currentKey === cacheKey) {
        this.activeMode = null;
        this.callbacks?.onStatusChange(
          'error',
          'Không thể phát giọng nói trên thiết bị này.'
        );
      }
    };

    window.speechSynthesis.speak(utterance);
  }

  public dispose(): void {
    this.stop();
    this.blobUrlCache.forEach((url) => URL.revokeObjectURL(url));
    this.blobUrlCache.clear();
  }
}

export const narrator = new VietnameseNarrator();
