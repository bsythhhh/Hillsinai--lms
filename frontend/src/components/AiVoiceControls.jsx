import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Pause, Play, Square, Volume2 } from "lucide-react";

export const AI_VOICE_LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "ml-IN", label: "Malayalam" },
  { code: "hi-IN", label: "Hindi" }
];

// Clean text for speech synthesis without altering displayed markdown
function toSpeechText(markdown = "") {
  return String(markdown || "")
    .replace(/```[\s\S]*?```/g, " Code block omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/^\s*>\s+/gm, "")
    .replace(/---+/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\n{2,}/g, ". ")
    .trim();
}

export function stopAllSpeech() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function AiVoiceMicButton({ language = "en-IN", disabled = false, onTranscript, onError }) {
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const toggleListening = () => {
    if (disabled) return;
    const SpeechRec = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRec) {
      onError?.("Voice input is not supported in this browser. Please use Chrome or Edge, or type your question.");
      return;
    }

    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    stopAllSpeech();
    try {
      const recognition = new SpeechRec();
      recognition.lang = language || "en-IN";
      recognition.interimResults = true;
      recognition.continuous = true;

      let finalTranscript = "";
      recognition.onstart = () => {
        setListening(true);
        onError?.("");
      };
      recognition.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += t + " ";
          } else {
            interim += t;
          }
        }
        const combined = (finalTranscript + interim).trim();
        if (combined) onTranscript?.(combined);
      };
      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          onError?.("Microphone permission denied. Please allow microphone access in browser settings.");
        } else if (event.error === "no-speech") {
          onError?.("No speech detected. Please speak clearly into your microphone.");
        } else if (event.error !== "aborted") {
          onError?.(`Speech recognition error (${event.error}). You can still type your message.`);
        }
      };
      recognition.onend = () => {
        setListening(false);
      };

      recRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      onError?.("Could not start microphone. Please check browser permissions.");
    }
  };

  return (
    <button
      type="button"
      onClick={toggleListening}
      disabled={disabled}
      className={`ai-mic-btn ${listening ? "is-listening" : ""}`}
      title={listening ? "Stop voice recording" : "Speak your question"}
      aria-label={listening ? "Stop voice recording" : "Speak your question"}
    >
      {listening ? <MicOff size={17} /> : <Mic size={17} />}
    </button>
  );
}

export function AiVoicePlaybackControls({ text = "", language = "en-IN", activeId, myId, onActiveChange }) {
  const [state, setState] = useState("idle"); // "idle" | "playing" | "paused"
  const isMineActive = activeId === myId;

  useEffect(() => {
    if (!isMineActive && state !== "idle") {
      setState("idle");
    }
  }, [isMineActive, state]);

  useEffect(() => {
    return () => {
      if (activeId === myId) stopAllSpeech();
    };
  }, [activeId, myId]);

  const handlePlay = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    stopAllSpeech();

    const clean = toSpeechText(text);
    if (!clean) return;

    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = language || "en-IN";
    const voices = window.speechSynthesis.getVoices() || [];
    const langPrefix = (language || "en-IN").split("-")[0];
    const match = voices.find((v) => v.lang === language) || voices.find((v) => v.lang?.startsWith(langPrefix));
    if (match) utter.voice = match;

    utter.onstart = () => {
      onActiveChange?.(myId);
      setState("playing");
    };
    utter.onend = () => {
      setState("idle");
      onActiveChange?.(null);
    };
    utter.onerror = () => {
      setState("idle");
      onActiveChange?.(null);
    };

    window.speechSynthesis.speak(utter);
    onActiveChange?.(myId);
    setState("playing");
  };

  const handlePause = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.pause();
    setState("paused");
  };

  const handleResume = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.resume();
    setState("playing");
  };

  const handleStop = () => {
    stopAllSpeech();
    setState("idle");
    onActiveChange?.(null);
  };

  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;

  return (
    <div className="ai-tts-bar">
      {!isMineActive || state === "idle" ? (
        <button type="button" className="btn-soft ai-tts-btn" onClick={handlePlay} title="Listen to response">
          <Volume2 size={13} /> <span>Listen</span>
        </button>
      ) : (
        <>
          {state === "playing" ? (
            <button type="button" className="btn-soft ai-tts-btn is-speaking" onClick={handlePause} title="Pause audio">
              <Pause size={13} /> <span>Pause</span>
            </button>
          ) : (
            <button type="button" className="btn-soft ai-tts-btn" onClick={handleResume} title="Resume audio">
              <Play size={13} /> <span>Resume</span>
            </button>
          )}
          <button type="button" className="btn-soft ai-tts-btn" onClick={handleStop} title="Stop audio">
            <Square size={12} /> <span>Stop</span>
          </button>
        </>
      )}
    </div>
  );
}
