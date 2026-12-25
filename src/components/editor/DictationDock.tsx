import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Sparkles, X } from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { parseVoiceInput, VoiceCommandResult } from '../../utils/screenplay';
import { Button, Select } from '../common/ui';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'ml-IN', label: 'Malayalam' },
  { code: 'ta-IN', label: 'Tamil' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'te-IN', label: 'Telugu' },
  { code: 'kn-IN', label: 'Kannada' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'ja-JP', label: 'Japanese' },
];

export function DictationDock({
  mode = 'screenplay',
  onCommand,
  onPlainText,
  onClose,
}: {
  mode?: 'screenplay' | 'prose';
  onCommand?: (cmd: VoiceCommandResult) => void;
  onPlainText?: (text: string) => void;
  onClose: () => void;
}) {
  const preferredLanguage = useAccessStore((s) => s.preferredLanguage);
  const [listening, setListening] = useState(false);
  const [lang, setLang] = useState(() =>
    LANGUAGES.some((l) => l.code === preferredLanguage) ? preferredLanguage : 'en-IN'
  );
  const [interim, setInterim] = useState('');
  const [lastFinal, setLastFinal] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [manualInput, setManualInput] = useState('');
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const SpeechCtor =
    typeof window !== 'undefined'
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null;
  const supported = Boolean(SpeechCtor);

  const dispatchText = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setLastFinal(clean);
    if (mode === 'prose') {
      onPlainText?.(clean);
      return;
    }
    const parsed = parseVoiceInput(clean);
    if (parsed.action === 'stop') {
      stopListening();
      return;
    }
    onCommand?.(parsed);
  };

  const stopListening = () => {
    setListening(false);
    setInterim('');
    try {
      recRef.current?.stop();
    } catch {
      // ignore stop errors
    }
  };

  const startListening = () => {
    if (!SpeechCtor) {
      setStatusMsg('Live microphone API is unavailable in this browser. Use the command input below.');
      return;
    }
    try {
      const rec: SpeechRecognitionInstance = new SpeechCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = lang;
      rec.onresult = (event: any) => {
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const transcript = res[0]?.transcript || '';
          if (res.isFinal) {
            dispatchText(transcript);
          } else {
            interimText += transcript;
          }
        }
        setInterim(interimText);
      };
      rec.onerror = (ev: any) => {
        setStatusMsg(`Mic status: ${ev?.error || 'permission denied or unavailable'}`);
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
        setInterim('');
      };
      recRef.current = rec;
      rec.start();
      setListening(true);
      setStatusMsg('');
    } catch {
      setStatusMsg('Could not start microphone stream — check browser mic permissions.');
      setListening(false);
    }
  };

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // cleanup
      }
    };
  }, []);

  return (
    <div className="no-print border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 animate-enter">
      <div className="max-w-5xl mx-auto flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={listening ? stopListening : startListening}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-sm ${
                listening
                  ? 'bg-red-600 text-white ring-4 ring-red-500/20'
                  : 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]'
              }`}
              title={listening ? 'Stop dictation' : 'Start live voice dictation'}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {listening ? 'Listening live…' : 'Voice Dictation Studio'}
                </span>
                {listening && (
                  <div className="flex items-end gap-[3px] h-4">
                    {[0, 0.15, 0.3, 0.45, 0.2].map((delay, i) => (
                      <span
                        key={i}
                        className="w-[3px] h-full rounded-full bg-[var(--accent-primary)] dictation-bar"
                        style={{ animationDelay: `${delay}s` }}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                {mode === 'screenplay'
                  ? 'Say: "new scene interior harbor night" · "character maya" · "dialogue …" · "action …" · "transition cut to"'
                  : 'Speak naturally — dictated text inserts directly into your active prose document.'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="text-xs py-1.5"
              title="Dictation Language"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </Select>
            <Button size="sm" variant="ghost" onClick={() => { stopListening(); onClose(); }}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Live transcript + Manual fallback voice command tester */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              dispatchText(manualInput);
              setManualInput('');
            }}
            className="flex-1 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Sparkles className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--accent-amber)]" />
              <input
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder={
                  supported
                    ? 'Or type a voice command (e.g. "character maya" or "dialogue we heard the pulse")'
                    : 'Web Speech mic unavailable here — type a voice command to test smart parsing'
                }
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <Button type="submit" size="sm" variant="secondary">
              <Send className="w-3 h-3" /> Insert
            </Button>
          </form>

          {(interim || lastFinal || statusMsg) && (
            <div className="text-[11px] font-mono-ui px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] max-w-md truncate">
              {statusMsg || (interim ? `…${interim}` : `✓ "${lastFinal}"`)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
