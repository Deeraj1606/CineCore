import { useState } from 'react';
import {
  AlertCircle,
  Check,
  KeyRound,
  Loader2,
  Plus,
  Settings2,
  Sparkles,
  Stethoscope,
  Wand2,
} from 'lucide-react';
import {
  AiSceneBreakdown,
  AiScriptDoctorResult,
  analyzeSceneBreakdown,
  GEMINI_MODEL,
  getGeminiApiKey,
  isGeminiEnvConfigured,
  runScriptDoctor,
  setGeminiApiKey,
} from '../../services/geminiService';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { Scene } from '../../types/cinecore';
import { BREAKDOWN_COLORS } from '../../utils/screenplay';
import { Badge, Button, Input } from '../common/ui';
import { AiPinGate } from '../common/AiPinGate';

type ActiveMode = 'breakdown' | 'doctor';

export function GeminiSceneAssistant({ scene }: { scene: Scene }) {
  const project = useActiveProject();
  const { addBreakdownTag, updateScene, showToast } = useCineCoreStore();

  const [configOpen, setConfigOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState(() => (isGeminiEnvConfigured() ? '' : getGeminiApiKey()));
  const [hasKey, setHasKey] = useState(() => Boolean(getGeminiApiKey()));
  const [loadingMode, setLoadingMode] = useState<ActiveMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [breakdown, setBreakdown] = useState<{ sceneId: string; data: AiSceneBreakdown } | null>(null);
  const [doctor, setDoctor] = useState<{ sceneId: string; data: AiScriptDoctorResult } | null>(null);
  const [addedLabels, setAddedLabels] = useState<Record<string, boolean>>({});
  const [metaApplied, setMetaApplied] = useState<string | null>(null);

  const locationName =
    project.locations.find((l) => l.id === scene.locationId)?.name || scene.subLocation || scene.title;

  const activeBreakdown = breakdown?.sceneId === scene.id ? breakdown.data : null;
  const activeDoctor = doctor?.sceneId === scene.id ? doctor.data : null;
  const envConfigured = isGeminiEnvConfigured();

  const handleSaveKey = () => {
    setGeminiApiKey(keyDraft);
    const configured = Boolean(getGeminiApiKey());
    setHasKey(configured);
    setConfigOpen(false);
    setError(null);
    showToast(
      configured ? 'Gemini API key saved locally in this browser.' : 'Gemini API key cleared.',
      configured ? 'success' : 'info'
    );
  };

  const ensureReady = (): boolean => {
    if (!getGeminiApiKey()) {
      setConfigOpen(true);
      setError('Add a Gemini API key first to run AI analysis.');
      return false;
    }
    if (scene.blocks.length === 0) {
      setError('Add at least one script block to this scene first.');
      return false;
    }
    return true;
  };

  const handleRunBreakdown = async () => {
    if (!ensureReady()) return;
    setError(null);
    setLoadingMode('breakdown');
    setAddedLabels({});
    setMetaApplied(null);
    try {
      const existingLabels = [
        ...scene.breakdownTags.map((t) => t.label),
        ...project.props.filter((p) => p.linkedSceneIds.includes(scene.id)).map((p) => p.name),
        ...project.characters.filter((c) => scene.characterIds.includes(c.id)).map((c) => c.name),
      ];
      const data = await analyzeSceneBreakdown(scene, locationName, existingLabels);
      setBreakdown({ sceneId: scene.id, data });
      showToast(`Gemini extracted ${data.elements.length} breakdown element(s).`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini breakdown failed.';
      setError(msg);
      showToast(msg, 'warn');
    } finally {
      setLoadingMode(null);
    }
  };

  const handleRunDoctor = async () => {
    if (!ensureReady()) return;
    setError(null);
    setLoadingMode('doctor');
    try {
      const data = await runScriptDoctor(scene, locationName);
      setDoctor({ sceneId: scene.id, data });
      showToast(`Script Doctor scored Scene ${scene.number}: ${data.score}/10`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Script Doctor failed.';
      setError(msg);
      showToast(msg, 'warn');
    } finally {
      setLoadingMode(null);
    }
  };

  const handleAddElement = (idx: number) => {
    if (!activeBreakdown) return;
    const el = activeBreakdown.elements[idx];
    if (!el) return;
    const key = `${scene.id}:${el.category}:${el.label}`;
    if (addedLabels[key]) return;
    addBreakdownTag(scene.id, {
      category: el.category,
      label: el.label,
      quantity: el.quantity,
      note: el.note || undefined,
      confirmed: false,
    });
    setAddedLabels((prev) => ({ ...prev, [key]: true }));
    showToast(`Added "${el.label}" to Scene ${scene.number} breakdown.`, 'success');
  };

  const handleAddAll = () => {
    if (!activeBreakdown) return;
    let count = 0;
    const nextAdded = { ...addedLabels };
    activeBreakdown.elements.forEach((el) => {
      const key = `${scene.id}:${el.category}:${el.label}`;
      if (!nextAdded[key]) {
        addBreakdownTag(scene.id, {
          category: el.category,
          label: el.label,
          quantity: el.quantity,
          note: el.note || undefined,
          confirmed: false,
        });
        nextAdded[key] = true;
        count += 1;
      }
    });
    setAddedLabels(nextAdded);
    if (count > 0) {
      showToast(`Added ${count} Gemini breakdown tag(s) to Scene ${scene.number}.`, 'success');
    }
  };

  const handleApplyMeta = () => {
    if (!activeBreakdown) return;
    updateScene(scene.id, {
      synopsis: activeBreakdown.synopsis || scene.synopsis,
      mood: activeBreakdown.mood || scene.mood,
      tension: activeBreakdown.tension,
      valence: activeBreakdown.valence,
      extrasCount: activeBreakdown.extrasCount,
      stuntWarning: activeBreakdown.stuntWarning,
      vfxNote: activeBreakdown.vfxNote || scene.vfxNote,
      soundNote: activeBreakdown.soundNote || scene.soundNote,
    });
    setMetaApplied(scene.id);
    showToast(`Updated Scene ${scene.number} synopsis & telemetry from Gemini.`, 'success');
  };

  return (
    <AiPinGate featureName="Gemini Scene Assistant" modelLabel={GEMINI_MODEL}>
      <section className="rounded-xl border border-[var(--accent-teal)]/35 bg-[var(--accent-teal-soft)]/60 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)] min-w-0">
          <Wand2 className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
          <span className="truncate">Gemini Assistant</span>
          <Badge tone={hasKey ? 'teal' : 'neutral'}>{GEMINI_MODEL}</Badge>
        </div>
        <button
          type="button"
          onClick={() => setConfigOpen((o) => !o)}
          className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
          title="Configure Gemini API key"
        >
          <Settings2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {configOpen && (
        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
            <KeyRound className="w-3 h-3" />
            {envConfigured ? 'Using VITE_GEMINI_API_KEY from .env' : 'Browser API Key (dev/local)'}
          </div>
          {!envConfigured && (
            <>
              <Input
                type="password"
                placeholder="Paste Gemini API key (AIza...)"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                className="text-xs"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-[var(--ink-muted)]">Stored in localStorage only.</span>
                <Button size="sm" variant="primary" onClick={handleSaveKey}>
                  Save
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <Button
          size="sm"
          variant="primary"
          disabled={loadingMode !== null}
          onClick={handleRunBreakdown}
          className="w-full justify-center"
        >
          {loadingMode === 'breakdown' ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Sparkles className="w-3 h-3" />
          )}
          Breakdown
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={loadingMode !== null}
          onClick={handleRunDoctor}
          className="w-full justify-center"
        >
          {loadingMode === 'doctor' ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Stethoscope className="w-3 h-3" />
          )}
          Script Doctor
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-1.5 rounded-lg bg-red-500/10 border border-red-500/30 px-2.5 py-2 text-[11px] text-red-600 dark:text-red-400">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {activeBreakdown && (
        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              AI Breakdown
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleApplyMeta}
              disabled={metaApplied === scene.id}
            >
              {metaApplied === scene.id ? (
                <>
                  <Check className="w-3 h-3" /> Applied
                </>
              ) : (
                'Apply Meta'
              )}
            </Button>
          </div>
          <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
            {activeBreakdown.synopsis}
          </p>
          <div className="flex flex-wrap gap-1">
            {activeBreakdown.mood && <Badge tone="teal">{activeBreakdown.mood}</Badge>}
            <Badge tone="amber">Tension {activeBreakdown.tension}/10</Badge>
            <Badge tone="neutral">
              Valence {activeBreakdown.valence > 0 ? `+${activeBreakdown.valence}` : activeBreakdown.valence}
            </Badge>
            {activeBreakdown.extrasCount > 0 && (
              <Badge tone="neutral">{activeBreakdown.extrasCount} extras</Badge>
            )}
            {activeBreakdown.stuntWarning && <Badge tone="amber">Stunt</Badge>}
          </div>

          {activeBreakdown.elements.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-[var(--ink-muted)]">
                  Suggested Tags ({activeBreakdown.elements.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddAll}
                  className="text-[10px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  Add all
                </button>
              </div>
              {activeBreakdown.elements.map((el, idx) => {
                const key = `${scene.id}:${el.category}:${el.label}`;
                const added = Boolean(addedLabels[key]);
                const catMeta = BREAKDOWN_COLORS[el.category];
                return (
                  <div
                    key={`${key}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-md bg-[var(--bg-subtle)]/70 px-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: catMeta?.hex || '#888' }}
                        />
                        <span className="text-[11px] font-semibold text-[var(--ink-primary)] truncate">
                          {el.label}
                        </span>
                        {el.quantity > 1 && (
                          <span className="font-mono-ui text-[9px] text-[var(--ink-muted)]">
                            ×{el.quantity}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] truncate pl-3.5">
                        {catMeta?.label || el.category}
                        {el.note ? ` · ${el.note}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={added}
                      onClick={() => handleAddElement(idx)}
                      className={`shrink-0 inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-[10px] font-semibold cursor-pointer ${
                        added
                          ? 'text-[var(--accent-teal)] bg-[var(--accent-teal-soft)]'
                          : 'text-[var(--accent-primary)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)]'
                      }`}
                    >
                      {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                      {added ? 'Added' : 'Add'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeDoctor && (
        <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
              Script Doctor
            </span>
            <Badge tone={activeDoctor.score >= 8 ? 'sage' : activeDoctor.score >= 6 ? 'amber' : 'neutral'}>
              {activeDoctor.score}/10
            </Badge>
          </div>
          <p className="text-[11px] font-medium text-[var(--ink-primary)] leading-snug">
            {activeDoctor.headline}
          </p>
          {activeDoctor.strengths.length > 0 && (
            <div className="space-y-0.5">
              <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Works well</div>
              {activeDoctor.strengths.map((s, i) => (
                <div key={i} className="text-[10px] text-[var(--ink-secondary)]">
                  + {s}
                </div>
              ))}
            </div>
          )}
          {activeDoctor.notes.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
              {activeDoctor.notes.map((n, i) => (
                <div key={i} className="rounded-md bg-[var(--bg-subtle)]/70 p-2 space-y-0.5">
                  <div className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--accent-primary)]">
                    {n.area}
                  </div>
                  <div className="text-[10px] text-[var(--ink-primary)]">{n.issue}</div>
                  <div className="text-[10px] text-[var(--ink-secondary)]">→ {n.suggestion}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </section>
    </AiPinGate>
  );
}
