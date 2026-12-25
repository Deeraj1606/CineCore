import { useEffect, useMemo, useState } from 'react';
import { Download, Mail, Phone, Plus, Search, ShieldAlert, Trash2 } from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { ROLE_META } from '../../utils/rbac';
import { ProjectContact } from '../../types/cinecore';
import { exportToCsv } from '../../utils/storage';
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select } from '../common/ui';

interface UnifiedContact {
  key: string;
  source: 'Cast' | 'Crew' | 'Location Owner' | 'External';
  id: string;
  name: string;
  role: string;
  company: string;
  email: string;
  phone: string;
  emergency?: boolean;
  notes?: string;
}

export function ContactsView() {
  const project = useActiveProject();
  const { addContact, deleteContact, showToast } = useCineCoreStore();
  const directoryContacts = useAccessStore((s) => s.contacts);
  const loadContacts = useAccessStore((s) => s.loadContacts);
  const contactsAllowed = useAccessStore((s) => s.activePermissions.contactsAccess);

  useEffect(() => {
    if (contactsAllowed) void loadContacts(project.id);
  }, [contactsAllowed, loadContacts, project.id]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');
  const [cat, setCat] = useState<ProjectContact['category']>('Vendor');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emergency, setEmergency] = useState(false);

  const unified = useMemo<UnifiedContact[]>(() => {
    const rows: UnifiedContact[] = [];
    for (const a of project.actors) {
      rows.push({ key: `a_${a.id}`, source: 'Cast', id: a.id, name: a.name, role: `Actor (${a.status})`, company: a.agent || 'Direct', email: a.email, phone: a.phone, notes: a.locationCity });
    }
    for (const c of project.crew) {
      rows.push({ key: `c_${c.id}`, source: 'Crew', id: c.id, name: c.name, role: c.role, company: c.department, email: c.email, phone: c.phone, notes: c.equipment });
    }
    for (const l of project.locations) {
      if (l.ownerName || l.ownerPhone || l.ownerEmail) {
        rows.push({ key: `l_${l.id}`, source: 'Location Owner', id: l.id, name: l.ownerName || l.name, role: 'Site Contact', company: l.name, email: l.ownerEmail, phone: l.ownerPhone });
      }
    }
    for (const ct of project.contacts || []) {
      rows.push({ key: `e_${ct.id}`, source: 'External', id: ct.id, name: ct.name, role: ct.role || ct.category, company: ct.company || ct.category, email: ct.email, phone: ct.phone, emergency: ct.emergency, notes: ct.notes });
    }
    if (contactsAllowed) {
      for (const dc of directoryContacts) {
        if (!rows.some((r) => dc.email && r.email && r.email.toLowerCase() === dc.email.toLowerCase())) {
          rows.push({
            key: `dir_${dc.uid}`,
            source: 'Crew',
            id: dc.uid,
            name: dc.displayName,
            role: `${ROLE_META[dc.role]?.label || dc.role}${dc.specialty ? ` · ${dc.specialty}` : ''}`,
            company: dc.studioName || dc.city || 'CineCore Network',
            email: dc.email,
            phone: dc.phone,
          });
        }
      }
    }
    return rows;
  }, [project, contactsAllowed, directoryContacts]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return unified.filter((r) => {
      if (filter === 'Emergency' && !r.emergency) return false;
      if (filter !== 'all' && filter !== 'Emergency' && r.source !== filter) return false;
      if (!q) return true;
      return `${r.name} ${r.role} ${r.company} ${r.email} ${r.phone}`.toLowerCase().includes(q);
    });
  }, [unified, search, filter]);

  const sourceColor: Record<UnifiedContact['source'], string> = {
    Cast: '#e11d74',
    Crew: '#0091b2',
    'Location Owner': '#24a148',
    External: '#7c3aed',
  };

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-7 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Plan · Directory"
        title="Project Contacts"
        subtitle={`Unified directory automatically pulling ${unified.length} contacts from Cast, Crew, Location Owners, Vendors, and Emergency Safety desks.`}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                exportToCsv('cinecore_project_contacts.csv', ['Source', 'Name', 'Role', 'Company/Dept', 'Phone', 'Email', 'Emergency'], filtered.map((r) => [r.source, r.name, r.role, r.company, r.phone, r.email, r.emergency ? 'Yes' : 'No']));
                showToast(`Exported ${filtered.length} contacts`, 'success');
              }}
            >
              <Download className="w-4 h-4" /> Export CSV
            </Button>
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" /> Add Contact
            </Button>
          </>
        }
      />

      <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search people, vendors, phones, emails…"
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
        {['all', 'Cast', 'Crew', 'Location Owner', 'External', 'Emergency'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-all ${
              filter === f
                ? 'accent-gradient-bg text-white shadow-xs'
                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {f === 'all' ? `All (${unified.length})` : f}
          </button>
        ))}
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((r) => (
          <Card key={r.key} className="p-4 space-y-3 apple-interactive-card">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-display text-lg shrink-0 shadow-sm"
                  style={{ backgroundColor: sourceColor[r.source] }}
                >
                  {r.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-[14px] truncate text-[var(--ink-primary)] flex items-center gap-1.5">
                    {r.name}
                    {r.emergency && <ShieldAlert className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                  </div>
                  <div className="text-xs text-[var(--ink-secondary)] truncate">{r.role}</div>
                </div>
              </div>
              <Badge color={sourceColor[r.source]}>{r.source}</Badge>
            </div>

            <div className="text-[11px] font-mono-ui text-[var(--ink-muted)] truncate">
              {r.company}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
              {r.phone && (
                <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-primary)] font-mono-ui text-[11px]">
                  <Phone className="w-3 h-3 text-[var(--accent-sage)]" /> {r.phone}
                </a>
              )}
              {r.email && (
                <a href={`mailto:${r.email}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--ink-primary)] text-[11px] truncate max-w-full">
                  <Mail className="w-3 h-3 text-[var(--accent-teal)] shrink-0" /> <span className="truncate">{r.email}</span>
                </a>
              )}
              {r.source === 'External' && (
                <button onClick={() => deleteContact(r.id)} className="ml-auto p-1 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add External Contact">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            addContact({ name: name.trim(), role: role.trim(), company: company.trim(), category: cat, email: email.trim(), phone: phone.trim(), emergency });
            setName(''); setRole(''); setCompany(''); setEmail(''); setPhone(''); setEmergency(false);
            setCreateOpen(false);
          }}
          className="space-y-3"
        >
          <Field label="Name / Organization"><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role"><Input value={role} onChange={(e) => setRole(e.target.value)} /></Field>
            <Field label="Category">
              <Select className="w-full" value={cat} onChange={(e) => setCat(e.target.value as any)}>
                {['Vendor', 'Agency', 'Legal', 'Safety', 'Press', 'Partner', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </Field>
            <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
            <Field label="Email"><Input value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          </div>
          <Field label="Company"><Input value={company} onChange={(e) => setCompany(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
            <input type="checkbox" checked={emergency} onChange={(e) => setEmergency(e.target.checked)} className="accent-red-500" />
            Mark as Emergency / Safety Contact
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Contact</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
