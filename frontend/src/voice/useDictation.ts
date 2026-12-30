import { useEffect, useRef, useState } from "react";

type Phase = "idle" | "permission" | "recording" | "processing";
type Session = {
  recorder?: MediaRecorder;
  worker?: Worker;
  timer?: number;
};

function dispose(session: Session) {
  clearTimeout(session.timer);
  session.recorder?.stream.getTracks().forEach(track => track.stop());
  session.worker?.terminate();
}

export function useDictation(open: boolean, insert: (text: string) => string) {
  const current = useRef<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("");
  const [language, setLanguage] = useState("en");

  useEffect(() => {
    setPhase("idle");
    setMessage("");
    return () => {
      if (current.current) dispose(current.current);
      current.current = null;
    };
  }, [open]);

  function finish(session: Session, status: string) {
    if (current.current !== session) return;
    dispose(session);
    current.current = null;
    setPhase("idle");
    setMessage(status);
  }

  async function transcribe(session: Session, audio: Blob) {
    if (current.current !== session) return;
    dispose(session);
    setPhase("processing");
    setMessage("Preparing audio…");
    try {
      // Decode and resample the browser's native recording format to 16 kHz mono.
      const context = new OfflineAudioContext(1, 1, 16000);
      const buffer = await context.decodeAudioData(await audio.arrayBuffer());
      if (current.current !== session) return;
      const samples = buffer.getChannelData(0).slice();
      for (let i = 1; i < buffer.numberOfChannels; i++) {
        const channel = buffer.getChannelData(i);
        for (let j = 0; j < samples.length; j++) samples[j] += channel[j];
      }
      for (let j = 0; j < samples.length; j++) samples[j] /= buffer.numberOfChannels;

      setMessage("Loading speech model…");
      const worker = new Worker(new URL("./tinyasr.worker.ts", import.meta.url), { type: "module" });
      session.worker = worker;
      worker.onerror = () => finish(session, "Voice input unavailable. Please type your question.");
      worker.onmessage = ({ data }) => {
        if (current.current !== session) return;
        if (data.status) setMessage(data.status);
        else if (data.error) finish(session, data.error);
        else finish(session, data.text ? insert(data.text) : "No speech detected. Try again.");
      };
      worker.postMessage({ language, samples }, [samples.buffer]);
    } catch {
      finish(session, "Could not read the recording. Try again or type your question.");
    }
  }

  async function toggle() {
    const active = current.current;
    if (active) {
      if (active.recorder?.state === "recording") active.recorder.stop();
      else finish(active, "");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMessage("Voice input requires a supported browser on HTTPS or localhost.");
      return;
    }
    const session: Session = {};
    current.current = session;
    setPhase("permission");
    setMessage("Waiting for microphone access…");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (current.current !== session) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      session.recorder = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = event => chunks.push(event.data);
      recorder.onerror = () => finish(session, "Recording failed. Please try again.");
      recorder.onstop = () => transcribe(session, new Blob(chunks));
      recorder.start();
      session.timer = window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 60000);
      setPhase("recording");
      setMessage("Listening… Recording stops after 60 seconds.");
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop());
      finish(session, error instanceof DOMException && error.name === "NotAllowedError"
        ? "Microphone access denied. Allow access in browser settings or type your question."
        : "Could not start the microphone. Check your device or type your question.");
    }
  }

  return { phase, message, language, setLanguage, toggle };
}
