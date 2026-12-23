import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { ajoPeople } from "./ajo-people";
import { ajoGroups } from "./ajo-groups";
import { ajoMembers } from "./ajo-members";
import { ajoUsers } from "./ajo-users";

export const ajoMemberAccounts = pgTable(
  "ajo_member_accounts",
  {
    id: text("id").primaryKey(),
    personId: text("person_id").references(() => ajoPeople.id, { onDelete: "restrict" }),
    phone: text("phone").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull().default(""),
    pinHash: text("pin_hash").notNull(),
    failedPinAttempts: integer("failed_pin_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    resetTokenHash: text("reset_token_hash"),
    resetExpiresAt: timestamp("reset_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("ajo_member_accounts_phone_unique").on(t.phone),
    index("ajo_member_accounts_person_idx").on(t.personId),
  ],
);

export const ajoMemberSessions = pgTable(
  "ajo_member_sessions",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => ajoMemberAccounts.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    csrfHash: text("csrf_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("ajo_member_sessions_token_unique").on(t.tokenHash),
    index("ajo_member_sessions_account_idx").on(t.accountId),
    index("ajo_member_sessions_expiry_idx").on(t.expiresAt),
  ],
);

export const ajoMemberAccess = pgTable(
  "ajo_member_access",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => ajoMemberAccounts.id, { onDelete: "cascade" }),
    groupId: text("group_id")
      .notNull()
      .references(() => ajoGroups.id, { onDelete: "restrict" }),
    memberId: text("member_id")
      .notNull()
      .references(() => ajoMembers.id, { onDelete: "restrict" }),
    approvedBy: text("approved_by")
      .notNull()
      .references(() => ajoUsers.id, { onDelete: "restrict" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("ajo_member_access_account_group_unique").on(t.accountId, t.groupId),
    index("ajo_member_access_account_idx").on(t.accountId),
    index("ajo_member_access_group_idx").on(t.groupId),
  ],
);

export const ajoMemberJoinRequests = pgTable(
  "ajo_member_join_requests",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => ajoMemberAccounts.id, { onDelete: "restrict" }),
    groupId: text("group_id")
      .notNull()
      .references(() => ajoGroups.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("pending"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by").references(() => ajoUsers.id, { onDelete: "restrict" }),
    memberId: text("member_id").references(() => ajoMembers.id, { onDelete: "restrict" }),
    reason: text("reason").notNull().default(""),
  },
  (t) => [
    uniqueIndex("ajo_member_join_requests_pending_unique")
      .on(t.accountId, t.groupId)
      .where(sql`${t.status} = 'pending'`),
    index("ajo_member_join_requests_status_idx").on(t.status, t.requestedAt),
    index("ajo_member_join_requests_account_idx").on(t.accountId),
  ],
);

export const ajoMemberCorrectionRequests = pgTable(
  "ajo_member_correction_requests",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id")
      .notNull()
      .references(() => ajoMemberAccounts.id, { onDelete: "restrict" }),
    groupId: text("group_id")
      .notNull()
      .references(() => ajoGroups.id, { onDelete: "restrict" }),
    memberId: text("member_id")
      .notNull()
      .references(() => ajoMembers.id, { onDelete: "restrict" }),
    recordMemberId: text("record_member_id")
      .notNull()
      .references(() => ajoMembers.id, { onDelete: "restrict" }),
    recordType: text("record_type").notNull(),
    recordId: text("record_id").notNull(),
    details: text("details").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by").references(() => ajoUsers.id, { onDelete: "restrict" }),
    reviewNote: text("review_note").notNull().default(""),
  },
  (t) => [
    index("ajo_member_correction_requests_status_idx").on(t.status, t.createdAt),
    index("ajo_member_correction_requests_group_idx").on(t.groupId),
    index("ajo_member_correction_requests_account_idx").on(t.accountId),
    uniqueIndex("ajo_member_correction_requests_pending_unique")
      .on(t.accountId, t.groupId, t.recordType, t.recordId)
      .where(sql`${t.status} = 'pending'`),
  ],
);

export const ajoMemberAuthLimits = pgTable("ajo_member_auth_limits", {
  subjectHash: text("subject_hash").primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).defaultNow().notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("ajo_member_auth_limits_updated_idx").on(t.updatedAt)]);
