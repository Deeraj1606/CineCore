import { useMemo, useState } from 'react';
import { Briefcase, Download, Plus, Star, Trash2 } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { CrewDepartment, CrewMember } from '../../types/cinecore';
import { formatMoney } from '../../utils/id';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select } from '../common/ui';

const DEPTS: CrewDepartment[] = [
  'Directing',
  'Production',
  'Camera',
  'Lighting & G&E',
  'Sound',
  'Art & Props',
  'Wardrobe & H&M',
  'Locations',
  'VFX & Post',
  'Stunts',
  'Transport',
];

export function CrewView() {
  const project = useActiveProject();
  const { addCrew, updateCrew, deleteCrew, showToast } = useCineCoreStore();
  const [deptFilter, setDeptFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [dept, setDept] = useState<CrewDepartment>('Camera');
  const [rate, setRate] = useState(500);

  const dailyBurn = project.crew.reduce((s, c) => s + c.dayRate, 0);
  const filtered = useMemo(
    () => project.crew.filter((c) => deptFilter === 'all' || c.department === deptFilter),
    [project.crew, deptFilter]
  );

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Department Roster"
        title="Crew & Departments"
        subtitle={`${project.crew.length} crew members · Daily payroll burn ${formatMoney(dailyBurn, project.meta.currency)}/day · Auto-linked to Shoot Days & Budget.`}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                exportToCsv(
                  'cinecore_crew_list.csv',
                  ['Name', 'Role', 'Department', 'Dept Head', 'Status', 'Day Rate', 'Phone', 'Email', 'Equipment'],
                  project.crew.map((c) => [c.name, c.role, c.department, c.isDeptHead ? 'Yes' : 'No', c.status, c.dayRate, c.phone, c.email, c.equipment])
                );
                showToast('Exported crew list CSV', 'success');
              }}
            >
              <Download className="w-4 h-4" /> Export
            </Button>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Add Crew
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setDeptFilter('all')}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border ${
            deptFilter === 'all'
              ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)] border-transparent'
              : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
          }`}
        >
          All ({project.crew.length})
        </button>
        {DEPTS.map((d) => {
          const cnt = project.crew.filter((c) => c.department === d).length;
          if (cnt === 0) return null;
          return (
            <button
              key={d}
              onClick={() => setDeptFilter(d)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer border ${
                deptFilter === d
                  ? 'bg-[var(--accent-primary)] text-white border-transparent'
                  : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
              }`}
            >
              {d} ({cnt})
            </button>
          );
        })}
      </div>

      {project.crew.length === 0 ? (
        <EmptyState
          icon={<Briefcase className="w-6 h-6" />}
          title="No Crew Listed"
          description="Build your department roster to track day rates, call sheets, and equipment packages."
          action={<Button variant="primary" onClick={() => setCreateOpen(true)}>Add Crew Member</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((cm: CrewMember) => (
            <Card key={cm.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[15px] text-[var(--ink-primary)]">{cm.name}</span>
                    {cm.isDeptHead && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />}
                  </div>
                  <div className="text-xs font-medium text-[var(--accent-primary)]">{cm.role}</div>
                </div>
                <Badge tone={cm.status === 'confirmed' || cm.status === 'on_set' ? 'sage' : cm.status === 'hold' ? 'amber' : 'neutral'}>
                  {cm.status}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px]">
                <Badge tone="teal">{cm.department}</Badge>
                <span className="font-mono-ui text-[var(--ink-secondary)] font-semibold">
                  {formatMoney(cm.dayRate, project.meta.currency)}/day
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <Input
                  value={cm.phone}
                  placeholder="Phone"
                  onChange={(e) => updateCrew(cm.id, { phone: e.target.value })}
                  className="py-1 text-[11.5px]"
                />
                <Input
                  type="number"
                  value={cm.dayRate}
                  onChange={(e) => updateCrew(cm.id, { dayRate: Number(e.target.value) })}
                  className="py-1 text-[11.5px]"
                />
                <Select
                  value={cm.status}
                  onChange={(e) => updateCrew(cm.id, { status: e.target.value as CrewMember['status'] })}
                  className="py-1 text-[11px]"
                >
                  {['contacted', 'hold', 'confirmed', 'on_set', 'wrapped'].map((s) => (
                    <option key={s} value={s}>{s.toUpperCase()}</option>
                  ))}
                </Select>
                <Input
                  value={cm.equipment}
                  placeholder="Gear / Kit"
                  onChange={(e) => updateCrew(cm.id, { equipment: e.target.value })}
                  className="col-span-2 py-1 text-[11.5px]"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-[11px]">
                <label className="flex items-center gap-1.5 text-[var(--ink-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cm.isDeptHead}
                    onChange={(e) => updateCrew(cm.id, { isDeptHead: e.target.checked })}
                    className="accent-[var(--accent-primary)]"
                  />
                  Dept Head
                </label>
                <button
                  onClick={() => deleteCrew(cm.id)}
                  className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Crew Member">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            addCrew({ name: name.trim(), role: role.trim() || 'Assistant', department: dept, dayRate: rate });
            setName('');
            setRole('');
            setCreateOpen(false);
          }}
          className="space-y-3.5"
        >
          <Field label="Full Name">
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role / Title">
              <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g., Focus Puller" />
            </Field>
            <Field label="Department">
              <Select className="w-full" value={dept} onChange={(e) => setDept(e.target.value as CrewDepartment)}>
                {DEPTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Day Rate">
            <Input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Add Crew</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
