import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { CalendarEvent } from '../../types/cinecore';
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select } from '../common/ui';

interface CalItem {
  id: string;
  date: string;
  title: string;
  kind: 'shoot' | 'task' | 'event';
  color: string;
  sub?: string;
}

const CAT_COLORS: Record<CalendarEvent['category'], string> = {
  prep: '#ff9500',
  scout: '#0ea5a4',
  rehearsal: '#7c3aed',
  permit: '#f04e37',
  meeting: '#0071e3',
  post: '#24a148',
  festival: '#e11d74',
  milestone: '#5856d6',
};

export function CalendarView() {
  const project = useActiveProject();
  const { addCalendarEvent, deleteCalendarEvent, setActivePage } = useCineCoreStore();

  const [viewYear, setViewYear] = useState(() => {
    const raw = project.shootDays[0]?.date;
    const d = raw ? new Date(raw) : new Date();
    return Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const raw = project.shootDays[0]?.date;
    const d = raw ? new Date(raw) : new Date();
    return Number.isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(
    () => project.shootDays[0]?.date || new Date().toISOString().slice(0, 10)
  );
  const [newCat, setNewCat] = useState<CalendarEvent['category']>('prep');
  const [newLoc, setNewLoc] = useState('');

  const items = useMemo<CalItem[]>(() => {
    const out: CalItem[] = [];
    for (const d of project.shootDays) {
      if (d.date) {
        out.push({ id: d.id, date: d.date, title: `SHOOT DAY ${d.dayNumber}: ${d.title}`, kind: 'shoot', color: '#f04e37', sub: `${d.sceneIds.length} scenes · Call ${d.generalCallTime}` });
      }
    }
    for (const t of project.tasks) {
      if (t.dueDate && t.status !== 'done') {
        out.push({ id: t.id, date: t.dueDate, title: `Task: ${t.title}`, kind: 'task', color: '#ff9500', sub: t.department });
      }
    }
    for (const ev of project.calendarEvents || []) {
      out.push({ id: ev.id, date: ev.date, title: ev.title, kind: 'event', color: ev.color || CAT_COLORS[ev.category], sub: ev.location || ev.category });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }, [project]);

  const monthName = new Date(viewYear, viewMonth, 1).toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const firstDow = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = Array.from({ length: firstDow + daysInMonth }, (_, i) => (i < firstDow ? null : i - firstDow + 1));

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Plan · Master Timeline"
        title="Production Calendars"
        subtitle="Unified monthly calendar automatically syncing Shoot Days, Task Deadlines, Tech Scouts, Rehearsals, Permit Deadlines, and Post Milestones."
        actions={
          <>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)]">
              <button onClick={() => shiftMonth(-1)} className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
              <span className="px-3 text-xs font-semibold min-w-[130px] text-center">{monthName}</span>
              <button onClick={() => shiftMonth(1)} className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] cursor-pointer"><ChevronRight className="w-4 h-4" /></button>
            </div>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Add Milestone
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 p-4 overflow-x-auto">
          <div className="min-w-[560px]">
            <div className="grid grid-cols-7 text-center font-mono-ui text-[10px] uppercase text-[var(--ink-muted)] pb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((day, idx) => {
                if (!day) return <div key={idx} className="h-24 rounded-xl bg-[var(--bg-subtle)]/20" />;
                const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const dayItems = items.filter((it) => it.date === iso);
                return (
                  <div
                    key={iso}
                    onClick={() => { setNewDate(iso); setCreateOpen(true); }}
                    className="h-24 p-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer flex flex-col gap-1 overflow-hidden"
                  >
                    <span className="font-mono-ui text-[10.5px] font-bold text-[var(--ink-secondary)]">{day}</span>
                    <div className="space-y-0.5 overflow-y-auto flex-1">
                      {dayItems.map((it) => (
                        <div
                          key={it.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (it.kind === 'shoot') setActivePage('schedule');
                            else if (it.kind === 'task') setActivePage('vault');
                          }}
                          className="text-[9.5px] font-semibold text-white px-1.5 py-0.5 rounded truncate"
                          style={{ backgroundColor: it.color }}
                          title={it.title}
                        >
                          {it.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5 space-y-3 h-fit max-h-[600px] overflow-y-auto">
          <h3 className="font-display text-2xl flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-[var(--accent-primary)]" /> Agenda ({items.length})
          </h3>
          <div className="space-y-2">
            {items.map((it) => (
              <div key={it.id} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono-ui text-[10px] text-[var(--ink-muted)]">{it.date}</span>
                    <Badge color={it.color}>{it.kind}</Badge>
                  </div>
                  <div className="text-xs font-semibold text-[var(--ink-primary)]">{it.title}</div>
                  {it.sub && <div className="text-[10.5px] text-[var(--ink-muted)] mt-0.5">{it.sub}</div>}
                </div>
                {it.kind === 'event' && (
                  <button onClick={() => deleteCalendarEvent(it.id)} className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Production Milestone">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTitle.trim()) return;
            addCalendarEvent({ title: newTitle.trim(), date: newDate, category: newCat, color: CAT_COLORS[newCat], location: newLoc.trim() });
            setNewTitle(''); setNewLoc('');
            setCreateOpen(false);
          }}
          className="space-y-3"
        >
          <Field label="Event Title"><Input autoFocus value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., Camera Test, Permit Sign-Off" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><Input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} /></Field>
            <Field label="Category">
              <Select className="w-full" value={newCat} onChange={(e) => setNewCat(e.target.value as any)}>
                {Object.keys(CAT_COLORS).map((c) => <option key={c} value={c}>{c.toUpperCase()}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Location"><Input value={newLoc} onChange={(e) => setNewLoc(e.target.value)} /></Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Add Event</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
