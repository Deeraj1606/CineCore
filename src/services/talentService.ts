import { CINECORE_MEDIA_BUCKET, callCineCoreSync, supabaseStorage } from '../lib/supabase';
import {
  ApplicationStatus,
  ArtistMediaItem,
  ArtistMediaKind,
  ArtistProfile,
  OpportunityApplication,
  OpportunityListing,
  OpportunityPortfolioSnapshot,
} from '../types/talent';

export const MAX_ARTIST_MEDIA_BYTES = 25 * 1024 * 1024; // 25 MB (free-tier safe)

export async function fetchArtistProfile(uid?: string): Promise<ArtistProfile | null> {
  const res = await callCineCoreSync<{ profile: ArtistProfile | null }>(
    'get_artist_profile',
    {},
    { expectedUid: uid }
  );
  return res.profile || null;
}

export async function saveArtistProfile(
  profile: Omit<ArtistProfile, 'media'>,
  uid?: string
): Promise<ArtistProfile> {
  const res = await callCineCoreSync<{ profile: ArtistProfile }>(
    'upsert_artist_profile',
    { profile },
    { expectedUid: uid }
  );
  return res.profile;
}

/** Upload photo, video clip, song, dubbing sample, or mimicry audio to private Supabase Storage. */
export async function uploadArtistMediaFile(params: {
  ownerId: string;
  file: File;
  kind: ArtistMediaKind;
  category: string;
  title: string;
  language: string;
  impressionTag: string;
  year: string;
  durationSec: number;
  caption: string;
}): Promise<ArtistMediaItem> {
  if (!supabaseStorage) {
    throw new Error('Supabase Storage is not configured.');
  }
  const { file, ownerId } = params;
  if (file.size > MAX_ARTIST_MEDIA_BYTES) {
    throw new Error(`"${file.name}" exceeds the 25 MB upload limit.`);
  }
  const mimeType = (file.type || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (mimeType === 'image/svg+xml') {
    throw new Error('SVG uploads are blocked for security. Please use PNG, JPEG, or WebP.');
  }

  const ticket = await callCineCoreSync<{ storagePath: string; token: string; bucket: string }>(
    'create_artist_upload_url',
    {
      mediaKind: params.kind,
      fileName: file.name,
      mimeType,
      sizeBytes: file.size,
    },
    { expectedUid: ownerId }
  );

  let uploaded = false;
  try {
    const { error } = await supabaseStorage.storage
      .from(ticket.bucket || CINECORE_MEDIA_BUCKET)
      .uploadToSignedUrl(ticket.storagePath, ticket.token, file, {
        contentType: mimeType,
        upsert: false,
      });
    if (error) throw error;
    uploaded = true;

    const reg = await callCineCoreSync<{ item: ArtistMediaItem }>(
      'register_artist_media',
      {
        kind: params.kind,
        category: params.category,
        title: params.title,
        language: params.language,
        impressionTag: params.impressionTag,
        year: params.year,
        durationSec: params.durationSec,
        storagePath: ticket.storagePath,
        mimeType,
        sizeBytes: file.size,
        caption: params.caption,
      },
      { expectedUid: ownerId }
    );
    return reg.item;
  } catch (err) {
    if (uploaded) {
      await callCineCoreSync(
        'delete_artist_orphan',
        { storagePath: ticket.storagePath },
        { expectedUid: ownerId }
      ).catch(() => {});
    }
    throw err;
  }
}

/** Add an external media link (YouTube showreel, Vimeo, SoundCloud/Drive audio, etc.). */
export async function registerArtistMediaLink(params: {
  ownerId: string;
  kind: ArtistMediaKind;
  category: string;
  title: string;
  language: string;
  impressionTag: string;
  year: string;
  durationSec: number;
  externalUrl: string;
  caption: string;
}): Promise<ArtistMediaItem> {
  const res = await callCineCoreSync<{ item: ArtistMediaItem }>(
    'register_artist_media',
    {
      kind: params.kind,
      category: params.category,
      title: params.title,
      language: params.language,
      impressionTag: params.impressionTag,
      year: params.year,
      durationSec: params.durationSec,
      externalUrl: params.externalUrl,
      mimeType: 'text/uri-list',
      sizeBytes: 0,
      caption: params.caption,
    },
    { expectedUid: params.ownerId }
  );
  return res.item;
}

export async function removeArtistMedia(mediaId: string, ownerId?: string): Promise<void> {
  await callCineCoreSync('delete_artist_media', { mediaId }, { expectedUid: ownerId });
}

export async function fetchOpportunities(
  filters: { category?: string; language?: string; q?: string } = {},
  uid?: string
): Promise<OpportunityListing[]> {
  const res = await callCineCoreSync<{ opportunities: OpportunityListing[] }>(
    'list_opportunities',
    filters,
    { expectedUid: uid }
  );
  return res.opportunities || [];
}

export async function saveOpportunity(
  opportunity: OpportunityListing,
  uid?: string
): Promise<OpportunityListing> {
  const res = await callCineCoreSync<{ opportunity: OpportunityListing }>(
    'upsert_opportunity',
    { opportunity },
    { expectedUid: uid }
  );
  return res.opportunity;
}

export async function removeOpportunity(opportunityId: string, uid?: string): Promise<void> {
  await callCineCoreSync('delete_opportunity', { opportunityId }, { expectedUid: uid });
}

export async function submitOpportunityApplication(params: {
  opportunityId: string;
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  coverNote: string;
  attachedMediaIds: string[];
  portfolioSnapshot: OpportunityPortfolioSnapshot;
  uid?: string;
}): Promise<OpportunityApplication> {
  const res = await callCineCoreSync<{ application: OpportunityApplication }>(
    'apply_opportunity',
    {
      opportunityId: params.opportunityId,
      applicantName: params.applicantName,
      applicantEmail: params.applicantEmail,
      applicantPhone: params.applicantPhone,
      coverNote: params.coverNote,
      attachedMediaIds: params.attachedMediaIds,
      portfolioSnapshot: params.portfolioSnapshot,
    },
    { expectedUid: params.uid }
  );
  return res.application;
}

export async function fetchMyApplications(uid?: string): Promise<OpportunityApplication[]> {
  const res = await callCineCoreSync<{ applications: OpportunityApplication[] }>(
    'list_my_applications',
    {},
    { expectedUid: uid }
  );
  return res.applications || [];
}

export async function fetchOpportunityApplicants(
  opportunityId: string,
  uid?: string
): Promise<OpportunityApplication[]> {
  const res = await callCineCoreSync<{ applications: OpportunityApplication[] }>(
    'list_opportunity_applicants',
    { opportunityId },
    { expectedUid: uid }
  );
  return res.applications || [];
}

export async function updateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
  uid?: string
): Promise<void> {
  await callCineCoreSync(
    'review_opportunity_application',
    { applicationId, status },
    { expectedUid: uid }
  );
}

export async function withdrawOpportunityApplication(
  applicationId: string,
  uid?: string
): Promise<void> {
  await callCineCoreSync('withdraw_application', { applicationId }, { expectedUid: uid });
}
