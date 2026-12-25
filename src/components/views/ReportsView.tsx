import { useMemo, useState } from 'react';
import { ClipboardList, Download, Printer } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { computeProjectAnalytics, getSceneCharactersDerived, getScenePropsDerived } from '../../utils/analytics';
import { formatMoney } from '../../utils/id';
import { formatEighths, getSceneEighths } from '../../utils/screenplay';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, PageHeader } from '../common/ui';

type ReportTab = 'dood' | 'elements' | 'locations' | 'scenes' | 'budget';

export function ReportsView() {
  const project = useActiveProject();
  const { showToast } = useCineCoreStore();
  const analytics = useMemo(() => computeProjectAnalytics(project), [project]);
  const [tab, setTab] = useState<ReportTab>('dood');
  const [reportDate] = useState(() => new Date().toLocaleDateString());

  // Compute Day Out of Days (DOOD) matrix: Actor/Character vs Shoot Days
  const doodRows = useMemo(() => {
    const days = [...project.shootDays].sort((a, b) => a.dayNumber - b.dayNumber);
    return project.characters.map((ch) => {
      const actor = project.actors.find((a) => a.id === ch.actorId);
      const dayFlags = days.map((day) =>
        day.sceneIds.some((sid) => {
          const sc = project.scenes.find((s) => s.id === sid);
          return sc ? getSceneCharactersDerived(sc, project).includes(ch.id) : false;
        })
      );
      const firstWork = dayFlags.indexOf(true);
      const lastWork = dayFlags.lastIndexOf(true);
      const cells = dayFlags.map((works, idx) => {
        if (firstWork === -1) return '';
        if (works) {
          if (idx === firstWork && idx === lastWork) return 'SWF';
          if (idx === firstWork) return 'SW';
          if (idx === lastWork) return 'WF';
          return 'W';
        }
        if (idx > firstWork && idx < lastWork) return 'H';
        return '';
      });
      const workDays = dayFlags.filter(Boolean).length;
      const holdDays = cells.filter((c) => c === 'H').length;
      return { ch, actor, cells, workDays, holdDays };
    });
  }, [project]);

  const codeStyle: Record<string, string> = {
    SW: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    W: 'bg-sky-500/20 text-sky-400 border-sky-500/30',
    WF: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    SWF: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
    H: 'bg-white/10 text-[var(--ink-muted)] border-[var(--border-subtle)]',
  };

  const handleCsv = () => {
    if (tab === 'dood') {
      const headers = ['Character', 'Actor', ...project.shootDays.map((d) => `Day ${d.dayNumber}`), 'Work Days', 'Hold Days'];
      exportToCsv('cinecore_dood_report.csv', headers, doodRows.map((r) => [r.ch.name, r.actor?.name || '', ...r.cells, r.workDays, r.holdDays]));
    } else if (tab === 'elements') {
      exportToCsv('cinecore_elements_report.csv', ['Code', 'Name', 'Category', 'Status', 'Qty', 'Scenes', 'Est Cost'], project.props.map((p) => [p.code, p.name, p.category, p.status, p.quantity, p.linkedSceneIds.length, p.costEstimate]));
    } else if (tab === 'locations') {
      exportToCsv('cinecore_locations_report.csv', ['Location', 'Scenes', 'Pages', 'Shoot Days', 'Permit', 'Est Fee'], analytics.locationStats.map((l) => [l.name, l.sceneCount, formatEighths(l.totalEighths), l.shootDayCount, l.permitStatus, l.estimatedFee]));
    } else if (tab === 'scenes') {
      exportToCsv('cinecore_scenes_report.csv', ['SC', 'Act', 'Title', 'I/E', 'Time', 'Pages', 'Status', 'Cast', 'Props'], project.scenes.map((s) => [s.number, s.act, s.title, s.intExt, s.timeOfDay, formatEighths(getSceneEighths(s)), s.status, getSceneCharactersDerived(s, project).length, getScenePropsDerived(s, project).length]));
    } else {
      exportToCsv('cinecore_budget_report.csv', ['Category', 'Estimated', 'Actual'], analytics.budget.byCategory.map((b) => [b.category, b.estimated, b.actual]));
    }
    showToast(`Exported ${tab.toUpperCase()} report CSV`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <div className="no-print">
        <PageHeader
          eyebrow="Breakdown · Industry Reports"
          title="Production Reports"
          subtitle="Generate Hollywood-standard Day Out of Days (DOOD), Element Summaries, Location Sheets, Scene Breakdowns, and Budget Variance reports."
          actions={
            <>
              <Button variant="secondary" onClick={handleCsv}>
                <Download className="w-4 h-4" /> Export CSV
              </Button>
              <Button variant="primary" onClick={() => window.print()}>
                <Printer className="w-4 h-4" /> Print Report PDF
              </Button>
            </>
          }
        />
      </div>

      {/* Report Selector Tabs */}
      <div className="no-print inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl apple-glass border border-[var(--border-subtle)]">
        {(
          [
            ['dood', 'Day Out of Days (DOOD)'],
            ['elements', 'Elements Summary'],
            ['locations', 'Locations Summary'],
            ['scenes', 'Scene List Report'],
            ['budget', 'Budget Variance'],
          ] as Array<[ReportTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              tab === id
                ? 'accent-gradient-bg text-white shadow-xs'
                : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="p-6 print-sheet space-y-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <div className="font-mono-ui text-[10px] uppercase tracking-[0.16em] text-[var(--accent-primary)]">
              {project.meta.title} · Official Report
            </div>
            <h2 className="font-display text-2xl flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[var(--accent-teal)]" />
              {tab === 'dood' && 'Cast Day Out of Days (DOOD)'}
              {tab === 'elements' && 'Production Elements Summary'}
              {tab === 'locations' && 'Locations & Permit Report'}
              {tab === 'scenes' && 'Master Scene List Report'}
              {tab === 'budget' && 'Budget Variance Summary'}
            </h2>
          </div>
          <span className="font-mono-ui text-[11px] text-[var(--ink-muted)]">
            {reportDate}
          </span>
        </div>

        {tab === 'dood' && (
          <div className="space-y-4 overflow-x-auto">
            <div className="flex flex-wrap gap-2 text-[10.5px] font-mono-ui">
              <span className="px-2 py-0.5 rounded border bg-emerald-500/20 text-emerald-400 border-emerald-500/30">SW = Start Work</span>
              <span className="px-2 py-0.5 rounded border bg-sky-500/20 text-sky-400 border-sky-500/30">W = Work</span>
              <span className="px-2 py-0.5 rounded border bg-amber-500/20 text-amber-400 border-amber-500/30">WF = Work Finish</span>
              <span className="px-2 py-0.5 rounded border bg-violet-500/20 text-violet-400 border-violet-500/30">SWF = Single Day</span>
              <span className="px-2 py-0.5 rounded border bg-white/10 text-[var(--ink-muted)] border-[var(--border-subtle)]">H = Hold</span>
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="p-2.5">Character</th>
                  <th className="p-2.5">Actor</th>
                  {project.shootDays.map((d) => (
                    <th key={d.id} className="p-2.5 text-center">
                      D{d.dayNumber}
                      <div className="text-[8.5px] opacity-70">{d.date || ''}</div>
                    </th>
                  ))}
                  <th className="p-2.5 text-center">Work</th>
                  <th className="p-2.5 text-center">Hold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {doodRows.map((row) => (
                  <tr key={row.ch.id}>
                    <td className="p-2.5 font-bold">{row.ch.name}</td>
                    <td className="p-2.5 text-[var(--ink-secondary)]">{row.actor?.name || '—'}</td>
                    {row.cells.map((code, idx) => (
                      <td key={idx} className="p-2 text-center">
                        {code ? (
                          <span className={`inline-block min-w-[34px] px-1.5 py-0.5 rounded border font-mono-ui text-[10px] font-bold ${codeStyle[code]}`}>
                            {code}
                          </span>
                        ) : (
                          <span className="text-[var(--ink-muted)] opacity-30">·</span>
                        )}
                      </td>
                    ))}
                    <td className="p-2.5 text-center font-mono-ui font-bold text-[var(--accent-sage)]">{row.workDays}</td>
                    <td className="p-2.5 text-center font-mono-ui text-[var(--ink-muted)]">{row.holdDays}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'elements' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="p-2.5">Code</th>
                  <th className="p-2.5">Element</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-center">Qty</th>
                  <th className="p-2.5 text-center">Scenes</th>
                  <th className="p-2.5 text-right">Est. Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {project.props.map((p) => (
                  <tr key={p.id}>
                    <td className="p-2.5 font-mono-ui text-[var(--ink-muted)]">{p.code}</td>
                    <td className="p-2.5 font-semibold">{p.name}</td>
                    <td className="p-2.5 uppercase text-[10px] font-mono-ui">{p.category}</td>
                    <td className="p-2.5"><Badge tone="teal">{p.status}</Badge></td>
                    <td className="p-2.5 text-center font-mono-ui">{p.quantity}</td>
                    <td className="p-2.5 text-center font-mono-ui">{p.linkedSceneIds.length}</td>
                    <td className="p-2.5 text-right font-mono-ui font-bold">{formatMoney(p.costEstimate, project.meta.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'locations' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="p-2.5">Location</th>
                  <th className="p-2.5 text-center">Scenes</th>
                  <th className="p-2.5 text-center">Pages</th>
                  <th className="p-2.5 text-center">Shoot Days</th>
                  <th className="p-2.5">Permit</th>
                  <th className="p-2.5 text-right">Est. Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {analytics.locationStats.map((l) => (
                  <tr key={l.locationId}>
                    <td className="p-2.5 font-semibold">{l.name}</td>
                    <td className="p-2.5 text-center font-mono-ui">{l.sceneCount}</td>
                    <td className="p-2.5 text-center font-mono-ui">{formatEighths(l.totalEighths)}</td>
                    <td className="p-2.5 text-center font-mono-ui">{l.shootDayCount}</td>
                    <td className="p-2.5"><Badge tone={l.permitStatus === 'locked' || l.permitStatus === 'approved' ? 'sage' : 'amber'}>{l.permitStatus}</Badge></td>
                    <td className="p-2.5 text-right font-mono-ui font-bold">{formatMoney(l.estimatedFee, project.meta.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'scenes' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="p-2.5">SC</th>
                  <th className="p-2.5">Title</th>
                  <th className="p-2.5">I/E · Time</th>
                  <th className="p-2.5 text-center">Act</th>
                  <th className="p-2.5 text-center">Pages</th>
                  <th className="p-2.5 text-center">Cast</th>
                  <th className="p-2.5 text-center">Props</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {project.scenes.map((s) => (
                  <tr key={s.id}>
                    <td className="p-2.5 font-mono-ui font-bold">{s.number}</td>
                    <td className="p-2.5 font-semibold">{s.title}</td>
                    <td className="p-2.5 font-mono-ui text-[11px]">{s.intExt} · {s.timeOfDay}</td>
                    <td className="p-2.5 text-center font-mono-ui">{s.act}</td>
                    <td className="p-2.5 text-center font-mono-ui">{formatEighths(getSceneEighths(s))}</td>
                    <td className="p-2.5 text-center font-mono-ui">{getSceneCharactersDerived(s, project).length}</td>
                    <td className="p-2.5 text-center font-mono-ui">{getScenePropsDerived(s, project).length}</td>
                    <td className="p-2.5"><Badge tone="neutral">{s.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'budget' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5 text-right">Estimated</th>
                  <th className="p-2.5 text-right">Actual</th>
                  <th className="p-2.5 text-right">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {analytics.budget.byCategory.map((c) => (
                  <tr key={c.category}>
                    <td className="p-2.5 font-semibold">{c.category}</td>
                    <td className="p-2.5 text-right font-mono-ui">{formatMoney(c.estimated, project.meta.currency)}</td>
                    <td className="p-2.5 text-right font-mono-ui text-[var(--accent-sage)]">{formatMoney(c.actual, project.meta.currency)}</td>
                    <td className="p-2.5 text-right font-mono-ui font-bold">{formatMoney(c.estimated - c.actual, project.meta.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[var(--bg-subtle)] font-mono-ui font-bold">
                <tr>
                  <td className="p-2.5">GRAND TOTAL (incl. contingency &amp; tax)</td>
                  <td className="p-2.5 text-right">{formatMoney(analytics.budget.grandTotalEst, project.meta.currency)}</td>
                  <td className="p-2.5 text-right text-[var(--accent-sage)]">{formatMoney(analytics.budget.totalActual, project.meta.currency)}</td>
                  <td className="p-2.5 text-right">{formatMoney(analytics.budget.grandTotalEst - analytics.budget.totalActual, project.meta.currency)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
