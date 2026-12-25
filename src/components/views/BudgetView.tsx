import { useMemo, useState } from 'react';
import { DollarSign, Download, Plus, Trash2 } from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { BudgetCategory, BudgetItem } from '../../types/cinecore';
import { computeProjectAnalytics } from '../../utils/analytics';
import { formatMoney } from '../../utils/id';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, Input, PageHeader, ProgressBar, Select, StatCard } from '../common/ui';

const CATEGORIES: BudgetCategory[] = [
  'Above the Line',
  'Cast',
  'Crew',
  'Locations & Permits',
  'Art, Props & Wardrobe',
  'Camera & Lighting',
  'Sound & Music',
  'VFX & Post',
  'Logistics & Catering',
  'Insurance & Legal',
  'Marketing & Festivals',
];

export function BudgetView() {
  const project = useActiveProject();
  const { addBudgetItem, updateBudgetItem, deleteBudgetItem, setBudgetRates, showToast } = useCineCoreStore();
  const a = useMemo(() => computeProjectAnalytics(project), [project]);
  const cur = project.meta.currency;

  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<BudgetCategory>('Camera & Lighting');
  const [newQty, setNewQty] = useState(1);
  const [newUnit, setNewUnit] = useState(500);

  const maxCatEst = Math.max(...a.budget.byCategory.map((c) => c.estimated), 1);

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Financial Control"
        title="Live Production Budget"
        subtitle="Automatically aggregates Cast rates, Crew payroll, Location fees + permits, and Prop costs directly from your databases — layered with custom line items, contingency, and tax."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              exportToCsv(
                'cinecore_budget.csv',
                ['Category', 'Line Item', 'Qty', 'Unit Cost', 'Estimated', 'Actual', 'Status'],
                [
                  ['Cast', 'Auto-linked Cast Payroll', 1, a.budget.autoCastTotal, a.budget.autoCastTotal, 0, 'auto'],
                  ['Crew', 'Auto-linked Crew Payroll', 1, a.budget.autoCrewTotal, a.budget.autoCrewTotal, 0, 'auto'],
                  ['Locations & Permits', 'Auto-linked Location Fees', 1, a.budget.autoLocationsTotal, a.budget.autoLocationsTotal, 0, 'auto'],
                  ['Art, Props & Wardrobe', 'Auto-linked Asset Inventory', 1, a.budget.autoPropsTotal, a.budget.autoPropsTotal, 0, 'auto'],
                  ...project.budgetItems.map((b) => [b.category, b.name, b.quantity, b.unitCost, b.quantity * b.unitCost, b.actualCost, b.status]),
                ]
              );
              showToast('Exported live budget CSV', 'success');
            }}
          >
            <Download className="w-4 h-4" /> Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Grand Total Est." value={formatMoney(a.budget.grandTotalEst, cur)} sub={`Incl. ${project.budgetContingencyPercent}% cont. + ${project.budgetTaxPercent}% tax`} icon={<DollarSign className="w-4 h-4" />} accent="#c84b31" />
        <StatCard label="Auto-Linked Costs" value={formatMoney(a.budget.autoCastTotal + a.budget.autoCrewTotal + a.budget.autoLocationsTotal + a.budget.autoPropsTotal, cur)} sub="Cast · Crew · Locs · Props" accent="#1e656d" />
        <StatCard label="Actual Spent" value={formatMoney(a.budget.totalActual, cur)} sub={`${a.budget.grandTotalEst > 0 ? Math.round((a.budget.totalActual / a.budget.grandTotalEst) * 100) : 0}% of total budget`} accent="#2f7454" />
        <StatCard label="Contingency & Tax" value={formatMoney(a.budget.contingency + a.budget.tax, cur)} sub={`${formatMoney(a.budget.contingency, cur)} + ${formatMoney(a.budget.tax, cur)}`} accent="#c98512" />
      </div>

      {/* Category Distribution + Auto Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-6 space-y-3.5">
          <h2 className="font-display text-2xl">Budget by Category</h2>
          {a.budget.byCategory.map((c) => (
            <div key={c.category} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-semibold">{c.category}</span>
                <span className="font-mono-ui text-[11px]">
                  {formatMoney(c.estimated, cur)}
                  {c.actual > 0 && <span className="text-[var(--accent-sage)] ml-2">(act {formatMoney(c.actual, cur)})</span>}
                </span>
              </div>
              <ProgressBar value={c.estimated} max={maxCatEst} color="var(--accent-primary)" />
            </div>
          ))}
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-4">
          <h2 className="font-display text-2xl">Live Auto-Synced Sources</h2>
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Cast Payroll (rates × shoot days)', val: a.budget.autoCastTotal, tone: 'primary' as const },
              { label: `Crew Payroll (${project.crew.length} crew × ${Math.max(project.shootDays.length, 1)} days)`, val: a.budget.autoCrewTotal, tone: 'teal' as const },
              { label: 'Locations & Permits', val: a.budget.autoLocationsTotal, tone: 'amber' as const },
              { label: 'Props, Wardrobe & Assets', val: a.budget.autoPropsTotal, tone: 'violet' as const },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-subtle)]/70">
                <span className="font-medium">{row.label}</span>
                <Badge tone={row.tone}>{formatMoney(row.val, cur)}</Badge>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-subtle)] text-xs">
            <label className="space-y-1">
              <span className="font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">Contingency %</span>
              <Input
                type="number"
                value={project.budgetContingencyPercent}
                onChange={(e) => setBudgetRates(Number(e.target.value), project.budgetTaxPercent)}
              />
            </label>
            <label className="space-y-1">
              <span className="font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">Tax %</span>
              <Input
                type="number"
                value={project.budgetTaxPercent}
                onChange={(e) => setBudgetRates(project.budgetContingencyPercent, Number(e.target.value))}
              />
            </label>
          </div>
        </Card>
      </div>

      {/* Add Line Item + Custom Table */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">Custom Line Items</h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            addBudgetItem({ name: newName.trim(), category: newCat, quantity: newQty, unitCost: newUnit });
            setNewName('');
          }}
          className="flex flex-wrap gap-2 items-center"
        >
          <Select value={newCat} onChange={(e) => setNewCat(e.target.value as BudgetCategory)} className="text-xs">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Line item description…" className="flex-1 min-w-[200px] text-xs" />
          <Input type="number" value={newQty} onChange={(e) => setNewQty(Number(e.target.value))} className="w-20 text-xs" placeholder="Qty" />
          <Input type="number" value={newUnit} onChange={(e) => setNewUnit(Number(e.target.value))} className="w-28 text-xs" placeholder="Unit $" />
          <Button type="submit" size="sm" variant="primary"><Plus className="w-3.5 h-3.5" /> Add</Button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[var(--bg-subtle)] font-mono-ui text-[10px] uppercase text-[var(--ink-muted)]">
              <tr>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3">Item</th>
                <th className="py-2 px-3">Qty</th>
                <th className="py-2 px-3">Unit Cost</th>
                <th className="py-2 px-3">Estimated</th>
                <th className="py-2 px-3">Actual</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {project.budgetItems.map((item: BudgetItem) => (
                <tr key={item.id}>
                  <td className="py-2 px-3 text-[var(--ink-muted)]">{item.category}</td>
                  <td className="py-2 px-3 font-semibold">{item.name}</td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      value={item.quantity}
                      onChange={(e) => updateBudgetItem(item.id, { quantity: Number(e.target.value) })}
                      className="w-14 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 font-mono-ui"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      value={item.unitCost}
                      onChange={(e) => updateBudgetItem(item.id, { unitCost: Number(e.target.value) })}
                      className="w-24 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 font-mono-ui"
                    />
                  </td>
                  <td className="py-2 px-3 font-mono-ui font-bold">
                    {formatMoney(item.quantity * item.unitCost, cur)}
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      value={item.actualCost}
                      onChange={(e) => updateBudgetItem(item.id, { actualCost: Number(e.target.value) })}
                      className="w-24 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 font-mono-ui"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <Select
                      value={item.status}
                      onChange={(e) => updateBudgetItem(item.id, { status: e.target.value as any })}
                      className="py-0.5 text-[10.5px]"
                    >
                      <option value="estimated">EST</option>
                      <option value="approved">APPR</option>
                      <option value="paid">PAID</option>
                    </Select>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button onClick={() => deleteBudgetItem(item.id)} className="text-[var(--ink-muted)] hover:text-red-500 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
