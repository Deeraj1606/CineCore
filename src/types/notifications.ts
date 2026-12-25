export type NotificationKind =
  | 'join_request'
  | 'join_decision'
  | 'script_comment'
  | 'opportunity_application'
  | 'application_status'
  | 'role_update'
  | 'info';

export interface StudioNotification {
  id: string;
  recipientUid: string;
  kind: NotificationKind;
  title: string;
  body: string;
  projectId?: string | null;
  targetPage: string;
  actorName: string;
  metadata: Record<string, unknown>;
  isRead: boolean;
  createdAt: string;
}
