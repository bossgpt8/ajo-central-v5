import type { AjoUser } from '@workspace/api-client-react';

/** Explicit grant keys. The server is authoritative; these only hide controls the person cannot use. */
export const PERMISSIONS = [
  { key: 'view', label: 'View assigned groups', detail: 'See groups, members and balances for the groups ticked below.' },
  { key: 'manage_groups', label: 'Group administration', detail: 'Create and edit group details. Financial policy choices stay with the owner.' },
  { key: 'manage_members', label: 'Member administration', detail: 'Add and edit memberships, suspend. Joins, exits and reactivation stay with the owner.' },
  { key: 'arrange_numbers', label: 'Collection number arrangement', detail: 'Assign and move unlocked collection numbers.' },
  { key: 'approve_receipts', label: 'Receipt approval', detail: 'Record contributions, advances, organiser fees and credit use.' },
  { key: 'reverse_receipts', label: 'Contribution corrections', detail: 'Correct covered dates, cancel receipts made in error, record actual refunds.' },
  { key: 'confirm_payouts', label: 'Payout confirmation', detail: 'Record money actually paid to a recipient.' },
  { key: 'shortfall_payouts', label: 'Payout with contribution shortfall', detail: 'Administrators only; restricted staff can never do this. Requires a shortfall acknowledgement each time.' },
  { key: 'reverse_payouts', label: 'Payout reversal', detail: 'Reverse a payout recorded in error or record money returned.' },
  { key: 'view_reports', label: 'Reports', detail: 'See report totals for assigned groups.' },
  { key: 'export', label: 'Exports', detail: 'Download CSV files containing member details.' },
  { key: 'view_activity', label: 'Activity viewing', detail: 'Read the audit history for assigned groups.' },
  { key: 'manage_staff', label: 'Staff management', detail: 'Invite and update staff. Cannot grant powers they do not hold.' },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]['key'];

export function isOwner(user: AjoUser | undefined): boolean {
  return !!user && user.role === 'owner' && user.status === 'active';
}

export function can(user: AjoUser | undefined, perm: PermissionKey, groupId?: string): boolean {
  if (!user || user.status !== 'active') return false;
  if (user.role === 'owner') return true;
  if (groupId && !user.groupIds.includes(groupId)) return false;
  if (perm === 'shortfall_payouts' && user.role === 'staff') return false;
  return user.permissions.includes(perm);
}

export function roleLabel(role: string): string {
  if (role === 'owner') return 'Owner';
  if (role === 'admin') return 'Administrator';
  return 'Staff';
}
