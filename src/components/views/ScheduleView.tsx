import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Camera,
  Car,
  Download,
  FileText,
  GripVertical,
  Hospital,
  MapPin,
  Package,
  Plus,
  Printer,
  Sun,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { Actor, CrewMember, PropAsset, Scene, ShootDay } from '../../types/cinecore';
import { computeProjectAnalytics, getSceneCharactersDerived, getScenePropsDerived } from '../../utils/analytics';
import { formatEighths, getSceneEighths } from '../../utils/screenplay';
import { downloadTextFile, exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, EmptyState, Input, PageHeader, Select } from '../common/ui';

function stripClass(scene: Scene): string {
  const isNight = ['NIGHT', 'DUSK', 'EVENING'].includes(scene.timeOfDay);
  const isExt = scene.intExt === 'EXT.';
  if (isExt && isNight) return 'strip-ext-night';
  if (isExt) return 'strip-ext-day';
  if (isNight) return 'strip-int-night';
  return 'strip-int-day';
}

function slugFileToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'cinecore';
}

export function ScheduleView() {
  const project = useActiveProject();
  const { addShootDay, updateShootDay, deleteShootDay, assignSceneToShootDay, showToast } = useCineCoreStore();
  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);

  const [tab, setTab] = useState<'board' | 'callsheet'>('board');
  const [selectedDayId, setSelectedDayId] = useState<string>(project.shootDays[0]?.id || '');
  const [dragSceneId, setDragSceneId] = useState<string | null>(null);
  const [showCrewPicker, setShowCrewPicker] = useState(false);

  const unscheduled = project.scenes.filter((s) => !s.shootDayId);
  const activeDay: ShootDay | undefined =
    project.shootDays.find((d) => d.id === selectedDayId) || project.shootDays[0];

  const callSheetData = useMemo(() => {
    if (!activeDay) return null;
    const sceneIdSet = new Set(activeDay.sceneIds);
    const scenes = activeDay.sceneIds
      .map((id) => project.scenes.find((s) => s.id === id))
      .filter((s): s is Scene => Boolean(s));
    const totalEighths = scenes.reduce((sum, s) => sum + getSceneEighths(s), 0);

    const castIds = new Set<string>();
    const castCharacters = new Map<string, string[]>();
    const propIds = new Set<string>();
    const locationNames: string[] = [];
    const seenLocs = new Set<string>();

    for (const sc of scenes) {
      const loc = project.locations.find((l) => l.id === sc.locationId);
      const locLabel = loc?.name || sc.subLocation;
      if (locLabel && !seenLocs.has(locLabel)) {
        seenLocs.add(locLabel);
        locationNames.push(locLabel);
      }
      for (const cid of getSceneCharactersDerived(sc, project)) {
        const ch = project.characters.find((c) => c.id === cid);
        if (ch?.actorId) {
          castIds.add(ch.actorId);
          const list = castCharacters.get(ch.actorId) || [];
          if (!list.includes(ch.name)) list.push(ch.name);
          castCharacters.set(ch.actorId, list);
        }
      }
      for (const pid of getScenePropsDerived(sc, project)) {
        propIds.add(pid);
      }
    }

    const actors = Array.from(castIds)
      .map((id) => project.actors.find((a) => a.id === id))
      .filter((a): a is Actor => Boolean(a));
    const props = Array.from(propIds)
      .map((id) => project.props.find((p) => p.id === id))
      .filter((p): p is PropAsset => Boolean(p));
    const crew = activeDay.crewCallIds
      .map((id) => project.crew.find((c) => c.id === id))
      .filter((c): c is CrewMember => Boolean(c));
    const dayShots = project.shots.filter((sh) => sceneIdSet.has(sh.sceneId));
    const shotCountByScene = new Map<string, number>();
    for (const sh of dayShots) {
      shotCountByScene.set(sh.sceneId, (shotCountByScene.get(sh.sceneId) || 0) + 1);
    }
    const stuntScenes = scenes.filter((sc) => sc.stuntWarning);
    const conflicts = analytics.warnings.filter((w) => w.id.endsWith(`_${activeDay.id}`));
    const primaryLocation =
      locationNames.join(' · ') || activeDay.basecamp || 'Location TBD';

    return {
      scenes,
      totalEighths,
      actors,
      castCharacters,
      props,
      crew,
      dayShots,
      shotCountByScene,
      stuntScenes,
      conflicts,
      primaryLocation,
    };
  }, [activeDay, project, analytics.warnings]);

  const handleToggleCrewMember = (crewId: string) => {
    if (!activeDay) return;
    const exists = activeDay.crewCallIds.includes(crewId);
    const nextIds = exists
      ? activeDay.crewCallIds.filter((id) => id !== crewId)
      : [...activeDay.crewCallIds, crewId];
    updateShootDay(activeDay.id, { crewCallIds: nextIds });
  };

  const handleDownloadTxt = () => {
    if (!activeDay || !callSheetData) return;
    const lines: string[] = [];
    const rule = '='.repeat(68);
    const subRule = '-'.repeat(68);

    lines.push(rule);
    lines.push(`${project.meta.title.toUpperCase()} — OFFICIAL CALL SHEET`);
    lines.push(`Shoot Day ${activeDay.dayNumber} of ${project.shootDays.length} | ${activeDay.title || 'Principal Photography'}`);
    lines.push(rule);
    lines.push(`Date:            ${activeDay.date || 'TBD'}`);
    lines.push(`General Call:    ${activeDay.generalCallTime || 'TBD'}`);
    lines.push(`Unit / Status:   ${activeDay.unit || 'Main Unit'} (${activeDay.status.toUpperCase()})`);
    lines.push(`Director:        ${project.meta.director || '—'}`);
    lines.push(`Producer:        ${project.meta.producer || '—'}`);
    lines.push(`Location:        ${callSheetData.primaryLocation}`);
    lines.push(`Weather / Light: ${activeDay.weatherNote || 'Clear skies'} | Sunrise ${activeDay.sunrise || '—'} · Sunset ${activeDay.sunset || '—'}`);
    lines.push(`Basecamp:        ${activeDay.basecamp || 'TBD'}`);
    lines.push(`Parking:         ${activeDay.parkingNote || 'Standard crew parking'}`);
    lines.push(`Nearest Hospital:${activeDay.hospital ? ` ${activeDay.hospital}` : ' Confirm before roll'}`);
    lines.push('');
    lines.push(
      `SUMMARY: ${callSheetData.actors.length} Cast | ${callSheetData.crew.length} Crew | ${callSheetData.props.length} Props | ${callSheetData.dayShots.length} Shots | ${formatEighths(callSheetData.totalEighths)} Pages (${callSheetData.scenes.length} Scenes)`
    );
    lines.push('');

    lines.push('SCENE SCHEDULE');
    lines.push(subRule);
    if (callSheetData.scenes.length === 0) {
      lines.push('(No scenes scheduled for this shoot day yet.)');
    } else {
      for (const sc of callSheetData.scenes) {
        const loc = project.locations.find((l) => l.id === sc.locationId);
        const shots = callSheetData.shotCountByScene.get(sc.id) || 0;
        const castCnt = getSceneCharactersDerived(sc, project).length;
        lines.push(
          `SC ${sc.number.padEnd(4)} | ${sc.intExt} ${loc?.name || sc.subLocation} — ${sc.timeOfDay} | ${formatEighths(getSceneEighths(sc))} pgs | ${castCnt} cast | ${shots} shots`
        );
        if (sc.synopsis || sc.title) {
          lines.push(`         ${sc.synopsis || sc.title}`);
        }
        if (sc.stuntWarning) {
          lines.push('         [!] STUNT / SAFETY WARNING');
        }
      }
    }
    lines.push('');

    lines.push(`CAST CALLED (${callSheetData.actors.length})`);
    lines.push(subRule);
    if (callSheetData.actors.length === 0) {
      lines.push('(No cast assigned to scheduled scenes.)');
    } else {
      for (const actor of callSheetData.actors) {
        const chars = (callSheetData.castCharacters.get(actor.id) || []).join(', ');
        const call = activeDay.castCallTimes[actor.id] || activeDay.generalCallTime || 'TBD';
        lines.push(`${call.padEnd(8)} | ${actor.name}${chars ? ` as ${chars}` : ''}${actor.phone ? ` | ${actor.phone}` : ''}`);
      }
    }
    lines.push('');

    lines.push(`CREW CALLED (${callSheetData.crew.length})`);
    lines.push(subRule);
    if (callSheetData.crew.length === 0) {
      lines.push('(No crew members assigned to this day.)');
    } else {
      for (const member of callSheetData.crew) {
        lines.push(
          `${member.department.padEnd(16)} | ${member.role.padEnd(20)} | ${member.name}${member.phone ? ` | ${member.phone}` : ''}`
        );
      }
    }
    lines.push('');

    lines.push(`PROPS & ASSETS (${callSheetData.props.length})`);
    lines.push(subRule);
    if (callSheetData.props.length === 0) {
      lines.push('(No props linked.)');
    } else {
      lines.push(callSheetData.props.map((p) => `${p.code} ${p.name}`).join(', '));
    }

    if (activeDay.specialNotes || callSheetData.stuntScenes.length > 0 || callSheetData.conflicts.length > 0) {
      lines.push('');
      lines.push('SAFETY & UNIT NOTES');
      lines.push(subRule);
      if (activeDay.specialNotes) lines.push(activeDay.specialNotes);
      for (const s of callSheetData.stuntScenes) {
        lines.push(`- Stunt warning on SC ${s.number}: ${s.title}`);
      }
      for (const c of callSheetData.conflicts) {
        lines.push(`- Conflict: ${c.message}`);
      }
    }

    const fileName = `${slugFileToken(project.meta.title)}_day_${activeDay.dayNumber}_callsheet.txt`;
    downloadTextFile(fileName, lines.join('\n'));
    showToast(`Downloaded ${fileName}`, 'success');
  };

  const handleDownloadCsv = () => {
    if (!activeDay || !callSheetData) return;
    const headers = ['Section', 'Code/Time', 'Item/Name', 'Details', 'Dept/Status', 'Pages/Shots/Contact'];
    const rows: Array<Array<string | number>> = [
      ['HEADER', `Day ${activeDay.dayNumber}/${project.shootDays.length}`, project.meta.title, callSheetData.primaryLocation, activeDay.unit, `${activeDay.date || 'TBD'} | Call ${activeDay.generalCallTime}`],
      ['LOGISTICS', 'Weather', activeDay.weatherNote || 'Clear skies', `Sunrise ${activeDay.sunrise || '—'} / Sunset ${activeDay.sunset || '—'}`, 'Parking', activeDay.parkingNote || 'TBD'],
      ['LOGISTICS', 'Basecamp', activeDay.basecamp || 'TBD', 'Emergency Hospital', activeDay.hospital || 'TBD', activeDay.specialNotes || ''],
      ['SUMMARY', 'Counts', `Cast: ${callSheetData.actors.length}`, `Crew: ${callSheetData.crew.length}`, `Props: ${callSheetData.props.length}`, `Shots: ${callSheetData.dayShots.length} | ${formatEighths(callSheetData.totalEighths)} pgs`],
    ];

    for (const sc of callSheetData.scenes) {
      const loc = project.locations.find((l) => l.id === sc.locationId);
      const shots = callSheetData.shotCountByScene.get(sc.id) || 0;
      const castCnt = getSceneCharactersDerived(sc, project).length;
      rows.push([
        'SCENE',
        `SC ${sc.number}`,
        `${sc.intExt} ${loc?.name || sc.subLocation} — ${sc.timeOfDay}`,
        sc.synopsis || sc.title,
        `${castCnt} cast`,
        `${formatEighths(getSceneEighths(sc))} pgs | ${shots} shots`,
      ]);
    }
    for (const actor of callSheetData.actors) {
      const chars = (callSheetData.castCharacters.get(actor.id) || []).join(', ');
      rows.push([
        'CAST',
        activeDay.castCallTimes[actor.id] || activeDay.generalCallTime || 'TBD',
        actor.name,
        chars || 'Principal',
        actor.status,
        actor.phone || actor.email || '',
      ]);
    }
    for (const member of callSheetData.crew) {
      rows.push([
        'CREW',
        activeDay.generalCallTime || 'TBD',
        member.name,
        member.role,
        member.department,
        member.phone || member.email || '',
      ]);
    }
    for (const pr of callSheetData.props) {
      rows.push([
        'PROP',
        pr.code,
        pr.name,
        pr.description || pr.category,
        pr.status,
        pr.ownerDept || '',
      ]);
    }

    const fileName = `${slugFileToken(project.meta.title)}_day_${activeDay.dayNumber}_callsheet.csv`;
    exportToCsv(fileName, headers, rows);
    showToast(`Downloaded ${fileName}`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <div className="no-print">
        <PageHeader
          eyebrow="Production Scheduling"
          title="Stripboard & Call Sheets"
          subtitle="Industry color-coded scene strips (INT DAY white · EXT DAY yellow · INT NIGHT blue · EXT NIGHT green). Drag scenes across Shoot Days and export print-ready Call Sheets."
          actions={
            <>
              <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1">
                <button
                  onClick={() => setTab('board')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === 'board' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  Stripboard
                </button>
                <button
                  onClick={() => setTab('callsheet')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === 'callsheet' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'
                  }`}
                >
                  Call Sheet
                </button>
              </div>
              <Button
                variant="primary"
                onClick={() => {
                  const id = addShootDay();
                  setSelectedDayId(id);
                }}
              >
                <Plus className="w-4 h-4" /> Add Shoot Day
              </Button>
            </>
          }
        />
      </div>

      {tab === 'board' && (
        <div className="space-y-5">
          {/* Unscheduled Boneyard */}
          <Card
            className="p-4 space-y-3 border-dashed"
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragSceneId) assignSceneToShootDay(dragSceneId, null);
              setDragSceneId(null);
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-ui text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Unscheduled Boneyard ({unscheduled.length} scenes) — drag onto any shoot day
              </span>
            </div>
            {unscheduled.length === 0 ? (
              <div className="text-xs text-[var(--accent-sage)] font-medium">
                Every screenplay scene is scheduled!
              </div>
            ) : (
              <div className="space-y-1.5">
                {unscheduled.map((sc) => (
                  <div
                    key={sc.id}
                    draggable
                    onDragStart={() => setDragSceneId(sc.id)}
                    className={`${stripClass(sc)} rounded-lg px-3 py-2 flex items-center justify-between gap-3 cursor-grab text-xs font-medium shadow-xs`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 opacity-50 shrink-0" />
                      <span className="font-mono-ui font-bold">SC {sc.number}</span>
                      <span className="truncate font-semibold">{sc.title}</span>
                      <span className="opacity-70 text-[11px] truncate hidden sm:inline">
                        {sc.intExt} {sc.subLocation} — {sc.timeOfDay}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-ui text-[10px]">{formatEighths(getSceneEighths(sc))}p</span>
                      <Select
                        className="text-[10px] py-0.5 px-1 bg-white/80 text-black border-black/20"
                        value=""
                        onChange={(e) => {
                          if (e.target.value) assignSceneToShootDay(sc.id, e.target.value);
                        }}
                      >
                        <option value="">Move to…</option>
                        {project.shootDays.map((d) => (
                          <option key={d.id} value={d.id}>Day {d.dayNumber}</option>
                        ))}
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Shoot Day Columns */}
          <div className="space-y-4">
            {project.shootDays.map((day) => {
              const dayScenes = day.sceneIds
                .map((id) => project.scenes.find((s) => s.id === id))
                .filter((s): s is Scene => Boolean(s));
              const dayEighths = dayScenes.reduce((s, sc) => s + getSceneEighths(sc), 0);
              const dayConflicts = analytics.warnings.filter((w) => w.id.endsWith(`_${day.id}`));

              return (
                <Card
                  key={day.id}
                  className="p-4 space-y-3"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragSceneId) assignSceneToShootDay(dragSceneId, day.id);
                    setDragSceneId(null);
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--ink-primary)] text-[var(--ink-inverse)] font-mono-ui text-xs font-bold">
                        <CalendarDays className="w-3.5 h-3.5" /> DAY {day.dayNumber}
                      </span>
                      <Input
                        value={day.title}
                        onChange={(e) => updateShootDay(day.id, { title: e.target.value })}
                        className="py-1 text-xs font-semibold w-56"
                      />
                      <Input
                        type="date"
                        value={day.date}
                        onChange={(e) => updateShootDay(day.id, { date: e.target.value })}
                        className="py-1 text-xs w-36"
                      />
                      <Badge tone="teal">{formatEighths(dayEighths)} pgs</Badge>
                      <Badge tone="neutral">{dayScenes.length} sc</Badge>
                      {dayConflicts.length > 0 && (
                        <Badge tone="danger">
                          <AlertTriangle className="w-3 h-3" /> {dayConflicts.length} conflict
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setSelectedDayId(day.id);
                          setTab('callsheet');
                        }}
                      >
                        <FileText className="w-3.5 h-3.5" /> Call Sheet
                      </Button>
                      <button
                        onClick={() => deleteShootDay(day.id)}
                        aria-label={`Delete Shoot Day ${day.dayNumber}`}
                        className="p-1.5 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {dayConflicts.map((c) => (
                    <div key={c.id} className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400 font-medium flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      {c.message}
                    </div>
                  ))}

                  <div className="space-y-1.5 min-h-[42px]">
                    {dayScenes.length === 0 ? (
                      <div className="text-xs text-[var(--ink-muted)] py-3 text-center border border-dashed border-[var(--border-subtle)] rounded-lg">
                        Drop scenes here to schedule Day {day.dayNumber}
                      </div>
                    ) : (
                      dayScenes.map((sc) => {
                        const loc = project.locations.find((l) => l.id === sc.locationId);
                        const charCount = getSceneCharactersDerived(sc, project).length;
                        return (
                          <div
                            key={sc.id}
                            draggable
                            onDragStart={() => setDragSceneId(sc.id)}
                            className={`${stripClass(sc)} rounded-lg px-3 py-2.5 flex items-center justify-between gap-3 cursor-grab text-xs shadow-xs`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <GripVertical className="w-3.5 h-3.5 opacity-50 shrink-0" />
                              <span className="font-mono-ui font-bold">SC {sc.number}</span>
                              <span className="font-bold truncate">{sc.title}</span>
                              <span className="opacity-75 text-[11px] truncate hidden md:inline">
                                {sc.intExt} {loc?.scriptName || sc.subLocation} — {sc.timeOfDay}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0 font-mono-ui text-[10px]">
                              <span>{charCount} cast</span>
                              <span className="font-bold">{formatEighths(getSceneEighths(sc))}p</span>
                              <button
                                onClick={() => assignSceneToShootDay(sc.id, null)}
                                className="opacity-60 hover:opacity-100 cursor-pointer underline"
                              >
                                unassign
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'callsheet' && (!activeDay || !callSheetData) && (
        <EmptyState
          icon={<CalendarDays className="w-6 h-6" />}
          title="No shoot days scheduled yet"
          description="Create your first Shoot Day to generate a print-ready Call Sheet with cast/crew counts, logistics, and CSV/TXT exports."
          action={
            <Button
              variant="primary"
              onClick={() => {
                const id = addShootDay();
                setSelectedDayId(id);
              }}
            >
              <Plus className="w-4 h-4" /> Add Shoot Day 1
            </Button>
          }
        />
      )}

      {tab === 'callsheet' && activeDay && callSheetData && (
        <div className="space-y-4">
          {/* Shoot-day Selector & Export Controls */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={activeDay.id}
                onChange={(e) => setSelectedDayId(e.target.value)}
                className="text-xs font-semibold"
                aria-label="Select shoot day"
              >
                {project.shootDays.map((d) => (
                  <option key={d.id} value={d.id}>
                    Day {d.dayNumber} · {d.date || 'Date TBD'} — {d.title || 'Untitled'}
                  </option>
                ))}
              </Select>
              <div className="hidden lg:flex flex-wrap gap-1.5">
                {project.shootDays.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDayId(d.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border transition-colors ${
                      d.id === activeDay.id
                        ? 'bg-[var(--accent-primary)] text-white border-transparent'
                        : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    Day {d.dayNumber}
                  </button>
                ))}
              </div>
              <Select
                value={activeDay.status}
                onChange={(e) => updateShootDay(activeDay.id, { status: e.target.value as ShootDay['status'] })}
                className="text-[11px] font-mono-ui uppercase"
                aria-label="Shoot day status"
              >
                <option value="planned">PLANNED</option>
                <option value="published">PUBLISHED</option>
                <option value="shooting">SHOOTING</option>
                <option value="wrapped">WRAPPED</option>
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleDownloadTxt}>
                <Download className="w-3.5 h-3.5" /> .TXT
              </Button>
              <Button variant="secondary" size="sm" onClick={handleDownloadCsv}>
                <Download className="w-3.5 h-3.5" /> .CSV
              </Button>
              <Button variant="primary" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </Button>
            </div>
          </div>

          {/* Print-Ready Call Sheet */}
          <Card className="print-sheet p-6 sm:p-8 space-y-6 bg-[var(--bg-surface)]">
            {/* Production Header Block */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-5 border-b-2 border-[var(--ink-primary)] pb-5">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-ui text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                    Official Production Call Sheet
                  </span>
                  <Badge tone={activeDay.status === 'published' || activeDay.status === 'shooting' ? 'sage' : activeDay.status === 'wrapped' ? 'teal' : 'neutral'}>
                    {activeDay.status.toUpperCase()}
                  </Badge>
                </div>
                <h2 className="font-display text-4xl text-[var(--ink-primary)] leading-tight">
                  {project.meta.title}
                </h2>
                <div className="text-xs text-[var(--ink-secondary)] flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>Director: <strong>{project.meta.director || '—'}</strong></span>
                  <span>Producer: <strong>{project.meta.producer || '—'}</strong></span>
                  <span>
                    Unit:{' '}
                    <input
                      value={activeDay.unit}
                      onChange={(e) => updateShootDay(activeDay.id, { unit: e.target.value })}
                      placeholder="Main Unit"
                      className="no-print inline-block w-28 bg-[var(--bg-subtle)]/70 rounded px-1.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)] border border-transparent focus:border-[var(--accent-primary)] focus:outline-none"
                    />
                    <strong className="hidden print:inline">{activeDay.unit || 'Main Unit'}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--ink-primary)] pt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span className="font-semibold">{callSheetData.primaryLocation}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-1 gap-2 md:text-right font-mono-ui shrink-0">
                <div className="md:border-b md:border-[var(--border-subtle)] md:pb-2">
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Shoot Day
                  </div>
                  <div className="text-lg font-bold text-[var(--ink-primary)]">
                    Day {activeDay.dayNumber} <span className="text-xs font-normal text-[var(--ink-muted)]">of {project.shootDays.length}</span>
                  </div>
                  <input
                    type="date"
                    value={activeDay.date}
                    onChange={(e) => updateShootDay(activeDay.id, { date: e.target.value })}
                    className="no-print mt-1 bg-[var(--bg-subtle)]/80 border border-[var(--border-subtle)] rounded px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                    aria-label="Shoot date"
                  />
                  <div className="hidden print:block text-xs text-[var(--ink-secondary)]">
                    {activeDay.date || 'Date TBD'}
                  </div>
                </div>
                <div>
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--ink-muted)]">
                    General Crew Call
                  </div>
                  <input
                    value={activeDay.generalCallTime}
                    onChange={(e) => updateShootDay(activeDay.id, { generalCallTime: e.target.value })}
                    placeholder="06:30"
                    className="no-print mt-0.5 w-28 md:text-right bg-[var(--bg-subtle)]/80 border border-[var(--border-subtle)] rounded px-2 py-0.5 text-2xl font-bold text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
                    aria-label="General call time"
                  />
                  <div className="hidden print:block text-3xl font-bold text-[var(--ink-primary)]">
                    {activeDay.generalCallTime || 'TBD'}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Department Summary Counts */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { label: 'Cast', value: callSheetData.actors.length, sub: 'called', icon: <Users className="w-3.5 h-3.5" />, color: 'var(--accent-primary)' },
                { label: 'Crew', value: callSheetData.crew.length, sub: 'assigned', icon: <UserCheck className="w-3.5 h-3.5" />, color: 'var(--accent-teal)' },
                { label: 'Props', value: callSheetData.props.length, sub: 'linked', icon: <Package className="w-3.5 h-3.5" />, color: 'var(--accent-violet)' },
                { label: 'Shots', value: callSheetData.dayShots.length, sub: 'planned', icon: <Camera className="w-3.5 h-3.5" />, color: 'var(--accent-amber)' },
                { label: 'Total Pages', value: formatEighths(callSheetData.totalEighths), sub: `${callSheetData.scenes.length} scenes`, icon: <FileText className="w-3.5 h-3.5" />, color: 'var(--accent-sage)' },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-mono-ui text-[9px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      {kpi.label}
                    </div>
                    <div className="font-mono-ui text-lg font-bold text-[var(--ink-primary)] leading-tight">
                      {kpi.value}
                    </div>
                    <div className="text-[10px] text-[var(--ink-muted)]">{kpi.sub}</div>
                  </div>
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 no-print"
                    style={{ backgroundColor: `${kpi.color}1f`, color: kpi.color }}
                  >
                    {kpi.icon}
                  </span>
                </div>
              ))}
            </div>

            {/* Inline-Editable Production Logistics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs bg-[var(--bg-subtle)]/55 rounded-xl p-4 border border-[var(--border-subtle)]">
              <div className="space-y-1.5">
                <div className="font-mono-ui text-[9px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1">
                  <Sun className="w-3 h-3" /> Weather & Daylight
                </div>
                <input
                  value={activeDay.weatherNote}
                  onChange={(e) => updateShootDay(activeDay.id, { weatherNote: e.target.value })}
                  placeholder="Clear skies, 22°C"
                  className="no-print w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-2 py-1 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <div className="hidden print:block font-medium">{activeDay.weatherNote || 'Clear skies'}</div>
                <div className="flex items-center gap-1.5 font-mono-ui text-[10px] text-[var(--ink-secondary)]">
                  <span>Rise</span>
                  <input
                    value={activeDay.sunrise}
                    onChange={(e) => updateShootDay(activeDay.id, { sunrise: e.target.value })}
                    placeholder="06:10"
                    className="no-print w-16 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 text-[10px] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <span className="hidden print:inline font-semibold">{activeDay.sunrise || '—'}</span>
                  <span>· Set</span>
                  <input
                    value={activeDay.sunset}
                    onChange={(e) => updateShootDay(activeDay.id, { sunset: e.target.value })}
                    placeholder="18:45"
                    className="no-print w-16 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 text-[10px] focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                  <span className="hidden print:inline font-semibold">{activeDay.sunset || '—'}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono-ui text-[9px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1">
                  <Car className="w-3 h-3" /> Basecamp & Parking
                </div>
                <input
                  value={activeDay.basecamp}
                  onChange={(e) => updateShootDay(activeDay.id, { basecamp: e.target.value })}
                  placeholder="Basecamp address / lot"
                  className="no-print w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-2 py-1 text-xs focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <div className="hidden print:block font-medium">{activeDay.basecamp || 'TBD'}</div>
                <input
                  value={activeDay.parkingNote}
                  onChange={(e) => updateShootDay(activeDay.id, { parkingNote: e.target.value })}
                  placeholder="Crew parking & shuttle notes"
                  className="no-print w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-2 py-1 text-[11px] text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent-primary)]"
                />
                <div className="hidden print:block text-[11px] text-[var(--ink-secondary)]">
                  {activeDay.parkingNote || 'Standard crew parking'}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono-ui text-[9px] font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1">
                  <Hospital className="w-3 h-3 text-red-500" /> Emergency Hospital
                </div>
                <input
                  value={activeDay.hospital}
                  onChange={(e) => updateShootDay(activeDay.id, { hospital: e.target.value })}
                  placeholder="Nearest ER name, address & distance"
                  className="no-print w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-md px-2 py-1 text-xs font-semibold text-red-600 dark:text-red-400 focus:outline-none focus:border-red-500"
                />
                <div className="hidden print:block font-semibold text-red-600">
                  {activeDay.hospital || 'Confirm nearest ER prior to call'}
                </div>
                <div className="text-[10px] text-[var(--ink-muted)]">
                  Report all injuries immediately to 1st AD / Set Medic.
                </div>
              </div>
            </div>

            {/* Conflicts & Stunt Warnings */}
            {(callSheetData.conflicts.length > 0 || callSheetData.stuntScenes.length > 0) && (
              <div className="space-y-1.5">
                {callSheetData.conflicts.map((c) => (
                  <div key={c.id} className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400 font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {c.message}
                  </div>
                ))}
                {callSheetData.stuntScenes.map((sc) => (
                  <div key={sc.id} className="px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Stunt / safety review required for SC {sc.number}: {sc.title}
                  </div>
                ))}
              </div>
            )}

            {/* Scene Schedule Table */}
            <div>
              <h3 className="font-mono-ui text-xs font-bold uppercase tracking-wider mb-2">
                Scene Schedule ({callSheetData.scenes.length} scenes · {formatEighths(callSheetData.totalEighths)} pgs)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse border border-[var(--border-subtle)]">
                  <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px]">
                    <tr>
                      <th className="p-2 border border-[var(--border-subtle)] w-14">SC</th>
                      <th className="p-2 border border-[var(--border-subtle)]">I/E · Location · Time</th>
                      <th className="p-2 border border-[var(--border-subtle)]">Description</th>
                      <th className="p-2 border border-[var(--border-subtle)] text-center w-14">Cast</th>
                      <th className="p-2 border border-[var(--border-subtle)] text-center w-14">Shots</th>
                      <th className="p-2 border border-[var(--border-subtle)] text-right w-20">Pages</th>
                    </tr>
                  </thead>
                  <tbody>
                    {callSheetData.scenes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-4 text-center text-[var(--ink-muted)] italic border border-[var(--border-subtle)]">
                          No scenes assigned to Day {activeDay.dayNumber}. Drag scenes in the Stripboard tab to populate this schedule.
                        </td>
                      </tr>
                    ) : (
                      callSheetData.scenes.map((sc) => {
                        const loc = project.locations.find((l) => l.id === sc.locationId);
                        const castCnt = getSceneCharactersDerived(sc, project).length;
                        const shotCnt = callSheetData.shotCountByScene.get(sc.id) || 0;
                        return (
                          <tr key={sc.id}>
                            <td className="p-2 border border-[var(--border-subtle)] font-mono-ui font-bold">
                              {sc.number}
                            </td>
                            <td className="p-2 border border-[var(--border-subtle)] font-semibold">
                              {sc.intExt} {loc?.name || sc.subLocation} — {sc.timeOfDay}
                            </td>
                            <td className="p-2 border border-[var(--border-subtle)]">
                              {sc.synopsis || sc.title}
                              {sc.stuntWarning && (
                                <span className="ml-2 inline-block font-mono-ui text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                                  Stunt
                                </span>
                              )}
                            </td>
                            <td className="p-2 border border-[var(--border-subtle)] font-mono-ui text-center">
                              {castCnt}
                            </td>
                            <td className="p-2 border border-[var(--border-subtle)] font-mono-ui text-center">
                              {shotCnt}
                            </td>
                            <td className="p-2 border border-[var(--border-subtle)] font-mono-ui text-right font-semibold">
                              {formatEighths(getSceneEighths(sc))}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {callSheetData.scenes.length > 0 && (
                    <tfoot className="bg-[var(--bg-subtle)]/70 font-mono-ui text-[10.5px] font-bold">
                      <tr>
                        <td colSpan={3} className="p-2 border border-[var(--border-subtle)] text-right uppercase tracking-wider">
                          Day Totals
                        </td>
                        <td className="p-2 border border-[var(--border-subtle)] text-center">
                          {callSheetData.actors.length}
                        </td>
                        <td className="p-2 border border-[var(--border-subtle)] text-center">
                          {callSheetData.dayShots.length}
                        </td>
                        <td className="p-2 border border-[var(--border-subtle)] text-right">
                          {formatEighths(callSheetData.totalEighths)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Cast & Crew Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Cast Called */}
              <div>
                <h3 className="font-mono-ui text-xs font-bold uppercase tracking-wider mb-2">
                  Cast Called ({callSheetData.actors.length})
                </h3>
                {callSheetData.actors.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-muted)] italic">
                    No actors linked to characters in today&apos;s scenes.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {callSheetData.actors.map((actor) => {
                      const chars = (callSheetData.castCharacters.get(actor.id) || []).join(', ');
                      const callVal = activeDay.castCallTimes[actor.id] || activeDay.generalCallTime || 'TBD';
                      return (
                        <div key={actor.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border-subtle)] text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--ink-primary)] truncate">
                              {actor.name}
                              {chars && <span className="font-normal text-[var(--ink-secondary)]"> — {chars}</span>}
                            </div>
                            <div className="text-[10px] text-[var(--ink-muted)]">
                              {actor.phone || actor.email || 'No contact info'}
                            </div>
                          </div>
                          <input
                            value={callVal}
                            onChange={(e) =>
                              updateShootDay(activeDay.id, {
                                castCallTimes: { ...activeDay.castCallTimes, [actor.id]: e.target.value },
                              })
                            }
                            aria-label={`Call time for ${actor.name}`}
                            className="no-print w-20 text-right font-mono-ui font-bold bg-[var(--bg-subtle)] rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                          />
                          <span className="hidden print:inline font-mono-ui font-bold">{callVal}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Crew Called */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono-ui text-xs font-bold uppercase tracking-wider">
                    Crew Called ({callSheetData.crew.length})
                  </h3>
                  {project.crew.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCrewPicker((v) => !v)}
                      className="no-print text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      {showCrewPicker ? 'Done' : 'Manage Crew'}
                    </button>
                  )}
                </div>

                {showCrewPicker && (
                  <div className="no-print p-2.5 rounded-lg bg-[var(--bg-subtle)]/70 border border-[var(--border-subtle)] flex flex-wrap gap-1.5">
                    {project.crew.map((member) => {
                      const assigned = activeDay.crewCallIds.includes(member.id);
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => handleToggleCrewMember(member.id)}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium cursor-pointer border transition-colors ${
                            assigned
                              ? 'bg-[var(--accent-primary)] text-white border-transparent'
                              : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {member.name} · {member.role}
                        </button>
                      );
                    })}
                  </div>
                )}

                {callSheetData.crew.length === 0 ? (
                  <div className="px-3 py-4 rounded-lg border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-muted)] italic">
                    {project.crew.length === 0
                      ? 'Add crew members in the Crew view to include them on this Call Sheet.'
                      : 'No crew assigned to this shoot day yet. Click "Manage Crew" above to add them.'}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {callSheetData.crew.map((member) => (
                      <div key={member.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--border-subtle)] text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--ink-primary)] truncate">
                            {member.name}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)] truncate">
                            {member.department} · {member.role}
                          </div>
                        </div>
                        <span className="font-mono-ui text-[10px] text-[var(--ink-secondary)] shrink-0">
                          {member.phone || member.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Props & Special Safety Notes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
              <div>
                <h3 className="font-mono-ui text-xs font-bold uppercase tracking-wider mb-2">
                  Key Props & Assets Needed ({callSheetData.props.length})
                </h3>
                {callSheetData.props.length === 0 ? (
                  <div className="text-xs text-[var(--ink-muted)] italic">
                    No props linked to today&apos;s scenes.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {callSheetData.props.map((pr) => (
                      <Badge key={pr.id} tone="violet">
                        {pr.code} · {pr.name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="font-mono-ui text-xs font-bold uppercase tracking-wider mb-2">
                  Safety & Unit Notes
                </h3>
                <textarea
                  value={activeDay.specialNotes}
                  onChange={(e) => updateShootDay(activeDay.id, { specialNotes: e.target.value })}
                  rows={2}
                  placeholder="Parking restrictions, drone notices, closed-set rules, company moves…"
                  className="no-print w-full rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)]/60 p-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-amber)] resize-y"
                />
                <div className="hidden print:block p-3 rounded-lg border border-neutral-300 text-xs whitespace-pre-wrap">
                  {activeDay.specialNotes || 'Standard safety protocols apply. No special unit notes.'}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
