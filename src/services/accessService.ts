import { callCineCoreSync } from '../lib/supabase';
import {
  ContactDirectoryEntry,
  JoinRequestRecord,
  ProjectInviteInfo,
  ProjectMemberRecord,
  RolePermissions,
  ScriptCommentRecord,
  StudioProfile,
  StudioRole,
} from '../types/access';

export async function fetchMyStudioProfile(expectedUid?: string): Promise<StudioProfile | null> {
  const res = await callCineCoreSync<{ profile: StudioProfile | null }>(
    'get_my_profile',
    {},
    { expectedUid }
  );
  return res.profile || null;
}

export async function saveStudioOnboarding(
  profile: Omit<StudioProfile, 'uid' | 'updatedAt'>,
  expectedUid?: string
): Promise<StudioProfile> {
  const res = await callCineCoreSync<{ profile: StudioProfile }>(
    'complete_onboarding',
    { profile },
    { expectedUid }
  );
  return res.profile;
}

export async function fetchProjectMembers(
  projectId: string,
  expectedUid?: string
): Promise<ProjectMemberRecord[]> {
  const res = await callCineCoreSync<{ members: ProjectMemberRecord[] }>(
    'list_project_members',
    { projectId },
    { expectedUid }
  );
  return res.members || [];
}

export async function ensureProjectInviteCode(
  projectId: string,
  expectedUid?: string
): Promise<ProjectInviteInfo> {
  const res = await callCineCoreSync<{ invite: ProjectInviteInfo }>(
    'ensure_invite_code',
    { projectId },
    { expectedUid }
  );
  return res.invite;
}

export async function rotateProjectInviteCode(
  projectId: string,
  expectedUid?: string
): Promise<ProjectInviteInfo> {
  const res = await callCineCoreSync<{ invite: ProjectInviteInfo }>(
    'rotate_invite_code',
    { projectId },
    { expectedUid }
  );
  return res.invite;
}

export async function toggleProjectInviteCode(
  projectId: string,
  active: boolean,
  expectedUid?: string
): Promise<ProjectInviteInfo> {
  const res = await callCineCoreSync<{ invite: ProjectInviteInfo }>(
    'toggle_invite_code',
    { projectId, active },
    { expectedUid }
  );
  return res.invite;
}

/** Submits a join request using a secret project code — NEVER exposes project title before approval. */
export async function submitJoinRequestByCode(params: {
  secretCode: string;
  requestedRole: StudioRole;
  specialty: string;
  message: string;
  expectedUid?: string;
}): Promise<{ ok: boolean; status: 'pending' }> {
  return callCineCoreSync<{ ok: boolean; status: 'pending' }>(
    'request_join_by_code',
    {
      secretCode: params.secretCode,
      requestedRole: params.requestedRole,
      specialty: params.specialty,
      message: params.message,
    },
    { expectedUid: params.expectedUid }
  );
}

export async function fetchJoinRequests(
  projectId: string,
  expectedUid?: string
): Promise<JoinRequestRecord[]> {
  const res = await callCineCoreSync<{ requests: JoinRequestRecord[] }>(
    'list_join_requests',
    { projectId },
    { expectedUid }
  );
  return res.requests || [];
}

export async function reviewJoinRequest(params: {
  projectId: string;
  requestId: string;
  decision: 'approved' | 'rejected';
  assignedRole?: StudioRole;
  specialty?: string;
  permissions?: Partial<RolePermissions>;
  expectedUid?: string;
}): Promise<void> {
  await callCineCoreSync(
    'review_join_request',
    {
      projectId: params.projectId,
      requestId: params.requestId,
      decision: params.decision,
      assignedRole: params.assignedRole,
      specialty: params.specialty,
      permissions: params.permissions,
    },
    { expectedUid: params.expectedUid }
  );
}

export async function updateProjectMember(params: {
  projectId: string;
  userId: string;
  role: StudioRole;
  specialty: string;
  permissions: Partial<RolePermissions>;
  status?: 'active' | 'suspended';
  expectedUid?: string;
}): Promise<void> {
  await callCineCoreSync(
    'update_member_role',
    {
      projectId: params.projectId,
      userId: params.userId,
      role: params.role,
      specialty: params.specialty,
      permissions: params.permissions,
      status: params.status || 'active',
    },
    { expectedUid: params.expectedUid }
  );
}

export async function removeProjectMember(
  projectId: string,
  userId: string,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync('remove_member', { projectId, userId }, { expectedUid });
}

export async function fetchRoleContacts(
  projectId?: string,
  expectedUid?: string
): Promise<ContactDirectoryEntry[]> {
  const res = await callCineCoreSync<{ contacts: ContactDirectoryEntry[] }>(
    'list_contacts',
    projectId ? { projectId } : {},
    { expectedUid }
  );
  return res.contacts || [];
}

export async function fetchScriptComments(
  projectId: string,
  sceneId?: string,
  expectedUid?: string
): Promise<ScriptCommentRecord[]> {
  const res = await callCineCoreSync<{ comments: ScriptCommentRecord[] }>(
    'list_script_comments',
    sceneId ? { projectId, sceneId } : { projectId },
    { expectedUid }
  );
  return res.comments || [];
}

export async function postScriptComment(params: {
  projectId: string;
  sceneId: string;
  blockId?: string | null;
  body: string;
  expectedUid?: string;
}): Promise<ScriptCommentRecord> {
  const res = await callCineCoreSync<{ comment: ScriptCommentRecord }>(
    'add_script_comment',
    {
      projectId: params.projectId,
      sceneId: params.sceneId,
      blockId: params.blockId || null,
      body: params.body,
    },
    { expectedUid: params.expectedUid }
  );
  return res.comment;
}

export async function toggleScriptCommentResolved(
  projectId: string,
  commentId: string,
  resolved: boolean,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync(
    'resolve_script_comment',
    { projectId, commentId, resolved },
    { expectedUid }
  );
}

export async function removeScriptComment(
  projectId: string,
  commentId: string,
  expectedUid?: string
): Promise<void> {
  await callCineCoreSync(
    'delete_script_comment',
    { projectId, commentId },
    { expectedUid }
  );
}
