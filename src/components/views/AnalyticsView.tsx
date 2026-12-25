import { useMemo } from 'react';
import { AlertTriangle, BarChart3, Clock, Layers, MessageSquare, Users } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { formatEighths } from '../../utils/screenplay';
import { Badge, Card, PageHeader, ProgressBar, StatCard } from '../common/ui';

export function AnalyticsView() {
  const project = useActiveProject();
  const { setActivePage, setSelectedSceneId } = useCineCoreStore();
  const a = useMemo(() => computeProjectAnalytics(project), [project]);

  const maxCharWords = Math.max(...a.characterStats.map((c) => c.wordCount), 1);
  const maxActEighths = Math.max(...a.actBreakdown.map((x) => x.eighths), 1);
  const maxLocEighths = Math.max(...a.locationStats.map((x) => x.totalEighths), 1);

  const intTotal = Math.max(a.intCount + a.extCount + a.intExtCount, 1);
  const dayTotal = Math.max(a.dayCount + a.nightCount + a.dawnDuskCount, 1);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Script & Production Intelligence"
        title="Analytics Studio"
        subtitle="Real-time pacing metrics, dialogue ratios, co-appearance chemistry heatmap, lighting ratios, and actionable pre-production diagnostics."
      />

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <StatCard label="Est. Runtime" value={`${a.estimatedMinutes}m`} sub={`${formatEighths(a.totalEighths)} script pgs`} icon={<Clock className="w-4 h-4" />} accent="#c84b31" />
        <StatCard label="Total Words" value={a.totalWords.toLocaleString()} sub={`${a.dialogueWords} dlg · ${a.actionWords} act`} icon={<MessageSquare className="w-4 h-4" />} accent="#1e656d" />
        <StatCard label="Dialogue Ratio" value={`${a.dialogueRatio}%`} sub={`${100 - a.dialogueRatio}% visual action`} icon={<BarChart3 className="w-4 h-4" />} accent="#c98512" />
        <StatCard label="Avg Tension" value={`${a.avgTension}/10`} sub={`Across ${a.totalScenes} scenes`} icon={<Layers className="w-4 h-4" />} accent="#6b4e96" />
        <StatCard label="Cast Speakers" value={a.characterStats.filter((c) => c.dialogueLines > 0).length} sub={`of ${project.characters.length} profiles`} icon={<Users className="w-4 h-4" />} accent="#2f7454" />
        <StatCard label="Diagnostics" value={a.warnings.length} sub={`${a.warnings.filter((w) => w.severity === 'critical').length} critical`} icon={<AlertTriangle className="w-4 h-4" />} accent="#b83b5e" />
      </div>

      {/* Pacing & Tension + Emotional Valence Dual Curve */}
      <Card className="p-6">
        <h2 className="font-display text-2xl text-[var(--ink-primary)] mb-1">
          Pacing, Tension & Emotional Charge Curve
        </h2>
        <p className="text-xs text-[var(--ink-muted)] mb-4">
          Vermilion curve tracks dramatic tension (1–10); teal dashed line tracks emotional valence (-5 despair to +5 triumph, normalized).
        </p>
        <div className="w-full overflow-x-auto">
          <svg viewBox="0 0 760 220" className="w-full min-w-[580px] h-52">
            {[2, 4, 6, 8, 10].map((v) => {
              const y = 185 - (v / 10) * 160;
              return (
                <g key={v}>
                  <line x1="36" x2="736" y1={y} y2={y} stroke="var(--border-subtle)" strokeDasharray="3 4" />
                  <text x="10" y={y + 3} fontSize="9.5" fill="var(--ink-muted)" fontFamily="JetBrains Mono">{v}</text>
                </g>
              );
            })}
            {a.pacingCurve.length > 0 && (() => {
              const pts = a.pacingCurve.map((p, i) => ({
                ...p,
                x: a.pacingCurve.length === 1 ? 380 : 52 + (i / (a.pacingCurve.length - 1)) * 668,
                yt: 185 - (p.tension / 10) * 160,
                yv: 185 - ((p.valence + 5) / 10) * 160,
              }));
              const dT = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yt}`).join(' ');
              const dV = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.yv}`).join(' ');
              return (
                <>
                  <path d={`${dT} L ${pts[pts.length - 1].x} 185 L ${pts[0].x} 185 Z`} fill="var(--accent-primary-soft)" />
                  <path d={dT} fill="none" stroke="var(--accent-primary)" strokeWidth="2.8" strokeLinejoin="round" />
                  <path d={dV} fill="none" stroke="var(--accent-teal)" strokeWidth="2.2" strokeDasharray="5 4" strokeLinejoin="round" />
                  {pts.map((p) => (
                    <g
                      key={p.sceneId}
                      className="cursor-pointer"
                      onClick={() => { setSelectedSceneId(p.sceneId); setActivePage('screenplay'); }}
                    >
                      <circle cx={p.x} cy={p.yt} r="5" fill="var(--bg-surface)" stroke="var(--accent-primary)" strokeWidth="2.5" />
                      <circle cx={p.x} cy={p.yv} r="3.5" fill="var(--accent-teal)" />
                      <text x={p.x} y="205" textAnchor="middle" fontSize="9.5" fill="var(--ink-secondary)" fontFamily="JetBrains Mono">
                        SC{p.number}
                      </text>
                      <title>{`SC ${p.number}: ${p.title} · Tension ${p.tension}/10 · Valence ${p.valence} · ${p.dialoguePct}% dialogue`}</title>
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>
        </div>
      </Card>

      {/* Middle 3-column charts: INT/EXT, DAY/NIGHT, Act Weight */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="p-5 space-y-4">
          <h3 className="font-display text-2xl">INT. vs EXT.</h3>
          {[
            { label: 'INT. (Interior)', count: a.intCount, color: '#1e656d' },
            { label: 'EXT. (Exterior)', count: a.extCount, color: '#c98512' },
            { label: 'INT./EXT. Hybrid', count: a.intExtCount, color: '#6b4e96' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>{row.label}</span>
                <span className="font-mono-ui font-bold">{row.count} ({Math.round((row.count / intTotal) * 100)}%)</span>
              </div>
              <ProgressBar value={row.count} max={intTotal} color={row.color} />
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="font-display text-2xl">Lighting / Time Split</h3>
          {[
            { label: 'Day / Morning', count: a.dayCount, color: '#c98512' },
            { label: 'Night Interiors/Ext', count: a.nightCount, color: '#1d4ed8' },
            { label: 'Dawn / Dusk / Eve', count: a.dawnDuskCount, color: '#c84b31' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span>{row.label}</span>
                <span className="font-mono-ui font-bold">{row.count} ({Math.round((row.count / dayTotal) * 100)}%)</span>
              </div>
              <ProgressBar value={row.count} max={dayTotal} color={row.color} />
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-4">
          <h3 className="font-display text-2xl">Act Structure Weight</h3>
          {a.actBreakdown.map((act) => (
            <div key={act.act} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs whitespace-nowrap">
                <span className="font-medium">Act {act.act} ({act.scenes} sc)</span>
                <span className="font-mono-ui font-bold text-[11px]">{formatEighths(act.eighths)} pgs · T {act.avgTension}</span>
              </div>
              <ProgressBar value={act.eighths} max={maxActEighths} color="var(--accent-primary)" />
            </div>
          ))}
        </Card>
      </div>

      {/* Character Share & Co-Appearance Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-6 space-y-3.5">
          <h3 className="font-display text-2xl">Character Dialogue Share</h3>
          {a.characterStats.map((c) => (
            <div key={c.characterId} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                  {c.name}
                </span>
                <span className="font-mono-ui text-[10.5px] text-[var(--ink-secondary)]">
                  {c.wordCount}w · {c.dialogueLines}L · avg {c.avgWordsPerLine}w · <strong>{c.sharePercent}%</strong>
                </span>
              </div>
              <ProgressBar value={c.wordCount} max={maxCharWords} color={c.color} />
            </div>
          ))}
        </Card>

        <Card className="p-6 space-y-4 overflow-x-auto">
          <h3 className="font-display text-2xl">Scene Co-Appearance Matrix</h3>
          {a.coAppearance.names.length > 0 ? (
            <table className="w-full text-center font-mono-ui text-[10px] border-collapse">
              <thead>
                <tr>
                  <th className="p-1.5 text-left text-[var(--ink-muted)]"></th>
                  {a.coAppearance.names.map((n) => (
                    <th key={n} className="p-1.5 text-[var(--ink-secondary)]">{n.slice(0, 6)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {a.coAppearance.matrix.map((row, i) => (
                  <tr key={i}>
                    <td className="p-1.5 text-left font-bold text-[var(--ink-primary)]">
                      {a.coAppearance.names[i].slice(0, 7)}
                    </td>
                    {row.map((val, j) => {
                      const intensity = Math.min(1, val / Math.max(a.totalScenes * 0.6, 1));
                      return (
                        <td key={j} className="p-1">
                          <div
                            className="h-8 rounded-md flex items-center justify-center font-bold"
                            style={{
                              backgroundColor: i === j ? 'var(--bg-subtle)' : `rgba(200, 75, 49, ${Math.max(0.06, intensity * 0.85)})`,
                              color: intensity > 0.5 && i !== j ? '#fff' : 'var(--ink-primary)',
                            }}
                          >
                            {val}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">Add characters to generate heatmap.</p>
          )}
        </Card>
      </div>

      {/* Location Load + Diagnostic Warnings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-6 space-y-3.5">
          <h3 className="font-display text-2xl">Location Page Weight</h3>
          {a.locationStats.map((l) => (
            <div key={l.locationId} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold truncate">{l.name}</span>
                <span className="font-mono-ui text-[10.5px] text-[var(--ink-secondary)]">
                  {l.sceneCount} sc · {formatEighths(l.totalEighths)} pgs · {l.permitStatus}
                </span>
              </div>
              <ProgressBar value={l.totalEighths} max={maxLocEighths} color="var(--accent-teal)" />
            </div>
          ))}
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl">Readability & Production Flags</h3>
            <Badge tone={a.warnings.length > 0 ? 'amber' : 'sage'}>{a.warnings.length}</Badge>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {a.warnings.length === 0 ? (
              <p className="text-xs text-[var(--ink-secondary)]">Everything checks out cleanly!</p>
            ) : (
              a.warnings.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    if (w.targetPage === 'screenplay' && w.targetId) setSelectedSceneId(w.targetId);
                    setActivePage(w.targetPage as any);
                  }}
                  className="w-full text-left p-2.5 rounded-lg border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] text-xs flex items-start justify-between gap-3 cursor-pointer"
                >
                  <span className="text-[var(--ink-primary)]">{w.message}</span>
                  <Badge tone={w.severity === 'critical' ? 'danger' : w.severity === 'warning' ? 'amber' : 'neutral'}>
                    {w.severity}
                  </Badge>
                </button>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
