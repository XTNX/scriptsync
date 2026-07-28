"use client";

import { useState, useRef, useCallback } from "react";

export interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  durationMs: number;
  audioLevel: number;
}

interface UseAudioRecorderOptions {
  onDataAvailable?: (data: Float32Array) => void;
  sampleRate?: number;
}

// AudioWorklet processor code (inlined for deployment without extra files)
const WORKLET_CODE = `
class RecorderProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input.length > 0) {
      const channelData = input[0];
      this.port.postMessage({ type: 'audio', data: channelData.slice() });
    }
    return true;
  }
}
registerProcessor('recorder-processor', RecorderProcessor);
`;

export function useAudioRecorder(options: UseAudioRecorderOptions = {}) {
  const { onDataAvailable, sampleRate = 48000 } = options;

  const [state, setState] = useState<RecordingState>({
    isRecording: false,
    isPaused: false,
    durationMs: 0,
    audioLevel: 0,
  });

  const contextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const chunksRef = useRef<Float32Array[]>([]);
  const startTimeRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate,
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    const ctx = new AudioContext({ sampleRate } as AudioContextOptions);

    // Load AudioWorklet from inline code
    const blob = new Blob([WORKLET_CODE], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    const source = ctx.createMediaStreamSource(stream);
    const worklet = new AudioWorkletNode(ctx, "recorder-processor");
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    source.connect(analyser);
    analyser.connect(worklet);

    chunksRef.current = [];

    worklet.port.onmessage = (e: MessageEvent) => {
      if (e.data.type === "audio") {
        const audioData = e.data.data as Float32Array;
        chunksRef.current.push(audioData);
        onDataAvailable?.(audioData);
      }
    };

    contextRef.current = ctx;
    streamRef.current = stream;
    workletRef.current = worklet;
    analyserRef.current = analyser;
    startTimeRef.current = Date.now();

    // Level metering
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    timerRef.current = setInterval(() => {
      analyser.getByteFrequencyData(dataArray);
      const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
      setState((prev) => ({
        ...prev,
        durationMs: Date.now() - startTimeRef.current,
        audioLevel: avg / 255,
      }));
    }, 50);

    setState({
      isRecording: true,
      isPaused: false,
      durationMs: 0,
      audioLevel: 0,
    });
  }, [sampleRate, onDataAvailable]);

  const stop = useCallback((): Blob => {
    if (timerRef.current) clearInterval(timerRef.current);

    workletRef.current?.disconnect();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    contextRef.current?.close();

    // Concatenate all chunks into a single WAV
    const totalLength = chunksRef.current.reduce((sum, c) => sum + c.length, 0);
    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const chunk of chunksRef.current) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const wav = encodeWav(merged, sampleRate);

    setState({
      isRecording: false,
      isPaused: false,
      durationMs: Date.now() - startTimeRef.current,
      audioLevel: 0,
    });

    return wav;
  }, [sampleRate]);

  return { state, start, stop };
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}
