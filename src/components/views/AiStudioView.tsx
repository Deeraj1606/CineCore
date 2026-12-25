import { useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  GitBranch,
  KeyRound,
  Link2,
  Loader2,
  MessageSquareText,
  Plus,
  Sparkles,
  Stethoscope,
  Wand2,
} from 'lucide-react';
import {
  AiDialoguePolishResult,
  AiSceneBreakdown,
  AiScriptDoctorResult,
  AiStoryFlowSuggestion,
  AiSuggestedLink,
  GEMINI_MODEL_OPTIONS,
  analyzeSceneBreakdown,
  generateStoryFlowSuggestions,
  getGeminiApiKey,
  getGeminiModel,
  isGeminiEnvConfigured,
  polishSceneDialogue,
  runScriptDoctor,
  setGeminiApiKey,
  setGeminiModel,
  suggestDynamicLinks,
} from '../../services/geminiService';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { LinkNodeKind } from '../../types/cinecore';
import { BREAKDOWN_COLORS } from '../../utils/screenplay';
import { AiPinGate } from '../common/AiPinGate';
import { Badge, Button, Card, Input, PageHeader, Select } from '../common/ui';

type AiTab = 'breakdown' | 'doctor' | 'dialogue' | 'flow' | 'links';

export function AiStudioView() {
  const project = useActiveProject();
  const {
    selectedSceneId,
    setSelectedSceneId,
    addBreakdownTag,
    updateScene,
    updateStoryFlowStage,
    ensureStoryFlow,
    addDynamicLink,
    setActivePage,
    showToast,
  } = useCineCoreStore();

  const [tab, setTab] = useState<AiTab>('breakdown');
  const [keyDraft, setKeyDraft] = useState(() => (isGeminiEnvConfigured() ? '' : getGeminiApiKey()));
  const [hasKey, setHasKey] = useState(() => Boolean(getGeminiApiKey()));
  const [model, setModel] = useState(() => getGeminiModel());
  const [toneNote, setToneNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [breakdown, setBreakdown] = useState<AiSceneBreakdown | null>(null);
  const [doctor, setDoctor] = useState<AiScriptDoctorResult | null>(null);
  const [dialogue, setDialogue] = useState<AiDialoguePolishResult | null>(null);
  const [flowItems, setFlowItems] = useState<AiStoryFlowSuggestion[] | null>(null);
  const [linkSuggestions, setLinkSuggestions] = useState<AiSuggestedLink[] | null>(null);
  const [acceptedLinks, setAcceptedLinks] = useState<Record<number, boolean>>({});
  const [addedTags, setAddedTags] = useState<Record<number, boolean>>({});

  const scene = project.scenes.find((s) => s.id === selectedSceneId) || project.scenes[0] || null;
  const locationName = scene
    ? project.locations.find((l) => l.id === scene.locationId)?.name || scene.subLocation || scene.title
    : '';
  const envConfigured = isGeminiEnvConfigured();

  const handleSaveKey = () => {
    setGeminiApiKey(keyDraft);
    const ok = Boolean(getGeminiApiKey());
    setHasKey(ok);
    setError(null);
    showToast(ok ? 'Free-tier Gemini API key saved locally in browser.' : 'Gemini API key cleared.', ok ? 'success' : 'info');
  };

  const ensureKey = () => {
    if (!getGeminiApiKey()) {
      setError('Paste a free Google AI Studio API key above first (aistudio.google.com/apikey).');
      return false;
    }
    return true;
  };

  const runTool = async () => {
    if (!ensureKey()) return;
    setError(null);
    setBusy(true);
    try {
      if (tab === 'breakdown') {
        if (!scene) throw new Error('Create a scene first.');
        const existing = [
          ...scene.breakdownTags.map((t) => t.label),
          ...project.props.filter((p) => p.linkedSceneIds.includes(scene.id)).map((p) => p.name),
          ...project.characters.filter((c) => scene.characterIds.includes(c.id)).map((c) => c.name),
        ];
        setAddedTags({});
        setBreakdown(await analyzeSceneBreakdown(scene, locationName, existing));
        showToast(`AI extracted breakdown for Scene ${scene.number}`, 'success');
      } else if (tab === 'doctor') {
        if (!scene) throw new Error('Create a scene first.');
        setDoctor(await runScriptDoctor(scene, locationName));
        showToast('Script Doctor review complete', 'success');
      } else if (tab === 'dialogue') {
        if (!scene) throw new Error('Create a scene first.');
        setDialogue(await polishSceneDialogue(scene, locationName, toneNote));
        showToast('Dialogue polish suggestions ready', 'success');
      } else if (tab === 'flow') {
        setFlowItems(await generateStoryFlowSuggestions(project));
        showToast('Generated 7-stage Story Flow suggestions', 'success');
      } else if (tab === 'links') {
        setAcceptedLinks({});
        setLinkSuggestions(await suggestDynamicLinks(project));
        showToast('Suggested dynamic links ready', 'success');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      setError(msg);
      showToast(msg, 'warn');
    } finally {
      setBusy(false);
    }
  };

  const applyStoryFlowAll = () => {
    if (!flowItems || flowItems.length === 0) return;
    ensureStoryFlow();
    const cur = useCineCoreStore.getState().projects.find((p) => p.id === project.id)?.storyFlow || [];
    flowItems.forEach((item, idx) => {
      const target = cur[idx];
      if (!target) return;
      updateStoryFlowStage(target.id, {
        label: item.label || target.label,
        subtitle: item.subtitle || target.subtitle,
        level: item.level,
        stakes: item.stakes,
        change: item.change,
        summary: item.summary,
      });
    });
    showToast('Applied Gemini Story Flow to your Story Flow page!', 'success');
  };

  const acceptSuggestedLink = (idx: number, sug: AiSuggestedLink) => {
    addDynamicLink({
      from: { kind: sug.fromKind as LinkNodeKind, id: sug.fromId },
      to: { kind: sug.toKind as LinkNodeKind, id: sug.toId },
      preset: sug.preset,
      label: sug.label,
      color: sug.color,
      style: sug.preset === 'rivalry' || sug.preset === 'conflict' || sug.preset === 'secret' ? 'dashed' : sug.preset === 'betrayal' ? 'dotted' : 'solid',
      thickness: sug.preset === 'love' ? 3.5 : 2.2,
      directed: sug.fromKind === 'act' || sug.toKind === 'scene' || sug.preset === 'betrayal',
      bidirectional: sug.preset === 'love' || sug.preset === 'rivalry' || sug.preset === 'family' || sug.preset === 'alliance',
      note: sug.note,
    });
    setAcceptedLinks((prev) => ({ ...prev, [idx]: true }));
    showToast(`Added "${sug.label}" link to Dynamic Links board`, 'success');
  };

  const resolveLabel = (kind: string, id: string) => {
    if (kind === 'act') return `ACT ${id}`;
    if (kind === 'scene') {
      const sc = project.scenes.find((s) => s.id === id);
      return sc ? `SC ${sc.number}: ${sc.title}` : id;
    }
    if (kind === 'character') {
      return project.characters.find((c) => c.id === id)?.name || id;
    }
    if (kind === 'flow') {
      return (project.storyFlow || []).find((f) => f.id === id)?.label || id;
    }
    return id;
  };

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 space-y-5 animate-enter">
      <PageHeader
        eyebrow="Gemini Free-Tier Prototype Studio"
        title="AI Studio"
        subtitle="All 5 Gemini AI tools in one PIN-protected workspace (PIN: 0303). Uses the official @google/genai SDK with free-tier Google AI Studio API keys."
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() => window.open('https://aistudio.google.com/apikey', '_blank', 'noopener,noreferrer')}
          >
            <ExternalLink className="w-3.5 h-3.5" /> Get Free API Key
          </Button>
        }
      />

      <AiPinGate featureName="CineCore Gemini AI Studio" modelLabel={model}>
        <div className="space-y-5">
          {/* Free-Tier Key & Model Setup */}
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[var(--accent-teal)]" />
                <span className="text-xs font-bold text-[var(--ink-primary)]">
                  Gemini API Configuration (Free Tier Recommended)
                </span>
                <Badge tone={hasKey ? 'sage' : 'amber'}>{hasKey ? 'Key Ready' : 'Key Needed'}</Badge>
              </div>
              <Select
                aria-label="Select Gemini model"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setGeminiModel(e.target.value);
                  showToast(`Switched Gemini model to ${e.target.value}`, 'info');
                }}
                className="text-xs py-1 h-8"
              >
                {GEMINI_MODEL_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} — {m.note}
                  </option>
                ))}
              </Select>
            </div>

            {envConfigured ? (
              <p className="text-xs text-[var(--ink-secondary)]">
                Using <code className="font-mono-ui">VITE_GEMINI_API_KEY</code> from your local environment.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="password"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  placeholder="Paste your free Google AI Studio key (AIza…)"
                  className="flex-1 min-w-[220px] text-xs"
                />
                <Button size="sm" variant="primary" onClick={handleSaveKey}>
                  Save Key Locally
                </Button>
                {hasKey && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setKeyDraft('');
                      setGeminiApiKey('');
                      setHasKey(false);
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            )}
            <p className="text-[11px] text-[var(--ink-muted)]">
              Create a free key at <strong>aistudio.google.com/apikey</strong> (no paid billing required for prototype testing). For a public production release, proxy Gemini calls through a Supabase Edge Function instead of browser storage.
            </p>
          </Card>

          {/* 5-Tool Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-[var(--bg-subtle)] p-1">
              {(
                [
                  ['breakdown', 'Auto-Breakdown', Sparkles],
                  ['doctor', 'Script Doctor', Stethoscope],
                  ['dialogue', 'Dialogue Polish', MessageSquareText],
                  ['flow', 'Story Flow AI', GitBranch],
                  ['links', 'Link Suggester', Link2],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => { setTab(id); setError(null); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                    tab === id ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {(tab === 'breakdown' || tab === 'doctor' || tab === 'dialogue') && project.scenes.length > 0 && (
                <Select
                  aria-label="Choose scene"
                  value={scene?.id || ''}
                  onChange={(e) => setSelectedSceneId(e.target.value)}
                  className="text-xs py-1.5 h-9 max-w-[240px]"
                >
                  {project.scenes.map((s) => (
                    <option key={s.id} value={s.id}>
                      SC {s.number} [Act {s.act}]: {s.title}
                    </option>
                  ))}
                </Select>
              )}
              <Button variant="primary" disabled={busy} onClick={() => void runTool()}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                {busy ? 'Thinking…' : `Run ${tab === 'breakdown' ? 'Breakdown' : tab === 'doctor' ? 'Doctor' : tab === 'dialogue' ? 'Polish' : tab === 'flow' ? 'Story Flow' : 'Link Scan'}`}
              </Button>
            </div>
          </div>

          {tab === 'dialogue' && (
            <Input
              value={toneNote}
              onChange={(e) => setToneNote(e.target.value)}
              placeholder="Optional direction (e.g., sharper subtext, tighter banter, colder emotional tone)…"
              className="text-xs"
            />
          )}

          {error && (
            <div className="p-3 rounded-xl border border-red-500/35 bg-red-500/10 text-xs text-red-500 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Output Panels */}
          {tab === 'breakdown' && breakdown && scene && (
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ink-primary)]">Scene {scene.number} Breakdown</h3>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{breakdown.synopsis}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    updateScene(scene.id, {
                      synopsis: breakdown.synopsis || scene.synopsis,
                      mood: breakdown.mood || scene.mood,
                      tension: breakdown.tension,
                      valence: breakdown.valence,
                      extrasCount: breakdown.extrasCount,
                      stuntWarning: breakdown.stuntWarning,
                      vfxNote: breakdown.vfxNote || scene.vfxNote,
                      soundNote: breakdown.soundNote || scene.soundNote,
                    });
                    showToast('Applied synopsis & telemetry to scene', 'success');
                  }}
                >
                  Apply Scene Meta
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {breakdown.mood && <Badge tone="teal">{breakdown.mood}</Badge>}
                <Badge tone="amber">Tension {breakdown.tension}/10</Badge>
                <Badge tone="neutral">Valence {breakdown.valence > 0 ? `+${breakdown.valence}` : breakdown.valence}</Badge>
                {breakdown.extrasCount > 0 && <Badge tone="neutral">{breakdown.extrasCount} extras</Badge>}
                {breakdown.stuntWarning && <Badge tone="danger">Stunt Alert</Badge>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {breakdown.elements.map((el, i) => {
                  const cat = BREAKDOWN_COLORS[el.category];
                  const added = Boolean(addedTags[i]);
                  return (
                    <div key={i} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-subtle)]/70">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat?.hex || '#888' }} />
                          <span className="truncate">{el.label}</span>
                        </div>
                        <div className="text-[10.5px] text-[var(--ink-muted)] truncate pl-3.5">
                          {cat?.label || el.category}{el.note ? ` · ${el.note}` : ''}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant={added ? 'ghost' : 'secondary'}
                        disabled={added}
                        onClick={() => {
                          addBreakdownTag(scene.id, { category: el.category, label: el.label, quantity: el.quantity, note: el.note, confirmed: false });
                          setAddedTags((p) => ({ ...p, [i]: true }));
                        }}
                      >
                        {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        {added ? 'Added' : 'Add'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {tab === 'doctor' && doctor && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Craft Score</div>
                  <div className="text-2xl font-bold text-[var(--ink-primary)]">{doctor.score} / 10</div>
                </div>
                <p className="text-sm text-[var(--ink-secondary)] max-w-xl">{doctor.headline}</p>
              </div>
              {doctor.strengths.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono-ui uppercase tracking-wider text-emerald-500">Strengths</div>
                  <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
                    {doctor.strengths.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                </div>
              )}
              <div className="space-y-2">
                {doctor.notes.map((n, i) => (
                  <div key={i} className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 space-y-1">
                    <Badge tone="amber">{n.area}</Badge>
                    <div className="text-xs font-semibold text-[var(--ink-primary)]">{n.issue}</div>
                    <div className="text-xs text-[var(--ink-secondary)]">Fix: {n.suggestion}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === 'dialogue' && dialogue && (
            <Card className="p-5 space-y-4">
              <p className="text-sm font-medium text-[var(--ink-primary)]">{dialogue.headline}</p>
              <div className="space-y-2.5">
                {dialogue.alternatives.map((alt, i) => (
                  <div key={i} className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 space-y-1.5 text-xs">
                    <Badge tone="teal">{alt.character}</Badge>
                    <div className="text-[var(--ink-muted)] line-through">{alt.original}</div>
                    <div className="font-semibold text-[var(--ink-primary)]">{alt.polished}</div>
                    <div className="text-[11px] text-[var(--ink-secondary)]">{alt.why}</div>
                  </div>
                ))}
              </div>
              {dialogue.nextBeatIdeas.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">Next Beat Ideas</div>
                  <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
                    {dialogue.nextBeatIdeas.map((b, i) => <li key={i}>{b}</li>)}
                  </ul>
                </div>
              )}
            </Card>
          )}

          {tab === 'flow' && flowItems && (
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">Generated Story Flow Draft</h3>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setActivePage('flow')}>Open Story Flow</Button>
                  <Button size="sm" variant="primary" onClick={applyStoryFlowAll}>Apply to Story Flow</Button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {flowItems.map((s, i) => (
                  <div key={i} className="p-3.5 rounded-xl bg-[var(--bg-subtle)]/70 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--ink-primary)]">{i + 1}. {s.label}</span>
                      <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">Lvl {s.level > 0 ? `+${s.level}` : s.level} · S:{s.stakes}</span>
                    </div>
                    <div className="text-[11px] font-medium text-[var(--accent-primary)]">{s.change}</div>
                    <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{s.summary}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {tab === 'links' && linkSuggestions && (
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">Suggested Dynamic Links</h3>
                <Button size="sm" variant="secondary" onClick={() => setActivePage('links')}>Open Dynamic Links Board</Button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {linkSuggestions.map((l, i) => {
                  const accepted = Boolean(acceptedLinks[i]);
                  return (
                    <div key={i} className="p-3 rounded-xl bg-[var(--bg-subtle)]/70 flex items-start justify-between gap-2" style={{ borderLeft: `4px solid ${l.color}` }}>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-[var(--ink-primary)]">
                          {resolveLabel(l.fromKind, l.fromId)} ↔ {resolveLabel(l.toKind, l.toId)}
                        </div>
                        <div className="text-[11px] font-semibold" style={{ color: l.color }}>{l.label} ({l.preset})</div>
                        <div className="text-[10.5px] text-[var(--ink-secondary)]">{l.note}</div>
                      </div>
                      <Button size="sm" variant={accepted ? 'ghost' : 'primary'} disabled={accepted} onClick={() => acceptSuggestedLink(i, l)}>
                        {accepted ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        {accepted ? 'Added' : 'Add'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      </AiPinGate>
    </div>
  );
}
