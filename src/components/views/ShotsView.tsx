import { useMemo, useState } from 'react';
import { Camera, Plus, Trash2 } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { ShotAngle, ShotItem, ShotMovement, ShotType } from '../../types/cinecore';
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

function FramePreview({ preset, aspect }: { preset: ShotItem['blockingPreset']; aspect: string }) {
  return (
    <div className="relative rounded-lg overflow-hidden border border-[var(--border-strong)] bg-[#141210] aspect-[16/9]">
      <svg viewBox="0 0 160 90" className="w-full h-full">
        {/* Rule of thirds subtle grid */}
        <line x1="53.3" x2="53.3" y1="0" y2="90" stroke="#ffffff" strokeOpacity="0.12" strokeDasharray="2 3" />
        <line x1="106.6" x2="106.6" y1="0" y2="90" stroke="#ffffff" strokeOpacity="0.12" strokeDasharray="2 3" />
        <line x1="0" x2="160" y1="30" y2="30" stroke="#ffffff" strokeOpacity="0.12" strokeDasharray="2 3" />
        <line x1="0" x2="160" y1="60" y2="60" stroke="#ffffff" strokeOpacity="0.12" strokeDasharray="2 3" />

        {/* Blocking composition silhouettes */}
        {preset === 'center' && (
          <>
            <circle cx="80" cy="36" r="10" fill="#e6a33a" fillOpacity="0.88" />
            <path d="M62 82 C62 56 98 56 98 82 Z" fill="#e6a33a" fillOpacity="0.65" />
          </>
        )}
        {preset === 'thirds_left' && (
          <>
            <circle cx="53" cy="35" r="10" fill="#49b3bc" fillOpacity="0.9" />
            <path d="M36 82 C36 55 70 55 70 82 Z" fill="#49b3bc" fillOpacity="0.62" />
            <rect x="108" y="28" width="32" height="22" rx="2" fill="#e06144" fillOpacity="0.22" stroke="#e06144" strokeOpacity="0.5" />
          </>
        )}
        {preset === 'thirds_right' && (
          <>
            <line x1="0" x2="160" y1="58" y2="58" stroke="#c8c2b8" strokeOpacity="0.28" />
            <circle cx="107" cy="44" r="7" fill="#e6a33a" fillOpacity="0.92" />
            <path d="M96 76 C96 58 118 58 118 76 Z" fill="#e6a33a" fillOpacity="0.6" />
          </>
        )}
        {preset === 'two_shot' && (
          <>
            <circle cx="52" cy="38" r="9" fill="#49b3bc" fillOpacity="0.9" />
            <path d="M36 82 C36 56 68 56 68 82 Z" fill="#49b3bc" fillOpacity="0.6" />
            <circle cx="108" cy="38" r="9" fill="#e06144" fillOpacity="0.9" />
            <path d="M92 82 C92 56 124 56 124 82 Z" fill="#e06144" fillOpacity="0.6" />
          </>
        )}
        {preset === 'ots' && (
          <>
            <circle cx="30" cy="48" r="18" fill="#000" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1" />
            <path d="M2 90 C6 66 56 66 64 90 Z" fill="#000" />
            <circle cx="106" cy="35" r="11" fill="#e6a33a" fillOpacity="0.9" />
            <path d="M88 86 C88 56 124 56 124 86 Z" fill="#e6a33a" fillOpacity="0.62" />
          </>
        )}
        {preset === 'silhouette' && (
          <>
            <rect x="44" y="10" width="72" height="72" fill="#e6a33a" fillOpacity="0.26" />
            <circle cx="80" cy="42" r="9" fill="#0b0a09" />
            <path d="M65 82 C65 58 95 58 95 82 Z" fill="#0b0a09" />
          </>
        )}
        {preset === 'horizon' && (
          <>
            <rect x="0" y="0" width="160" height="52" fill="#49b3bc" fillOpacity="0.18" />
            <line x1="0" x2="160" y1="52" y2="52" stroke="#e6a33a" strokeWidth="1.5" strokeOpacity="0.8" />
            <circle cx="122" cy="40" r="8" fill="#e6a33a" fillOpacity="0.7" />
          </>
        )}

        {/* Frame ratio letterbox corners */}
        <path d="M6 12 V6 H12 M148 6 H154 V12 M6 78 V84 H12 M148 84 H154 V78" stroke="#fff" strokeOpacity="0.45" fill="none" />
        <text x="10" y="80" fontSize="6.5" fill="#fff" fillOpacity="0.65" fontFamily="JetBrains Mono">{aspect}</text>
      </svg>
    </div>
  );
}

const SHOT_TYPES: ShotType[] = ['EWS', 'WS', 'MLS', 'MS', 'MCU', 'CU', 'ECU', 'OTS', 'POV', 'TWO', 'INSERT'];
const ANGLES: ShotAngle[] = ['Eye Level', 'Low Angle', 'High Angle', 'Dutch', 'Overhead', 'Ground', 'Aerial'];
const MOVEMENTS: ShotMovement[] = ['Static', 'Pan', 'Tilt', 'Dolly In', 'Dolly Out', 'Track', 'Handheld', 'Steadicam', 'Crane', 'Zoom', 'Drone'];
const PRESETS: ShotItem['blockingPreset'][] = ['center', 'thirds_left', 'thirds_right', 'two_shot', 'ots', 'silhouette', 'horizon'];

export function ShotsView() {
  const project = useActiveProject();
  const { addShot, updateShot, deleteShot } = useCineCoreStore();
  const [sceneFilter, setSceneFilter] = useState('all');

  const filtered = useMemo(
    () => project.shots.filter((sh) => sceneFilter === 'all' || sh.sceneId === sceneFilter),
    [project.shots, sceneFilter]
  );

  const totalSec = filtered.reduce((s, sh) => s + sh.durationSec, 0);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Cinematography & Storyboard"
        title="Shot List & Blocking Frames"
        subtitle={`${filtered.length} planned shots · ~${Math.floor(totalSec / 60)}m ${totalSec % 60}s est. coverage · Aspect ratio ${project.meta.aspectRatio}.`}
        actions={
          <>
            <Select value={sceneFilter} onChange={(e) => setSceneFilter(e.target.value)} className="text-xs">
              <option value="all">All Scenes</option>
              {project.scenes.map((sc) => (
                <option key={sc.id} value={sc.id}>SC {sc.number}: {sc.title}</option>
              ))}
            </Select>
            <Button
              variant="primary"
              onClick={() => addShot({ sceneId: sceneFilter === 'all' ? project.scenes[0]?.id : sceneFilter })}
            >
              <Plus className="w-4 h-4" /> Add Shot
            </Button>
          </>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Camera className="w-6 h-6" />}
          title="No Shots Planned"
          description="Create storyboard framing cards linked straight to your screenplay scenes."
          action={<Button variant="primary" onClick={() => addShot()}>Add First Shot</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((sh) => {
            const sc = project.scenes.find((s) => s.id === sh.sceneId);
            return (
              <Card key={sh.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-ui text-xs font-bold px-2 py-0.5 rounded bg-[var(--ink-primary)] text-[var(--ink-inverse)]">
                      {sh.shotNumber}
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)] truncate max-w-[140px]">
                      SC {sc?.number}: {sc?.title}
                    </span>
                  </div>
                  <Badge tone={sh.status === 'print' ? 'sage' : sh.status === 'shot' ? 'teal' : sh.status === 'reshoot' ? 'danger' : 'neutral'}>
                    {sh.status}
                  </Badge>
                </div>

                <FramePreview preset={sh.blockingPreset} aspect={project.meta.aspectRatio} />

                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  <Select value={sh.type} onChange={(e) => updateShot(sh.id, { type: e.target.value as ShotType })} className="py-1 text-[11px]">
                    {SHOT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </Select>
                  <Select value={sh.angle} onChange={(e) => updateShot(sh.id, { angle: e.target.value as ShotAngle })} className="py-1 text-[11px]">
                    {ANGLES.map((a) => <option key={a} value={a}>{a}</option>)}
                  </Select>
                  <Select value={sh.movement} onChange={(e) => updateShot(sh.id, { movement: e.target.value as ShotMovement })} className="py-1 text-[11px]">
                    {MOVEMENTS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </Select>
                  <Input value={sh.lensMm} onChange={(e) => updateShot(sh.id, { lensMm: e.target.value })} placeholder="Lens" className="py-1 text-[11px]" />
                  <Select value={sh.blockingPreset} onChange={(e) => updateShot(sh.id, { blockingPreset: e.target.value as any })} className="py-1 text-[11px]">
                    {PRESETS.map((p) => <option key={p} value={p}>{p.replace('_', ' ')}</option>)}
                  </Select>
                  <Select value={sh.status} onChange={(e) => updateShot(sh.id, { status: e.target.value as any })} className="py-1 text-[11px]">
                    {['planned', 'rehearsed', 'shot', 'print', 'reshoot'].map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
                  </Select>
                </div>

                <textarea
                  rows={2}
                  value={sh.description}
                  onChange={(e) => updateShot(sh.id, { description: e.target.value })}
                  placeholder="Visual action & framing description..."
                  className="w-full text-xs bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg p-2 focus:outline-none focus:border-[var(--accent-primary)] resize-none"
                />

                <div className="flex items-center justify-between text-[10.5px] text-[var(--ink-muted)]">
                  <span>{sh.rig} · {sh.durationSec}s · {sh.fps}fps</span>
                  <button onClick={() => deleteShot(sh.id)} className="hover:text-red-500 cursor-pointer flex items-center gap-1">
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>

                <MediaGallery
                  entityKind="storyboard"
                  entityId={sh.id}
                  title="Storyboard Frames"
                  accept="image/*"
                  compact
                />
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
