import { useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Camera,
  Check,
  Copy,
  ExternalLink,
  Film,
  Globe,
  Headphones,
  Image as ImageIcon,
  Link2,
  MapPin,
  Mic,
  Music,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCircle2,
  Video,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useAccessStore } from '../../store/useAccessStore';
import { useCineCoreStore } from '../../store/useCineCoreStore';
import { useTalentStore } from '../../store/useTalentStore';
import {
  ARTIST_CRAFT_TAGS,
  AUDIO_CATEGORIES,
  ArtistCraftTag,
  ArtistCredit,
  ArtistCreditType,
  ArtistMediaItem,
  ArtistMediaKind,
  AvailabilityStatus,
  CREDIT_TYPES,
  PERFORMANCE_LANGUAGES,
  PHOTO_CATEGORIES,
  VIDEO_CATEGORIES,
} from '../../types/talent';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, PageHeader, Select, Textarea } from '../common/ui';

type PortfolioTab = 'overview' | 'photos' | 'videos' | 'audio' | 'credits';

const AVAILABILITY_META: Record<AvailabilityStatus, { label: string; tone: 'sage' | 'amber' | 'danger' }> = {
  available: { label: 'Available for Work', tone: 'sage' },
  on_hold: { label: 'On Hold / Dates Tentative', tone: 'amber' },
  booked: { label: 'Currently Booked', tone: 'danger' },
};

function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '').trim();
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      const shorts = u.pathname.match(/\/shorts\/([^/]+)/);
      if (shorts?.[1]) return `https://www.youtube.com/embed/${shorts[1]}`;
    }
  } catch {
    return null;
  }
  return null;
}

function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export function ArtistPortfolioView() {
  const user = useAuthStore((s) => s.user);
  const studioProfile = useAccessStore((s) => s.profile);
  const { setActivePage, showToast } = useCineCoreStore();
  const {
    profile,
    cloudAvailable,
    updateArtistProfile,
    addCredit,
    updateCredit,
    deleteCredit,
    addMediaFile,
    addMediaLink,
    deleteMedia,
  } = useTalentStore();

  const [tab, setTab] = useState<PortfolioTab>('overview');
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [mediaModalKind, setMediaModalKind] = useState<ArtistMediaKind | null>(null);
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [editingCredit, setEditingCredit] = useState<ArtistCredit | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<ArtistMediaItem | null>(null);
  const [audioCategoryFilter, setAudioCategoryFilter] = useState('all');

  // Edit profile form state
  const [stageName, setStageName] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [ageRange, setAgeRange] = useState('');
  const [height, setHeight] = useState('');
  const [availability, setAvailability] = useState<AvailabilityStatus>('available');
  const [isPublic, setIsPublic] = useState(true);
  const [roles, setRoles] = useState<ArtistCraftTag[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [vocalSkillsInput, setVocalSkillsInput] = useState('');
  const [imdb, setImdb] = useState('');
  const [instagram, setInstagram] = useState('');
  const [youtube, setYoutube] = useState('');
  const [spotify, setSpotify] = useState('');
  const [website, setWebsite] = useState('');

  // Add media form state
  const [mediaMode, setMediaMode] = useState<'upload' | 'link'>('upload');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaCategory, setMediaCategory] = useState('');
  const [mediaLanguage, setMediaLanguage] = useState('Tamil');
  const [mediaImpression, setMediaImpression] = useState('');
  const [mediaYear, setMediaYear] = useState(() => String(new Date().getFullYear()));
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Add credit form state
  const [cTitle, setCTitle] = useState('');
  const [cType, setCType] = useState<ArtistCreditType>('feature_film');
  const [cRole, setCRole] = useState('');
  const [cYear, setCYear] = useState(() => String(new Date().getFullYear()));
  const [cBanner, setCBanner] = useState('');
  const [cLang, setCLang] = useState('Tamil');
  const [cLink, setCLink] = useState('');
  const [cNotes, setCNotes] = useState('');

  const photos = useMemo(() => (profile?.media || []).filter((m) => m.kind === 'photo'), [profile?.media]);
  const videos = useMemo(() => (profile?.media || []).filter((m) => m.kind === 'video'), [profile?.media]);
  const audios = useMemo(() => {
    const all = (profile?.media || []).filter((m) => m.kind === 'audio');
    return audioCategoryFilter === 'all' ? all : all.filter((m) => m.category === audioCategoryFilter);
  }, [profile?.media, audioCategoryFilter]);
  const allAudioCount = useMemo(() => (profile?.media || []).filter((m) => m.kind === 'audio').length, [profile?.media]);
  const credits = useMemo(() => profile?.credits || [], [profile?.credits]);

  const openEditProfile = () => {
    setStageName(profile?.stageName || studioProfile?.displayName || user?.displayName || '');
    setHeadline(profile?.headline || '');
    setBio(profile?.bio || studioProfile?.bio || '');
    setCity(profile?.city || studioProfile?.city || '');
    setAgeRange(profile?.ageRange || '');
    setHeight(profile?.height || '');
    setAvailability(profile?.availability || 'available');
    setIsPublic(profile?.isPublic !== false);
    setRoles(profile?.roles || []);
    setLanguages(profile?.languages || ['Tamil', 'English']);
    setVocalSkillsInput((profile?.vocalSkills || []).join(', '));
    setImdb(profile?.socialLinks?.imdb || '');
    setInstagram(profile?.socialLinks?.instagram || '');
    setYoutube(profile?.socialLinks?.youtube || '');
    setSpotify(profile?.socialLinks?.spotify || '');
    setWebsite(profile?.socialLinks?.website || '');
    setEditProfileOpen(true);
  };

  const openAddMedia = (kind: ArtistMediaKind) => {
    setMediaModalKind(kind);
    setMediaMode(kind === 'video' ? 'link' : 'upload');
    setMediaTitle('');
    setMediaCategory(kind === 'photo' ? 'headshot' : kind === 'video' ? 'showreel' : 'song');
    setMediaLanguage(profile?.languages?.[0] || 'Tamil');
    setMediaImpression('');
    setMediaYear(String(new Date().getFullYear()));
    setMediaCaption('');
    setMediaUrl('');
    setMediaFile(null);
  };

  const openCreditModal = (credit?: ArtistCredit) => {
    if (credit) {
      setEditingCredit(credit);
      setCTitle(credit.projectTitle);
      setCType(credit.type);
      setCRole(credit.rolePlayed);
      setCYear(credit.year);
      setCBanner(credit.directorOrBanner);
      setCLang(credit.language);
      setCLink(credit.linkUrl);
      setCNotes(credit.notes);
    } else {
      setEditingCredit(null);
      setCTitle('');
      setCType('feature_film');
      setCRole('');
      setCYear(String(new Date().getFullYear()));
      setCBanner('');
      setCLang(profile?.languages?.[0] || 'Tamil');
      setCLink('');
      setCNotes('');
    }
    setCreditModalOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const vocalSkills = vocalSkillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await updateArtistProfile({
      stageName: stageName.trim(),
      headline: headline.trim(),
      bio: bio.trim(),
      city: city.trim(),
      ageRange: ageRange.trim(),
      height: height.trim(),
      availability,
      isPublic,
      roles,
      languages,
      vocalSkills,
      socialLinks: {
        imdb: imdb.trim() || undefined,
        instagram: instagram.trim() || undefined,
        youtube: youtube.trim() || undefined,
        spotify: spotify.trim() || undefined,
        website: website.trim() || undefined,
      },
    });
    setEditProfileOpen(false);
    showToast('Artist profile updated', 'success');
  };

  const handleSaveMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaModalKind) return;
    setMediaBusy(true);
    try {
      if (mediaMode === 'upload') {
        if (!mediaFile) {
          showToast('Choose a file to upload.', 'warn');
          return;
        }
        const res = await addMediaFile({
          file: mediaFile,
          kind: mediaModalKind,
          category: mediaCategory,
          title: mediaTitle.trim() || mediaFile.name,
          language: mediaLanguage,
          impressionTag: mediaImpression.trim(),
          year: mediaYear.trim(),
          durationSec: 0,
          caption: mediaCaption.trim(),
        });
        showToast(
          res.storedInCloud
            ? `Uploaded "${res.item.title}" to cloud portfolio`
            : `Saved "${res.item.title}" locally (syncs once cloud secrets are enabled)`,
          res.storedInCloud ? 'success' : 'info'
        );
      } else {
        if (!getSafeExternalUrl(mediaUrl.trim())) {
          showToast('Enter a valid https:// link.', 'warn');
          return;
        }
        await addMediaLink({
          kind: mediaModalKind,
          category: mediaCategory,
          title: mediaTitle.trim() || 'Showreel Link',
          language: mediaLanguage,
          impressionTag: mediaImpression.trim(),
          year: mediaYear.trim(),
          durationSec: 0,
          externalUrl: mediaUrl.trim(),
          caption: mediaCaption.trim(),
        });
        showToast('Added link to portfolio', 'success');
      }
      setMediaModalKind(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save media item.', 'warn');
    } finally {
      setMediaBusy(false);
    }
  };

  const handleSaveCredit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim()) return;
    const payload = {
      projectTitle: cTitle.trim(),
      type: cType,
      rolePlayed: cRole.trim(),
      year: cYear.trim(),
      directorOrBanner: cBanner.trim(),
      language: cLang,
      linkUrl: cLink.trim(),
      notes: cNotes.trim(),
    };
    if (editingCredit) {
      await updateCredit(editingCredit.id, payload);
      showToast('Updated credit', 'success');
    } else {
      await addCredit(payload);
      showToast('Added project credit', 'success');
    }
    setCreditModalOpen(false);
  };

  const handleCopyCard = () => {
    const summary = [
      profile?.stageName || studioProfile?.displayName || 'Artist',
      profile?.roles?.length ? `Crafts: ${profile.roles.join(', ')}` : '',
      profile?.city ? `Base: ${profile.city}` : '',
      profile?.languages?.length ? `Languages: ${profile.languages.join(', ')}` : '',
      profile?.vocalSkills?.length ? `Vocal / Mimicry: ${profile.vocalSkills.join(', ')}` : '',
      `Portfolio: ${photos.length} photos · ${videos.length} videos · ${allAudioCount} audio clips · ${credits.length} credits`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(summary);
    showToast('Copied portfolio summary to clipboard', 'success');
  };

  const displayName = profile?.stageName || studioProfile?.displayName || user?.displayName || 'Your Artist Profile';
  const availMeta = AVAILABILITY_META[profile?.availability || 'available'];
  const coverPhoto = photos[0]?.url || photos[0]?.externalUrl || user?.photoURL || null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 space-y-6 animate-enter">
      <PageHeader
        eyebrow="Talent Showreel & Profile"
        title="Artist Portfolio"
        subtitle="Showcase acting photos, showreel videos, songs, dubbing samples, mimicry impressions, and past credits — ready to attach to casting applications."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={handleCopyCard}>
              <Copy className="w-3.5 h-3.5" /> Copy Summary
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setActivePage('opportunities')}>
              <Search className="w-3.5 h-3.5" /> Find Opportunities
            </Button>
            <Button size="sm" variant="primary" onClick={openEditProfile}>
              <Pencil className="w-3.5 h-3.5" /> Edit Profile
            </Button>
          </>
        }
      />

      {!cloudAvailable && (
        <div className="px-3.5 py-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-[11.5px] text-amber-200">
          Saved on this device. Cloud portfolio sync and 25 MB uploads activate automatically once backend secrets are set.
        </div>
      )}

      {/* Artist Identity Hero */}
      <section
        className="rounded-3xl border border-[var(--border-subtle)] apple-glass p-5 sm:p-7 relative overflow-hidden"
        style={{ boxShadow: 'var(--card-shadow)' }}
      >
        <div
          className="absolute -right-24 -top-24 w-72 h-72 rounded-full pointer-events-none opacity-35 blur-2xl"
          style={{ background: 'linear-gradient(135deg, #ec4899 0%, #f59e0b 100%)' }}
        />
        <div className="relative flex flex-col md:flex-row items-start md:items-center gap-5">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-subtle)] flex items-center justify-center shrink-0">
            {coverPhoto ? (
              <img src={coverPhoto} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              <UserCircle2 className="w-12 h-12 text-[var(--ink-muted)]" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--ink-primary)] truncate">
                {displayName}
              </h2>
              <Badge tone={availMeta.tone}>{availMeta.label}</Badge>
              {profile?.isPublic !== false && <Badge tone="teal">Public Card</Badge>}
            </div>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
              {profile?.headline || 'Add a crisp headline (e.g., “Lead Actor & Tamil/Hindi Dubbing Artist · 25+ Mimicry Voices”).'}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-[var(--ink-muted)]">
              {(profile?.city || studioProfile?.city) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {profile?.city || studioProfile?.city}
                </span>
              )}
              {profile?.ageRange && <span>· Playing age {profile.ageRange}</span>}
              {profile?.height && <span>· {profile.height}</span>}
              {(profile?.languages || []).length > 0 && (
                <span className="inline-flex items-center gap-1">
                  · <Globe className="w-3 h-3" /> {profile!.languages.join(', ')}
                </span>
              )}
            </div>
            {(profile?.roles || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile!.roles.map((r) => (
                  <span
                    key={r}
                    className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-4 md:grid-cols-2 gap-2 w-full md:w-auto shrink-0">
            {[
              { label: 'Photos', value: photos.length, icon: Camera, next: 'photos' as PortfolioTab },
              { label: 'Videos', value: videos.length, icon: Video, next: 'videos' as PortfolioTab },
              { label: 'Audio', value: allAudioCount, icon: Headphones, next: 'audio' as PortfolioTab },
              { label: 'Credits', value: credits.length, icon: Briefcase, next: 'credits' as PortfolioTab },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setTab(stat.next)}
                  className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/75 hover:bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-center cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-center gap-1 font-mono-ui text-base font-bold text-[var(--ink-primary)]">
                    <Icon className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> {stat.value}
                  </div>
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--ink-muted)] font-semibold">
                    {stat.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section Tabs (scrollable single row on phone) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Sparkles },
            { id: 'photos', label: `Photos (${photos.length})`, icon: ImageIcon },
            { id: 'videos', label: `Videos & Reels (${videos.length})`, icon: Film },
            { id: 'audio', label: `Songs, Dubbing & Mimicry (${allAudioCount})`, icon: Mic },
            { id: 'credits', label: `Previous Projects (${credits.length})`, icon: Briefcase },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border transition-all ${
                active
                  ? 'accent-gradient-bg text-white border-transparent shadow-xs'
                  : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl text-[var(--ink-primary)]">About &amp; Craft</h3>
                <Button size="sm" variant="ghost" onClick={openEditProfile}>
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </Button>
              </div>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed whitespace-pre-wrap">
                {profile?.bio || 'Share your acting range, training, dubbing experience, mimicry repertoire, or singing journey so casting directors know you in seconds.'}
              </p>

              {(profile?.vocalSkills || []).length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="font-mono-ui text-[10px] uppercase tracking-wider text-[var(--ink-muted)]">
                    Vocal Range, Accents &amp; Mimicry Impressions
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {profile!.vocalSkills.map((sk) => (
                      <Badge key={sk} tone="amber">{sk}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl text-[var(--ink-primary)]">Quick Add Media &amp; Credits</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button type="button" onClick={() => openAddMedia('photo')} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--accent-primary)] text-left cursor-pointer transition-colors">
                  <Camera className="w-4 h-4 text-[#ec4899] mb-1.5" />
                  <div className="text-xs font-bold text-[var(--ink-primary)]">Add Photo</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Headshots &amp; stills</div>
                </button>
                <button type="button" onClick={() => openAddMedia('video')} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--accent-primary)] text-left cursor-pointer transition-colors">
                  <Video className="w-4 h-4 text-[#7c3aed] mb-1.5" />
                  <div className="text-xs font-bold text-[var(--ink-primary)]">Add Video</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Showreel / tape</div>
                </button>
                <button type="button" onClick={() => openAddMedia('audio')} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--accent-primary)] text-left cursor-pointer transition-colors">
                  <Music className="w-4 h-4 text-[#f59e0b] mb-1.5" />
                  <div className="text-xs font-bold text-[var(--ink-primary)]">Add Audio</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Songs &amp; mimicry</div>
                </button>
                <button type="button" onClick={() => openCreditModal()} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--accent-primary)] text-left cursor-pointer transition-colors">
                  <Briefcase className="w-4 h-4 text-[#10b981] mb-1.5" />
                  <div className="text-xs font-bold text-[var(--ink-primary)]">Add Credit</div>
                  <div className="text-[10px] text-[var(--ink-muted)]">Past projects</div>
                </button>
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <Card className="p-5 space-y-3">
              <h3 className="font-display text-xl text-[var(--ink-primary)]">External Profiles</h3>
              {Object.values(profile?.socialLinks || {}).some(Boolean) ? (
                <div className="space-y-2">
                  {[
                    ['IMDb', profile?.socialLinks?.imdb],
                    ['Instagram', profile?.socialLinks?.instagram],
                    ['YouTube', profile?.socialLinks?.youtube],
                    ['Spotify / Music', profile?.socialLinks?.spotify],
                    ['Website', profile?.socialLinks?.website],
                  ]
                    .filter(([, url]) => Boolean(getSafeExternalUrl(url)))
                    .map(([label, url]) => (
                      <a
                        key={label}
                        href={getSafeExternalUrl(url)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-subtle)]/65 hover:bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-primary)]"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> {label}
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                      </a>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-muted)]">Add IMDb, YouTube, Instagram, or Spotify links in Edit Profile.</p>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl text-[var(--ink-primary)]">Recent Credits</h3>
                <button type="button" onClick={() => setTab('credits')} className="text-[11px] font-semibold text-[var(--accent-primary)] cursor-pointer">
                  View all
                </button>
              </div>
              {credits.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No previous projects logged yet.</p>
              ) : (
                <div className="space-y-2">
                  {credits.slice(0, 4).map((c) => (
                    <div key={c.id} className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/60 text-xs">
                      <div className="font-bold text-[var(--ink-primary)]">{c.projectTitle}</div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        {c.rolePlayed || CREDIT_TYPES.find((t) => t.id === c.type)?.label} {c.year ? `· ${c.year}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* PHOTOS TAB */}
      {tab === 'photos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-2xl text-[var(--ink-primary)]">Photos &amp; Headshots</h3>
            <Button size="sm" variant="primary" onClick={() => openAddMedia('photo')}>
              <Plus className="w-3.5 h-3.5" /> Add Photo
            </Button>
          </div>
          {photos.length === 0 ? (
            <EmptyState
              icon={<Camera className="w-6 h-6" />}
              title="No photos yet"
              description="Upload headshots, look-test frames, character stills, or stage photos (up to 25 MB each)."
              action={<Button variant="primary" onClick={() => openAddMedia('photo')}><Upload className="w-4 h-4" /> Upload Headshot</Button>}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {photos.map((m) => (
                <Card key={m.id} className="overflow-hidden group">
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(m)}
                    className="block w-full aspect-[4/5] bg-[var(--bg-subtle)] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={m.url || m.externalUrl || ''}
                      alt={m.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                  <div className="p-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--ink-primary)] truncate">{m.title}</div>
                      <div className="text-[10px] text-[var(--ink-muted)] truncate">
                        {PHOTO_CATEGORIES.find((c) => c.id === m.category)?.label || m.category} {m.year ? `· ${m.year}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteMedia(m.id)}
                      className="p-1 text-[var(--ink-muted)] hover:text-red-400 cursor-pointer shrink-0"
                      title="Delete photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIDEOS TAB */}
      {tab === 'videos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-2xl text-[var(--ink-primary)]">Videos &amp; Showreels</h3>
            <Button size="sm" variant="primary" onClick={() => openAddMedia('video')}>
              <Plus className="w-3.5 h-3.5" /> Add Video / Reel
            </Button>
          </div>
          {videos.length === 0 ? (
            <EmptyState
              icon={<Film className="w-6 h-6" />}
              title="No videos or showreels yet"
              description="Link YouTube/Vimeo showreels, live mimicry videos, or upload MP4/WebM audition tapes."
              action={<Button variant="primary" onClick={() => openAddMedia('video')}><Plus className="w-4 h-4" /> Add Video Reel</Button>}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {videos.map((m) => {
                const src = m.url || m.externalUrl || '';
                const ytEmbed = getYouTubeEmbedUrl(src);
                const safeLink = getSafeExternalUrl(m.externalUrl || m.url);
                return (
                  <Card key={m.id} className="overflow-hidden">
                    <div className="aspect-video bg-black/80 relative">
                      {ytEmbed ? (
                        <iframe
                          src={ytEmbed}
                          title={m.title}
                          className="w-full h-full"
                          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : src.startsWith('data:video') || src.startsWith('blob:') || /\.(mp4|webm|mov)(\?|$)/i.test(src) ? (
                        <video src={src} controls className="w-full h-full object-contain" />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/80 p-4 text-center">
                          <Video className="w-8 h-8" />
                          <div className="text-xs font-semibold">{m.title}</div>
                          {safeLink && (
                            <a href={safeLink} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1">
                              Open External Video <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-bold text-[var(--ink-primary)] truncate">{m.title}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-[var(--ink-muted)]">
                          <Badge tone="violet">{VIDEO_CATEGORIES.find((c) => c.id === m.category)?.label || m.category}</Badge>
                          {m.language && <span>{m.language}</span>}
                          {m.year && <span>· {m.year}</span>}
                        </div>
                        {m.caption && <p className="text-xs text-[var(--ink-secondary)] pt-1">{m.caption}</p>}
                      </div>
                      <button type="button" onClick={() => void deleteMedia(m.id)} className="p-1.5 text-[var(--ink-muted)] hover:text-red-400 cursor-pointer shrink-0" title="Delete video">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* AUDIO, SONGS, DUBBING & MIMICRY TAB */}
      {tab === 'audio' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-2xl text-[var(--ink-primary)]">Songs, Dubbing &amp; Mimicry Vault</h3>
              <p className="text-xs text-[var(--ink-muted)]">Upload old songs you sang, voice-over reels, character accents, and mimicry impressions for directors to listen inline.</p>
            </div>
            <Button size="sm" variant="primary" onClick={() => openAddMedia('audio')}>
              <Plus className="w-3.5 h-3.5" /> Add Audio Sample
            </Button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setAudioCategoryFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                audioCategoryFilter === 'all' ? 'bg-[var(--ink-primary)] text-[var(--ink-inverse)] border-transparent' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              All ({allAudioCount})
            </button>
            {AUDIO_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setAudioCategoryFilter(c.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                  audioCategoryFilter === c.id ? 'bg-[var(--accent-amber)] text-white border-transparent' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {audios.length === 0 ? (
            <EmptyState
              icon={<Mic className="w-6 h-6" />}
              title="No audio samples yet"
              description="Upload MP3/WAV/M4A songs, dubbing samples, mimicry voice demos, or paste links to share with casting directors."
              action={<Button variant="primary" onClick={() => openAddMedia('audio')}><Upload className="w-4 h-4" /> Add Song / Voice Sample</Button>}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {audios.map((m) => {
                const src = m.url || m.externalUrl || '';
                const isDirectAudio = src.startsWith('data:audio') || src.startsWith('blob:') || /\.(mp3|wav|m4a|ogg|opus|flac|aac)(\?|$)/i.test(src);
                const safeLink = getSafeExternalUrl(m.externalUrl || m.url);
                return (
                  <Card key={m.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                          {m.category === 'song' ? <Music className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--ink-primary)] truncate">{m.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10.5px] text-[var(--ink-muted)]">
                            <Badge tone="amber">{AUDIO_CATEGORIES.find((c) => c.id === m.category)?.label || m.category}</Badge>
                            {m.language && <span>{m.language}</span>}
                            {m.year && <span>· {m.year}</span>}
                          </div>
                          {m.impressionTag && (
                            <div className="text-[11px] font-medium text-[var(--accent-primary)] mt-1">
                              Tone / Impression: {m.impressionTag}
                            </div>
                          )}
                        </div>
                      </div>
                      <button type="button" onClick={() => void deleteMedia(m.id)} className="p-1 text-[var(--ink-muted)] hover:text-red-400 cursor-pointer shrink-0" title="Delete audio">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {isDirectAudio ? (
                      <audio controls preload="metadata" src={src} className="w-full h-9" />
                    ) : safeLink ? (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline"
                      >
                        <Headphones className="w-3.5 h-3.5" /> Listen on External Link <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null}

                    {m.caption && <p className="text-xs text-[var(--ink-secondary)]">{m.caption}</p>}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PREVIOUS PROJECTS & CREDITS TAB */}
      {tab === 'credits' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-2xl text-[var(--ink-primary)]">Previous Projects &amp; Credits</h3>
            <Button size="sm" variant="primary" onClick={() => openCreditModal()}>
              <Plus className="w-3.5 h-3.5" /> Add Credit
            </Button>
          </div>
          {credits.length === 0 ? (
            <EmptyState
              icon={<Briefcase className="w-6 h-6" />}
              title="No past projects added yet"
              description="List feature films, short films, web series, dubbing roles, mimicry shows, songs, or stage plays you've worked on."
              action={<Button variant="primary" onClick={() => openCreditModal()}><Plus className="w-4 h-4" /> Add First Credit</Button>}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {credits.map((c) => {
                const safeLink = getSafeExternalUrl(c.linkUrl);
                return (
                  <Card key={c.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[var(--ink-primary)]">{c.projectTitle}</span>
                          <Badge tone="teal">{CREDIT_TYPES.find((t) => t.id === c.type)?.label || c.type}</Badge>
                          {c.year && <span className="font-mono-ui text-[10.5px] text-[var(--ink-muted)]">{c.year}</span>}
                        </div>
                        <div className="text-xs font-medium text-[var(--accent-primary)] mt-0.5">
                          {c.rolePlayed || 'Performer'}{c.language ? ` · ${c.language}` : ''}
                        </div>
                        {c.directorOrBanner && (
                          <div className="text-[11px] text-[var(--ink-muted)]">Director / Banner: {c.directorOrBanner}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" onClick={() => openCreditModal(c)} className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer" title="Edit credit">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => void deleteCredit(c.id)} className="p-1 text-[var(--ink-muted)] hover:text-red-400 cursor-pointer" title="Delete credit">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {c.notes && <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{c.notes}</p>}
                    {safeLink && (
                      <a href={safeLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">
                        View Credit / Clip <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      <Modal open={editProfileOpen} onClose={() => setEditProfileOpen(false)} title="Edit Artist Profile" width="max-w-2xl">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Field label="Stage / Display Name">
              <Input required value={stageName} onChange={(e) => setStageName(e.target.value)} placeholder="Your screen or stage name" />
            </Field>
            <Field label="Availability Status">
              <Select className="w-full" value={availability} onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}>
                <option value="available">Available for Work</option>
                <option value="on_hold">On Hold / Tentative Dates</option>
                <option value="booked">Currently Booked</option>
              </Select>
            </Field>
            <Field label="Base City">
              <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Chennai, Mumbai, Kochi…" />
            </Field>
            <Field label="Playing Age Range (optional)">
              <Input value={ageRange} onChange={(e) => setAgeRange(e.target.value)} placeholder="e.g., 22–30" />
            </Field>
            <Field label="Height (optional)">
              <Input value={height} onChange={(e) => setHeight(e.target.value)} placeholder="e.g., 5'10 / 178 cm" />
            </Field>
            <Field label="Visibility">
              <Select className="w-full" value={isPublic ? 'public' : 'private'} onChange={(e) => setIsPublic(e.target.value === 'public')}>
                <option value="public">Visible on Applications &amp; Directory</option>
                <option value="private">Private (only when attached)</option>
              </Select>
            </Field>
          </div>
          <Field label="Headline">
            <Input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="e.g., Feature Actor · Tamil/Hindi Dubbing & 30+ Mimicry Voices" />
          </Field>
          <Field label="Bio & Experience">
            <Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Acting training, dubbing tone versatility, singing genres, live shows…" />
          </Field>
          <div className="space-y-1.5">
            <span className="block font-mono-ui text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Crafts &amp; Talents
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ARTIST_CRAFT_TAGS.map((tag) => {
                const active = roles.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setRoles((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]))}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer inline-flex items-center gap-1 ${
                      active ? 'bg-[var(--accent-primary)] text-white border-transparent' : 'border-[var(--border-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />} {tag}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <span className="block font-mono-ui text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
              Languages Performed
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PERFORMANCE_LANGUAGES.map((lang) => {
                const active = languages.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguages((cur) => (cur.includes(lang) ? cur.filter((x) => x !== lang) : [...cur, lang]))}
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
          <Field label="Vocal Range, Accents &amp; Mimicry Impressions (comma separated)">
            <Input value={vocalSkillsInput} onChange={(e) => setVocalSkillsInput(e.target.value)} placeholder="Baritone, Villain Voice, Madras Tamil, Comedic Mimicry, Melody…" />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="IMDb URL"><Input value={imdb} onChange={(e) => setImdb(e.target.value)} placeholder="https://..." /></Field>
            <Field label="YouTube Channel / Reel"><Input value={youtube} onChange={(e) => setYoutube(e.target.value)} placeholder="https://..." /></Field>
            <Field label="Instagram"><Input value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="https://..." /></Field>
            <Field label="Spotify / Music Link"><Input value={spotify} onChange={(e) => setSpotify(e.target.value)} placeholder="https://..." /></Field>
            <Field label="Website" className="sm:col-span-2"><Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." /></Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditProfileOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Profile</Button>
          </div>
        </form>
      </Modal>

      {/* ADD MEDIA MODAL */}
      <Modal
        open={mediaModalKind !== null}
        onClose={() => setMediaModalKind(null)}
        title={
          mediaModalKind === 'photo'
            ? 'Add Photo / Headshot'
            : mediaModalKind === 'video'
            ? 'Add Video / Showreel'
            : 'Add Song, Dubbing or Mimicry Audio'
        }
      >
        <form onSubmit={handleSaveMedia} className="space-y-3.5">
          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-0.5">
            <button type="button" onClick={() => setMediaMode('upload')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${mediaMode === 'upload' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'}`}>
              Upload File (≤25 MB)
            </button>
            <button type="button" onClick={() => setMediaMode('link')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${mediaMode === 'link' ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs' : 'text-[var(--ink-muted)]'}`}>
              External Link
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Title">
              <Input required value={mediaTitle} onChange={(e) => setMediaTitle(e.target.value)} placeholder={mediaModalKind === 'audio' ? 'e.g., Monsoon Melody Cover / Villain Demo' : 'Title'} />
            </Field>
            <Field label="Category">
              <Select className="w-full" value={mediaCategory} onChange={(e) => setMediaCategory(e.target.value)}>
                {(mediaModalKind === 'photo'
                  ? PHOTO_CATEGORIES
                  : mediaModalKind === 'video'
                  ? VIDEO_CATEGORIES
                  : AUDIO_CATEGORIES
                ).map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Language">
              <Select className="w-full" value={mediaLanguage} onChange={(e) => setMediaLanguage(e.target.value)}>
                {PERFORMANCE_LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </Select>
            </Field>
            <Field label="Year">
              <Input value={mediaYear} onChange={(e) => setMediaYear(e.target.value)} placeholder="2026" />
            </Field>
          </div>

          {mediaModalKind === 'audio' && (
            <Field label="Voice Tone / Mimicry Impression Tag">
              <Input value={mediaImpression} onChange={(e) => setMediaImpression(e.target.value)} placeholder="e.g., Deep narrator, comic elder, romantic classical song" />
            </Field>
          )}

          {mediaMode === 'upload' ? (
            <div className="space-y-2">
              <input
                ref={fileRef}
                type="file"
                accept={
                  mediaModalKind === 'photo'
                    ? 'image/png,image/jpeg,image/webp'
                    : mediaModalKind === 'video'
                    ? 'video/mp4,video/webm,video/quicktime'
                    : 'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/m4a,audio/ogg,audio/opus,audio/aac'
                }
                onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-[var(--ink-secondary)] file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[var(--accent-primary)] file:text-white file:text-xs file:font-semibold file:cursor-pointer"
              />
              {mediaFile && (
                <div className="text-[11px] text-[var(--ink-muted)]">
                  Selected: {mediaFile.name} ({(mediaFile.size / (1024 * 1024)).toFixed(2)} MB)
                </div>
              )}
            </div>
          ) : (
            <Field label={mediaModalKind === 'video' ? 'YouTube / Vimeo / Direct Video URL' : mediaModalKind === 'audio' ? 'Direct MP3 / SoundCloud / Drive Link' : 'Image URL (https://)'}>
              <Input required value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://..." />
            </Field>
          )}

          <Field label="Notes / Context (optional)">
            <Textarea rows={2} value={mediaCaption} onChange={(e) => setMediaCaption(e.target.value)} placeholder="Role, director, mic setup, or audition context…" />
          </Field>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setMediaModalKind(null)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={mediaBusy}>
              {mediaBusy ? 'Saving…' : 'Save to Portfolio'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ADD / EDIT CREDIT MODAL */}
      <Modal open={creditModalOpen} onClose={() => setCreditModalOpen(false)} title={editingCredit ? 'Edit Project Credit' : 'Add Previous Project'}>
        <form onSubmit={handleSaveCredit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Project / Song Title">
              <Input required value={cTitle} onChange={(e) => setCTitle(e.target.value)} placeholder="Film, series, show, or song title" />
            </Field>
            <Field label="Project Type">
              <Select className="w-full" value={cType} onChange={(e) => setCType(e.target.value as ArtistCreditType)}>
                {CREDIT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Role / Character / Credit">
              <Input value={cRole} onChange={(e) => setCRole(e.target.value)} placeholder="e.g., Lead, Dubbing for Villain, Playback Vocal" />
            </Field>
            <Field label="Year">
              <Input value={cYear} onChange={(e) => setCYear(e.target.value)} placeholder="2025" />
            </Field>
            <Field label="Director / Production Banner">
              <Input value={cBanner} onChange={(e) => setCBanner(e.target.value)} placeholder="Optional" />
            </Field>
            <Field label="Language">
              <Select className="w-full" value={cLang} onChange={(e) => setCLang(e.target.value)}>
                {PERFORMANCE_LANGUAGES.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Link to Clip / IMDb / Song (optional)">
            <Input value={cLink} onChange={(e) => setCLink(e.target.value)} placeholder="https://..." />
          </Field>
          <Field label="Notes (optional)">
            <Textarea rows={2} value={cNotes} onChange={(e) => setCNotes(e.target.value)} placeholder="Awards, festival screenings, or voice notes…" />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreditModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">{editingCredit ? 'Update Credit' : 'Add Credit'}</Button>
          </div>
        </form>
      </Modal>

      {/* PHOTO LIGHTBOX */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center p-4 modal-backdrop"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-black/80 text-white flex items-center justify-center cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={lightboxPhoto.url || lightboxPhoto.externalUrl || ''}
              alt={lightboxPhoto.title}
              className="max-h-[85vh] max-w-full rounded-2xl border border-white/20 shadow-2xl"
            />
            <div className="mt-2 text-center text-xs text-white/90 font-semibold">
              {lightboxPhoto.title}
              {lightboxPhoto.caption ? ` — ${lightboxPhoto.caption}` : ''}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
