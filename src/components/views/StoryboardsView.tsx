import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Brush,
  Eraser,
  Maximize2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import { uploadProjectMedia } from '../../services/supabaseStorageService';
import { useAuthStore } from '../../store/useAuthStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { ShotItem } from '../../types/cinecore';
import { Badge, Button, Card, Modal, PageHeader, Select } from '../common/ui';
import { MediaGallery } from '../common/MediaGallery';

export function StoryboardsView() {
  const project = useActiveProject();
  const user = useAuthStore((s) => s.user);
  const { addShot, showToast, syncActiveProjectToCloud } = useCineCoreStore();

  const [sceneFilter, setSceneFilter] = useState('all');
  const [sketchShot, setSketchShot] = useState<ShotItem | null>(null);
  const [presentationMode, setPresentationMode] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  // Canvas quick-sketch state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [brushColor, setBrushColor] = useState('#111111');
  const [brushSize, setBrushSize] = useState(4);
  const [savingSketch, setSavingSketch] = useState(false);

  const filtered = useMemo(
    () => project.shots.filter((sh) => sceneFilter === 'all' || sh.sceneId === sceneFilter),
    [project.shots, sceneFilter]
  );

  useEffect(() => {
    if (!sketchShot || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    // Faint rule-of-thirds guide
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(213, 0, 214, 360);
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.lineTo(640, 120);
    ctx.moveTo(0, 240);
    ctx.lineTo(640, 240);
    ctx.stroke();
  }, [sketchShot]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvasRef.current!.width,
      y: ((e.clientY - rect.top) / rect.height) * canvasRef.current!.height,
    };
  };

  const handleSaveSketch = async () => {
    if (!canvasRef.current || !sketchShot) return;
    setSavingSketch(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvasRef.current!.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Could not export sketch');
      const file = new File([blob], `storyboard_${sketchShot.shotNumber}_${Date.now()}.png`, { type: 'image/png' });
      if (user) {
        await syncActiveProjectToCloud({ silent: true });
        await uploadProjectMedia({
          ownerId: user.uid,
          projectId: project.id,
          entityKind: 'storyboard',
          entityId: sketchShot.id,
          file,
          caption: `Quick sketch for Shot ${sketchShot.shotNumber}`,
        });
        showToast(`Saved storyboard sketch to Supabase Storage!`, 'success');
      } else {
        showToast('Sign in with Google to save sketch to Supabase Storage.', 'warn');
      }
      setSketchShot(null);
    } catch (err: any) {
      showToast(err?.message || 'Upload failed — check Supabase Third-Party Auth.', 'warn');
    } finally {
      setSavingSketch(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <div className="no-print">
        <PageHeader
          eyebrow="Visualize · Frame-by-Frame"
          title="Storyboards"
          subtitle="Draw quick blocking sketches right on canvas, upload real storyboard panels to Supabase Storage, present fullscreen slideshows, and print clean shot boards."
          actions={
            <>
              <Select value={sceneFilter} onChange={(e) => setSceneFilter(e.target.value)} className="text-xs">
                <option value="all">All Scenes ({project.shots.length})</option>
                {project.scenes.map((sc) => (
                  <option key={sc.id} value={sc.id}>SC {sc.number}: {sc.title}</option>
                ))}
              </Select>
              <Button variant="secondary" onClick={() => { setSlideIdx(0); setPresentationMode(true); }}>
                <Maximize2 className="w-4 h-4" /> Present
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> Print Sheet
              </Button>
              <Button variant="primary" onClick={() => addShot({ sceneId: sceneFilter === 'all' ? project.scenes[0]?.id : sceneFilter })}>
                <Plus className="w-4 h-4" /> Add Panel
              </Button>
            </>
          }
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((sh) => {
          const sc = project.scenes.find((s) => s.id === sh.sceneId);
          return (
            <Card key={sh.id} className="p-4 space-y-3 print-sheet">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-ui text-xs font-bold px-2 py-0.5 rounded-lg accent-gradient-bg text-white">
                    {sh.shotNumber}
                  </span>
                  <span className="text-xs font-semibold truncate max-w-[140px]">
                    SC {sc?.number}: {sc?.title}
                  </span>
                </div>
                <Badge tone="violet">{sh.type} · {sh.lensMm}</Badge>
              </div>

              <div className="text-xs text-[var(--ink-secondary)] line-clamp-2 min-h-[32px]">
                {sh.description || 'No description yet.'}
              </div>

              <div className="flex items-center justify-between gap-2 no-print">
                <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">
                  {sh.angle} · {sh.movement} · {sh.durationSec}s
                </span>
                <Button size="sm" variant="secondary" onClick={() => setSketchShot(sh)}>
                  <Brush className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> Sketch Frame
                </Button>
              </div>

              <MediaGallery
                entityKind="storyboard"
                entityId={sh.id}
                title="Frames (Supabase)"
                accept="image/*"
                compact
              />
            </Card>
          );
        })}
      </div>

      {/* Canvas Quick-Sketch Modal */}
      <Modal
        open={Boolean(sketchShot)}
        onClose={() => setSketchShot(null)}
        title={`Sketch Storyboard — Shot ${sketchShot?.shotNumber || ''}`}
        subtitle="Draw blocking, silhouettes & camera arrows. Saved directly to private Supabase Storage."
        width="max-w-3xl"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-subtle)]">
            <div className="flex items-center gap-2">
              <Button size="sm" variant={tool === 'pen' ? 'primary' : 'secondary'} onClick={() => setTool('pen')}>
                <Brush className="w-3.5 h-3.5" /> Pen
              </Button>
              <Button size="sm" variant={tool === 'eraser' ? 'primary' : 'secondary'} onClick={() => setTool('eraser')}>
                <Eraser className="w-3.5 h-3.5" /> Eraser
              </Button>
              <div className="flex items-center gap-1 pl-2">
                {['#111111', '#f04e37', '#0071e3', '#24a148', '#ff9500', '#7c3aed'].map((hex) => (
                  <button
                    key={hex}
                    onClick={() => { setBrushColor(hex); setTool('pen'); }}
                    className={`w-5 h-5 rounded-full cursor-pointer border ${brushColor === hex && tool === 'pen' ? 'ring-2 ring-white scale-110' : 'border-black/20'}`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="range" min={1} max={18} value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-20 accent-[var(--accent-primary)]" />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const ctx = canvasRef.current?.getContext('2d');
                  if (ctx && canvasRef.current) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
                  }
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear
              </Button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={640}
            height={360}
            className="w-full aspect-video rounded-xl border border-[var(--border-strong)] bg-white cursor-crosshair touch-none"
            onPointerDown={(e) => {
              drawingRef.current = true;
              const ctx = canvasRef.current?.getContext('2d');
              if (!ctx) return;
              const p = getPos(e);
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current || !canvasRef.current) return;
              const ctx = canvasRef.current.getContext('2d');
              if (!ctx) return;
              const p = getPos(e);
              ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : brushColor;
              ctx.lineWidth = tool === 'eraser' ? brushSize * 3 : brushSize;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }}
            onPointerUp={() => { drawingRef.current = false; }}
            onPointerLeave={() => { drawingRef.current = false; }}
          />

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSketchShot(null)}>Cancel</Button>
            <Button variant="primary" disabled={savingSketch} onClick={handleSaveSketch}>
              <Save className="w-4 h-4" /> {savingSketch ? 'Saving…' : 'Save to Supabase'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Fullscreen Storyboard Presentation */}
      {presentationMode && filtered.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/95 text-white flex flex-col justify-between p-8 animate-enter">
          <div className="flex items-center justify-between">
            <span className="font-mono-ui text-xs tracking-widest uppercase text-white/60">
              {project.meta.title} · Panel {slideIdx + 1} / {filtered.length}
            </span>
            <button onClick={() => setPresentationMode(false)} className="p-2 rounded-full hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="max-w-3xl mx-auto text-center space-y-5">
            <Badge color="#ff8a00">Shot {filtered[slideIdx].shotNumber} · {filtered[slideIdx].type} · {filtered[slideIdx].lensMm}</Badge>
            <h2 className="font-display text-4xl sm:text-5xl leading-tight">{filtered[slideIdx].description}</h2>
            <p className="text-sm text-white/65 font-mono-ui">
              {filtered[slideIdx].angle} · {filtered[slideIdx].movement} · {filtered[slideIdx].lightingNote || filtered[slideIdx].audioNote}
            </p>
          </div>
          <div className="flex justify-center gap-3">
            <Button variant="secondary" onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}>← Prev</Button>
            <Button variant="primary" onClick={() => setSlideIdx((i) => Math.min(filtered.length - 1, i + 1))}>Next →</Button>
          </div>
        </div>
      )}
    </div>
  );
}
