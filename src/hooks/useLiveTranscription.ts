import { useCallback, useEffect, useRef, useState } from 'react';

interface UseLiveTranscriptionOptions {
  languageCode: string;
  onFinalTranscript: (text: string) => void;
  onError: (message: string) => void;
  onReady?: () => void;
}

function downsampleTo16kHz(buffer: Float32Array, inputSampleRate: number): Int16Array {
  const targetSampleRate = 16000;
  if (inputSampleRate === targetSampleRate) {
    const out = new Int16Array(buffer.length);
    for (let i = 0; i < buffer.length; i++) {
      const s = Math.max(-1, Math.min(1, buffer[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Int16Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;

  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    result[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }

  return result;
}

function int16ToBase64(pcm16: Int16Array): string {
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function useLiveTranscription({
  languageCode,
  onFinalTranscript,
  onError,
  onReady,
}: UseLiveTranscriptionOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

  const onFinalRef = useRef(onFinalTranscript);
  const onErrorRef = useRef(onError);
  const onReadyRef = useRef(onReady);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  const stopRecording = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    setIsRecording(false);
    setIsConnecting(false);
    setInterimText('');
    setAudioLevel(0);
  }, []);

  const startRecording = useCallback(async () => {
    if (isRecording || isConnecting) return;

    setIsConnecting(true);
    setInterimText('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const query = languageCode && languageCode !== 'auto' ? `?lang=${encodeURIComponent(languageCode)}` : '';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/transcribe${query}`);
      wsRef.current = ws;

      ws.onopen = () => {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioCtx({ sampleRate: 16000 });
        audioCtxRef.current = audioCtx;

        const source = audioCtx.createMediaStreamSource(stream);
        sourceRef.current = source;

        const processor = audioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          const inputData = event.inputBuffer.getChannelData(0);

          // Real acoustic amplitude for visual level meter
          let sum = 0;
          for (let i = 0; i < inputData.length; i++) {
            sum += inputData[i] * inputData[i];
          }
          const rms = Math.sqrt(sum / inputData.length);
          setAudioLevel(Math.min(1, rms * 5));

          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            const pcm16 = downsampleTo16kHz(inputData, audioCtx.sampleRate);
            const base64 = int16ToBase64(pcm16);
            wsRef.current.send(JSON.stringify({ audio: base64 }));
          }
        };

        source.connect(processor);
        processor.connect(audioCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: 'ready' | 'interim' | 'final' | 'error' | 'closed';
            text?: string;
            message?: string;
          };

          if (msg.type === 'ready') {
            setIsConnecting(false);
            setIsRecording(true);
            onReadyRef.current?.();
          } else if (msg.type === 'interim' && msg.text) {
            setInterimText(msg.text);
          } else if (msg.type === 'final' && msg.text) {
            setInterimText('');
            const cleaned = msg.text.trim();
            if (cleaned) {
              onFinalRef.current(cleaned);
            }
          } else if (msg.type === 'error') {
            onErrorRef.current(msg.message || 'No se pudo mantener la conexión de transcripción en vivo.');
            stopRecording();
          } else if (msg.type === 'closed') {
            stopRecording();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        onErrorRef.current('Error de conexión con el servidor de transcripción en vivo.');
        stopRecording();
      };

      ws.onclose = () => {
        setIsRecording(false);
        setIsConnecting(false);
      };
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Permiso de micrófono denegado. Habilita el acceso al micrófono en tu navegador para dictar en vivo.'
          : 'No se pudo iniciar la captura de audio. Verifica que haya un micrófono conectado.';
      onErrorRef.current(msg);
      stopRecording();
    }
  }, [isRecording, isConnecting, languageCode, stopRecording]);

  useEffect(() => {
    return () => {
      stopRecording();
    };
  }, [stopRecording]);

  return {
    isRecording,
    isConnecting,
    interimText,
    audioLevel,
    startRecording,
    stopRecording,
  };
}
