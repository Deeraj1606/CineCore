import { useMemo, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  Calendar,
  Check,
  ExternalLink,
  Globe,
  Headphones,
  MapPin,
  Megaphone,
  Mic,
  Plus,
  Search,
  Send,
  Trash2,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { useAccessStore } from '../../store/useAccessStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { useTalentStore } from '../../store/useTalentStore';
import { SUPPORTED_CURRENCIES } from '../../types/access';
import {
  APPLICATION_STATUS_META,
  ApplicationStatus,
  OPPORTUNITY_CATEGORIES,
  OpportunityApplication,
  OpportunityCategory,
  OpportunityListing,
  OpportunityPayType,
  PAY_TYPE_LABELS,
  PERFORMANCE_LANGUAGES,
} from '../../types/talent';
import { formatMoney } from '../../utils/id';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Textarea } from '../common/ui';

type OppTab = 'browse' | 'applied' | 'manage';

function safeUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export function OpportunitiesView() {
  const user = useAuthStore((s) => s.user);
  const studioProfile = useAccessStore((s) => s.profile);
  const activeRole = useAccessStore((s) => s.activeRole);
  const project = useActiveProject();
  const { setActivePage, showToast } = useCineCoreStore();
  const {
    profile,
    opportunities,
    myApplications,
    applicantsByOppId,
    savedOppIds,
    cloudAvailable,
    saveOpportunityListing,
    deleteOpportunityListing,
    toggleSaveOpportunity,
    applyToOpportunity,
    withdrawApplication,
    loadApplicants,
    setApplicantStatus,
  } = useTalentStore();

  const canPost = activeRole === 'director' || activeRole === 'producer' || opportunities.some((o) => o.ownerUid === user?.uid);
  const [tab, setTab] = useState<OppTab>('browse');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);

  // Post Opportunity Modal
  const [postOpen, setPostOpen] = useState(false);
  const [pTitle, setPTitle] = useState('');
  const [pCategory, setPCategory] = useState<OpportunityCategory>('acting');
  const [pRoleNeeded, setPRoleNeeded] = useState('');
  const [pBanner, setPBanner] = useState('');
  const [pShowTitle, setPShowTitle] = useState(false);
  const [pCity, setPCity] = useState('');
  const [pRemote, setPRemote] = useState(false);
  const [pPayType, setPPayType] = useState<OpportunityPayType>('paid');
  const [pBudget, setPBudget] = useState('0');
  const [pCurrency, setPCurrency] = useState('INR');
  const [pDeadline, setPDeadline] = useState('');
  const [pLangs, setPLangs] = useState<string[]>(['Tamil']);
  const [pDesc, setPDesc] = useState('');
  const [pReq, setPReq] = useState('');

  // Apply Modal
  const [applyTarget, setApplyTarget] = useState<OpportunityListing | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [selectedMediaIds, setSelectedMediaIds] = useState<string[]>([]);
  const [applying, setApplying] = useState(false);

  // Manage Applicants Modal
  const [reviewOpp, setReviewOpp] = useState<OpportunityListing | null>(null);
  const [reviewApps, setReviewApps] = useState<OpportunityApplication[]>([]);

  const filteredOpps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (categoryFilter !== 'all' && o.category !== categoryFilter) return false;
      if (languageFilter !== 'all' && !o.languages.includes(languageFilter)) return false;
      if (remoteOnly && !o.isRemote) return false;
      if (savedOnly && !savedOppIds.includes(o.id)) return false;
      if (!q) return true;
      return `${o.title} ${o.roleNeeded} ${o.bannerName} ${o.city} ${o.description} ${o.requirements} ${o.languages.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [opportunities, categoryFilter, languageFilter, remoteOnly, savedOnly, savedOppIds, search]);

  const myListings = useMemo(
    () => opportunities.filter((o) => o.ownerUid === (user?.uid || '')),
    [opportunities, user?.uid]
  );

  const appliedByOppId = useMemo(() => {
    const map = new Map<string, OpportunityApplication>();
    for (const a of myApplications) map.set(a.opportunityId, a);
    return map;
  }, [myApplications]);

  const openPostModal = () => {
    setPTitle('');
    setPCategory('acting');
    setPRoleNeeded('');
    setPBanner(studioProfile?.studioName || '');
    setPShowTitle(false);
    setPCity(studioProfile?.city || '');
    setPRemote(false);
    setPPayType('paid');
    setPBudget('0');
    setPCurrency(project.meta.currency || 'INR');
    setPDeadline('');
    setPLangs(['Tamil']);
    setPDesc('');
    setPReq('');
    setPostOpen(true);
  };

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) return;
    await saveOpportunityListing({
      projectId: project.id,
      showProjectTitle: pShowTitle,
      projectTitlePublic: pShowTitle ? project.meta.title : '',
      bannerName: pBanner.trim(),
      title: pTitle.trim(),
      category: pCategory,
      roleNeeded: pRoleNeeded.trim(),
      languages: pLangs,
      city: pCity.trim(),
      isRemote: pRemote,
      payType: pPayType,
      budgetAmount: Math.max(0, Number(pBudget) || 0),
      budgetCurrency: pCurrency,
      deadline: pDeadline,
      description: pDesc.trim(),
      requirements: pReq.trim(),
      status: 'open',
    });
    setPostOpen(false);
    setTab('manage');
    showToast('Casting / opportunity posted', 'success');
  };

  const openApplyModal = (opp: OpportunityListing) => {
    setApplyTarget(opp);
    setCoverNote('');
    // Pre-select matching media samples automatically (e.g., audio samples for dubbing/mimicry/singing!)
    const allMedia = profile?.media || [];
    const preselect = allMedia
      .filter((m) =>
        opp.category === 'dubbing' || opp.category === 'mimicry' || opp.category === 'singing'
          ? m.kind === 'audio' || m.kind === 'video'
          : opp.category === 'acting'
          ? m.kind === 'photo' || m.kind === 'video'
          : true
      )
      .slice(0, 4)
      .map((m) => m.id);
    setSelectedMediaIds(preselect);
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyTarget || !user) return;
    setApplying(true);
    try {
      await applyToOpportunity({
        opportunityId: applyTarget.id,
        applicantName: profile?.stageName || studioProfile?.displayName || user.displayName || 'Artist',
        applicantEmail: user.email || '',
        applicantPhone: studioProfile?.phone || '',
        coverNote: coverNote.trim(),
        attachedMediaIds: selectedMediaIds,
      });
      setApplyTarget(null);
      showToast('Application sent with your portfolio!', 'success');
    } finally {
      setApplying(false);
    }
  };

  const handleOpenApplicants = async (opp: OpportunityListing) => {
    setReviewOpp(opp);
    const list = await loadApplicants(opp.id);
    setReviewApps(list);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Casting & Talent Board"
        title="Opportunities"
        subtitle="Discover acting, dubbing, mimicry, singing, and crew calls — apply with your portfolio reels and audio samples attached."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => setActivePage('portfolio')}>
              <Users className="w-3.5 h-3.5" /> My Portfolio
            </Button>
            {canPost && (
              <Button size="sm" variant="primary" onClick={openPostModal}>
                <Plus className="w-3.5 h-3.5" /> Post Opportunity
              </Button>
            )}
          </>
        }
      />

      {!cloudAvailable && (
        <div className="px-3.5 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-[11.5px] text-amber-200">
          Offline/local mode active. Cross-account casting listings and applications sync live once backend secrets are set.
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setTab('browse')}
          className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
            tab === 'browse' ? 'accent-gradient-bg text-white border-transparent' : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
          }`}
        >
          <Search className="w-3.5 h-3.5" /> Explore Calls ({opportunities.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('applied')}
          className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
            tab === 'applied' ? 'accent-gradient-bg text-white border-transparent' : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
          }`}
        >
          <Send className="w-3.5 h-3.5" /> My Applications ({myApplications.length})
        </button>
        {canPost && (
          <button
            type="button"
            onClick={() => setTab('manage')}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
              tab === 'manage' ? 'accent-gradient-bg text-white border-transparent' : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)]'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" /> My Posted Calls ({myListings.length})
          </button>
        )}
      </div>

      {/* BROWSE TAB */}
      {tab === 'browse' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <Card className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              <div className="sm:col-span-2 lg:col-span-5 relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search role, city, dubbing, mimicry, song…"
                  className="pl-9"
                />
              </div>
              <div className="lg:col-span-3">
                <Select className="w-full" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="all">All Categories</option>
                  {OPPORTUNITY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </Select>
              </div>
              <div className="lg:col-span-2">
                <Select className="w-full" value={languageFilter} onChange={(e) => setLanguageFilter(e.target.value)}>
                  <option value="all">All Languages</option>
                  {PERFORMANCE_LANGUAGES.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2 lg:col-span-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRemoteOnly((v) => !v)}
                  className={`flex-1 px-2.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                    remoteOnly ? 'bg-[var(--accent-teal)] text-white border-transparent' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  Remote
                </button>
                <button
                  type="button"
                  onClick={() => setSavedOnly((v) => !v)}
                  className={`px-2.5 py-2 rounded-lg border cursor-pointer ${
                    savedOnly ? 'bg-[var(--accent-amber)] text-white border-transparent' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                  }`}
                  title="Saved opportunities"
                  aria-label="Filter saved opportunities"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </Card>

          {filteredOpps.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="w-6 h-6" />}
              title={opportunities.length === 0 ? 'No open calls posted yet' : 'No matching calls'}
              description={
                opportunities.length === 0
                  ? 'Build your Artist Portfolio first so your photos, reels, songs, and mimicry samples are ready — or post the first casting call if you are a Director or Producer.'
                  : 'Try clearing a filter or broadening your search.'
              }
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="secondary" onClick={() => setActivePage('portfolio')}>
                    <Users className="w-4 h-4" /> Build My Portfolio
                  </Button>
                  {canPost && (
                    <Button variant="primary" onClick={openPostModal}>
                      <Plus className="w-4 h-4" /> Post First Call
                    </Button>
                  )}
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredOpps.map((o) => {
                const cat = OPPORTUNITY_CATEGORIES.find((c) => c.id === o.category);
                const saved = savedOppIds.includes(o.id);
                const myApp = appliedByOppId.get(o.id);
                return (
                  <Card key={o.id} className="p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-mono-ui font-bold uppercase tracking-wider text-white"
                              style={{ backgroundColor: cat?.color || '#0071e3' }}
                            >
                              {cat?.label || o.category}
                            </span>
                            <Badge tone={o.status === 'open' ? 'sage' : 'amber'}>{o.status}</Badge>
                            <Badge tone="neutral">{PAY_TYPE_LABELS[o.payType]}</Badge>
                          </div>
                          <h3 className="font-display text-xl text-[var(--ink-primary)] leading-snug">{o.title}</h3>
                          <div className="text-[11px] text-[var(--ink-muted)]">
                            {o.showProjectTitle && o.projectTitlePublic ? `${o.projectTitlePublic} · ` : 'Confidential Production · '}
                            {o.bannerName || 'Independent Team'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSaveOpportunity(o.id)}
                          className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                            saved ? 'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)] text-[var(--accent-amber)]' : 'border-[var(--border-subtle)] text-[var(--ink-muted)]'
                          }`}
                          aria-label={saved ? 'Remove bookmark' : 'Save opportunity'}
                        >
                          <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--ink-secondary)]">
                        {o.budgetAmount > 0 && (
                          <span className="font-mono-ui font-bold text-[var(--accent-primary)]">
                            {formatMoney(o.budgetAmount, o.budgetCurrency || 'INR')}
                          </span>
                        )}
                        {(o.city || o.isRemote) && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {o.city || 'Any'}{o.isRemote ? ' · Remote OK' : ''}
                          </span>
                        )}
                        {o.languages.length > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Globe className="w-3 h-3" /> {o.languages.join(', ')}
                          </span>
                        )}
                        {o.deadline && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> Due {o.deadline}
                          </span>
                        )}
                      </div>

                      {o.description && <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{o.description}</p>}
                      {o.requirements && (
                        <div className="text-[11px] text-[var(--ink-muted)] bg-[var(--bg-subtle)]/60 rounded-xl px-3 py-2">
                          <strong>Submit:</strong> {o.requirements}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      {myApp ? (
                        <Badge tone={APPLICATION_STATUS_META[myApp.status].tone}>
                          {APPLICATION_STATUS_META[myApp.status].label}
                        </Badge>
                      ) : (
                        <span className="text-[10.5px] text-[var(--ink-muted)]">
                          Attach portfolio reels &amp; audio
                        </span>
                      )}
                      {o.ownerUid === user?.uid ? (
                        <Button size="sm" variant="secondary" onClick={() => void handleOpenApplicants(o)}>
                          <UserCheck className="w-3.5 h-3.5" /> View Applicants
                        </Button>
                      ) : myApp ? (
                        <Button size="sm" variant="ghost" onClick={() => setTab('applied')}>
                          Track Status
                        </Button>
                      ) : (
                        <Button size="sm" variant="primary" disabled={o.status !== 'open'} onClick={() => openApplyModal(o)}>
                          <Send className="w-3.5 h-3.5" /> Apply Now
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MY APPLICATIONS TAB */}
      {tab === 'applied' && (
        <div className="space-y-3">
          {myApplications.length === 0 ? (
            <EmptyState
              icon={<Send className="w-6 h-6" />}
              title="No applications submitted yet"
              description="Browse open casting calls and apply directly with your headshots, reels, songs, and mimicry clips attached."
              action={<Button variant="primary" onClick={() => setTab('browse')}>Explore Opportunities</Button>}
            />
          ) : (
            myApplications.map((app) => {
              const opp = opportunities.find((o) => o.id === app.opportunityId);
              const meta = APPLICATION_STATUS_META[app.status];
              return (
                <Card key={app.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[var(--ink-primary)]">
                        {opp?.title || 'Casting Call'}
                      </span>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {app.attachedMediaIds.length} portfolio item(s) attached · Applied {new Date(app.createdAt).toLocaleDateString()}
                    </div>
                    {app.coverNote && <p className="text-xs text-[var(--ink-secondary)] italic">“{app.coverNote}”</p>}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => void withdrawApplication(app.id)}>
                    <Trash2 className="w-3.5 h-3.5 text-red-400" /> Withdraw
                  </Button>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* MANAGE POSTED CALLS TAB (Director / Producer) */}
      {tab === 'manage' && canPost && (
        <div className="space-y-4">
          {myListings.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="w-6 h-6" />}
              title="No casting calls posted yet"
              description="Post roles for actors, dubbing artists, mimicry performers, singers, or crew. Your film title stays hidden unless you opt in."
              action={<Button variant="primary" onClick={openPostModal}><Plus className="w-4 h-4" /> Post Opportunity</Button>}
            />
          ) : (
            myListings.map((o) => {
              const knownCount = (applicantsByOppId[o.id] || []).length;
              return (
                <Card key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[var(--ink-primary)]">{o.title}</span>
                      <Badge tone={o.status === 'open' ? 'sage' : 'amber'}>{o.status}</Badge>
                      {!o.showProjectTitle && <Badge tone="neutral">Title Hidden</Badge>}
                    </div>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {OPPORTUNITY_CATEGORIES.find((c) => c.id === o.category)?.label} · {o.languages.join(', ')} {o.deadline ? `· Due ${o.deadline}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => void handleOpenApplicants(o)}>
                      <UserCheck className="w-3.5 h-3.5" /> Applicants{knownCount > 0 ? ` (${knownCount})` : ''}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void deleteOpportunityListing(o.id)} title="Delete posting">
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </Button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* POST OPPORTUNITY MODAL */}
      <Modal open={postOpen} onClose={() => setPostOpen(false)} title="Post Casting Call / Opportunity" width="max-w-2xl">
        <form onSubmit={handlePostSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Call Title">
              <Input required value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="e.g., Tamil Dubbing Artist — Villain Role" />
            </Field>
            <Field label="Category">
              <Select className="w-full" value={pCategory} onChange={(e) => setPCategory(e.target.value as OpportunityCategory)}>
                {OPPORTUNITY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Role / Character Needed">
              <Input value={pRoleNeeded} onChange={(e) => setPRoleNeeded(e.target.value)} placeholder="e.g., Lead Male 25-32, Comedic Mimic" />
            </Field>
            <Field label="Banner / Casting Desk">
              <Input value={pBanner} onChange={(e) => setPBanner(e.target.value)} placeholder="Optional production house" />
            </Field>
            <Field label="Pay Type">
              <Select className="w-full" value={pPayType} onChange={(e) => setPPayType(e.target.value as OpportunityPayType)}>
                <option value="paid">Paid</option>
                <option value="deferred">Deferred Pay</option>
                <option value="rev_share">Revenue Share</option>
                <option value="indie">Indie / Credit</option>
              </Select>
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Amount" className="col-span-2">
                <Input type="number" min="0" value={pBudget} onChange={(e) => setPBudget(e.target.value)} />
              </Field>
              <Field label="Currency">
                <Select className="w-full" value={pCurrency} onChange={(e) => setPCurrency(e.target.value)}>
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.code}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="City / Audition Venue">
              <Input value={pCity} onChange={(e) => setPCity(e.target.value)} placeholder="Chennai, Mumbai, Hyderabad…" />
            </Field>
            <Field label="Audition Deadline">
              <Input type="date" value={pDeadline} onChange={(e) => setPDeadline(e.target.value)} />
            </Field>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={pRemote} onChange={(e) => setPRemote(e.target.checked)} />
              Remote / Self-Tape Accepted
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={pShowTitle} onChange={(e) => setPShowTitle(e.target.checked)} />
              Show active project title (“{project.meta.title}”)
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block font-mono-ui text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Languages Required
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PERFORMANCE_LANGUAGES.slice(0, 10).map((lang) => {
                const active = pLangs.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setPLangs((cur) => (cur.includes(lang) ? cur.filter((x) => x !== lang) : [...cur, lang]))}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                      active ? 'bg-[var(--accent-teal)] text-white border-transparent' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          <Field label="Brief & Character Notes">
            <Textarea rows={3} value={pDesc} onChange={(e) => setPDesc(e.target.value)} placeholder="Describe the role, shoot days, tone, or vocal qualities…" />
          </Field>
          <Field label="Submission Requirements">
            <Input value={pReq} onChange={(e) => setPReq(e.target.value)} placeholder="e.g., 2 headshots + 1 min dubbing/mimicry audio sample" />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setPostOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Publish Call</Button>
          </div>
        </form>
      </Modal>

      {/* APPLY MODAL */}
      <Modal open={Boolean(applyTarget)} onClose={() => setApplyTarget(null)} title={`Apply: ${applyTarget?.title || ''}`} width="max-w-xl">
        {applyTarget && (
          <form onSubmit={handleApplySubmit} className="space-y-4">
            <div className="text-xs text-[var(--ink-secondary)]">
              Your Artist Portfolio card (<strong>{profile?.stageName || studioProfile?.displayName || 'Artist'}</strong> · {profile?.credits.length || 0} credits) will be attached automatically.
            </div>
            {(profile?.media || []).length > 0 ? (
              <div className="space-y-2">
                <span className="block font-mono-ui text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                  Select Reels, Photos &amp; Audio Samples to Highlight
                </span>
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                  {profile!.media.map((m) => {
                    const checked = selectedMediaIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setSelectedMediaIds((cur) => (cur.includes(m.id) ? cur.filter((x) => x !== m.id) : [...cur, m.id]))
                        }
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left text-xs cursor-pointer ${
                          checked ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]' : 'border-[var(--border-subtle)]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0 truncate">
                          {m.kind === 'audio' ? <Mic className="w-3.5 h-3.5 text-amber-400 shrink-0" /> : m.kind === 'video' ? <Video className="w-3.5 h-3.5 text-violet-400 shrink-0" /> : <Users className="w-3.5 h-3.5 text-pink-400 shrink-0" />}
                          <span className="truncate font-semibold">{m.title}</span>
                          {m.impressionTag && <span className="text-[10px] text-[var(--ink-muted)] truncate">({m.impressionTag})</span>}
                        </span>
                        {checked && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>Tip: Upload photos, showreels, songs, or mimicry samples first for stronger applications.</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => { setApplyTarget(null); setActivePage('portfolio'); }}>
                  Open Portfolio
                </Button>
              </div>
            )}

            <Field label="Audition Note / Pitch">
              <Textarea rows={3} value={coverNote} onChange={(e) => setCoverNote(e.target.value)} placeholder="Availability, relevant roles, or impression timestamps…" />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setApplyTarget(null)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={applying}>
                <Send className="w-3.5 h-3.5" /> {applying ? 'Sending…' : 'Submit Application'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* REVIEW APPLICANTS MODAL */}
      <Modal open={Boolean(reviewOpp)} onClose={() => setReviewOpp(null)} title={`Applicants: ${reviewOpp?.title || ''}`} width="max-w-3xl">
        {reviewOpp && (
          <div className="space-y-3">
            {reviewApps.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] py-6 text-center">No applications received yet.</p>
            ) : (
              reviewApps.map((app) => (
                <Card key={app.id} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
                        {app.applicantName}
                        <Badge tone={APPLICATION_STATUS_META[app.status].tone}>{APPLICATION_STATUS_META[app.status].label}</Badge>
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {app.applicantEmail}{app.applicantPhone ? ` · ${app.applicantPhone}` : ''} · {app.portfolioSnapshot?.creditsCount || 0} credits
                      </div>
                      {app.portfolioSnapshot?.vocalSkills?.length > 0 && (
                        <div className="text-[11px] text-[var(--accent-amber)] mt-0.5">
                          Skills: {app.portfolioSnapshot.vocalSkills.join(', ')}
                        </div>
                      )}
                    </div>
                    <Select
                      value={app.status}
                      onChange={async (e) => {
                        const st = e.target.value as ApplicationStatus;
                        await setApplicantStatus(reviewOpp.id, app.id, st);
                        setReviewApps((cur) => cur.map((x) => (x.id === app.id ? { ...x, status: st } : x)));
                        showToast(`Marked ${app.applicantName} as ${APPLICATION_STATUS_META[st].label}`, 'success');
                      }}
                      className="text-xs py-1"
                    >
                      <option value="applied">Applied</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="audition">Audition</option>
                      <option value="selected">Selected</option>
                      <option value="declined">Declined</option>
                    </Select>
                  </div>

                  {app.coverNote && <p className="text-xs text-[var(--ink-secondary)] italic">“{app.coverNote}”</p>}

                  {/* Inline Playback of Attached Songs / Mimicry / Videos / Photos */}
                  {(app.portfolioSnapshot?.attachedMedia || []).length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                      {app.portfolioSnapshot.attachedMedia.map((m) => {
                        const src = m.url || m.externalUrl || '';
                        const link = safeUrl(src);
                        return (
                          <div key={m.id} className="rounded-xl bg-[var(--bg-subtle)]/65 p-2.5 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold inline-flex items-center gap-1.5 truncate">
                                {m.kind === 'audio' ? <Headphones className="w-3.5 h-3.5 text-amber-400" /> : m.kind === 'video' ? <Video className="w-3.5 h-3.5 text-violet-400" /> : <Users className="w-3.5 h-3.5 text-pink-400" />}
                                {m.title}
                                {m.impressionTag && <span className="text-[10px] text-[var(--ink-muted)]">· {m.impressionTag}</span>}
                              </span>
                              {link && (
                                <a href={link} target="_blank" rel="noopener noreferrer" className="text-[10.5px] text-[var(--accent-primary)] inline-flex items-center gap-0.5 shrink-0">
                                  Open <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                            {m.kind === 'audio' && src && (src.startsWith('data:audio') || src.startsWith('blob:') || /\.(mp3|wav|m4a|ogg|opus|aac)(\?|$)/i.test(src)) && (
                              <audio controls preload="metadata" src={src} className="w-full h-8" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
