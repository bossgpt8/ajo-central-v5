export const API_BASE = "";

export type User = { id: string; name: string; email: string; role: string };
export type Member = { id: string; fullName: string; phone?: string | null };
export type Membership = {
  id: string;
  memberId: string;
  collectionNumber: number | null;
  status: string;
  member: Member;
  payouts?: { id: string; status: string }[];
};
export type Group = {
  id: string;
  name: string;
  contributionKobo: string;
  scheduleType: string;
  intervalDays?: number | null;
  firstDueAt: string;
  expectedEndAt?: string | null;
  status: string;
  memberships: Membership[];
};
export type Payment = {
  id: string;
  amountNaira: string;
  receivedAt: string;
  status: string;
  reference?: string | null;
  note?: string | null;
  allocations: { dueAt: string; amountNaira: string; membership: { member: Member } }[];
};
export type Payout = {
  id: string;
  amountNaira: string;
  paidAt: string;
  status: string;
  membership: { member: Member; collectionNumber?: number };
  collectionSlot: { number: number; dueAt: string };
};

const members: Member[] = [
  { id: "member-1", fullName: "Ada Okafor", phone: "0803 000 0001" },
  { id: "member-2", fullName: "Bisi Adeyemi", phone: "0803 000 0002" },
  { id: "member-3", fullName: "Chika Eze", phone: "0803 000 0003" },
  { id: "member-4", fullName: "Dara Yusuf", phone: "0803 000 0004" },
  { id: "member-5", fullName: "Emeka Nwosu", phone: "0803 000 0005" },
];

const groups: Group[] = [
  {
    id: "group-market",
    name: "Market Women Ajo",
    contributionKobo: "500000",
    scheduleType: "WEEKLY",
    firstDueAt: "2026-11-20T09:00:00.000Z",
    expectedEndAt: "2026-12-18T09:00:00.000Z",
    status: "ACTIVE",
    memberships: members.slice(0, 4).map((member, index) => ({
      id: `market-${index + 1}`,
      memberId: member.id,
      collectionNumber: index + 1,
      status: "ACTIVE",
      member,
      payouts: index === 0 ? [{ id: "payout-1", status: "PAID" }] : [],
    })),
  },
  {
    id: "group-daily",
    name: "Daily Savers",
    contributionKobo: "200000",
    scheduleType: "DAILY",
    firstDueAt: "2026-11-27T09:00:00.000Z",
    expectedEndAt: "2026-12-01T09:00:00.000Z",
    status: "ACTIVE",
    memberships: members.slice(0, 3).map((member, index) => ({
      id: `daily-${index + 1}`,
      memberId: member.id,
      collectionNumber: index + 1,
      status: "ACTIVE",
      member,
      payouts: [],
    })),
  },
  {
    id: "group-family",
    name: "Family Circle",
    contributionKobo: "1000000",
    scheduleType: "MONTHLY",
    firstDueAt: "2026-12-01T09:00:00.000Z",
    expectedEndAt: "2027-04-01T09:00:00.000Z",
    status: "UPCOMING",
    memberships: members.slice(1, 5).map((member, index) => ({
      id: `family-${index + 1}`,
      memberId: member.id,
      collectionNumber: index + 1,
      status: "ACTIVE",
      member,
      payouts: [],
    })),
  },
];

const home = {
  recent: [
    {
      id: "receipt-1",
      groupId: "group-market",
      groupName: "Market Women Ajo",
      memberName: "Ada Okafor",
      amountNaira: "5000",
      receivedAt: "2026-11-26T10:00:00.000Z",
    },
    {
      id: "receipt-2",
      groupId: "group-market",
      groupName: "Market Women Ajo",
      memberName: "Bisi Adeyemi",
      amountNaira: "5000",
      receivedAt: "2026-11-25T10:00:00.000Z",
    },
  ],
  groups: 3,
  members: 11,
  expectedNaira: "66000",
  receivedNaira: "52000",
  paidOutNaira: "25000",
  outstandingNaira: "14000",
  memberCreditNaira: "4500",
  overdueCount: 1,
  dueTodayCount: 1,
  owing: [
    {
      groupId: "group-market",
      groupName: "Market Women Ajo",
      membershipId: "market-2",
      memberName: "Bisi Adeyemi",
      dueAt: "2026-11-26T09:00:00.000Z",
      amountNaira: "5000",
      status: "OVERDUE",
    },
    {
      groupId: "group-daily",
      groupName: "Daily Savers",
      membershipId: "daily-2",
      memberName: "Bisi Adeyemi",
      dueAt: "2026-11-27T09:00:00.000Z",
      amountNaira: "2000",
      status: "DUE_TODAY",
    },
  ],
  nextCollections: [
    { groupName: "Market Women Ajo", number: 2, dueAt: "2026-11-27T09:00:00.000Z", members: ["Bisi Adeyemi"] },
    { groupName: "Daily Savers", number: 1, dueAt: "2026-11-28T09:00:00.000Z", members: ["Ada Okafor"] },
  ],
};

export function readToken() {
  return typeof window === "undefined" ? "" : sessionStorage.getItem("ajo_token") || "";
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (options.method && options.method.toUpperCase() !== "GET") {
    throw new Error("This is a visual demo. Changes are not saved.");
  }

  if (path === "/api/auth/me") {
    return { user: { id: "demo-owner", name: "Demo Owner", email: "owner@example.test", role: "OWNER" } } as T;
  }
  if (path === "/api/home") return home as T;
  if (path === "/api/groups") return groups as T;
  if (path === "/api/members") {
    return members.map((member) => ({
      ...member,
      memberships: groups.flatMap((group) => group.memberships).filter((membership) => membership.memberId === member.id),
    })) as T;
  }
  if (path.startsWith("/api/reports")) {
    return {
      totals: {
        contributionsNaira: "52000",
        contributionRecords: 14,
        payoutsNaira: "25000",
        payoutRecords: 5,
        differenceNaira: "27000",
      },
      groups: groups.map((group) => ({
        groupId: group.id,
        groupName: group.name,
        status: group.status,
        activeMembers: group.memberships.length,
        contributionsNaira: group.id === "group-market" ? "32000" : "10000",
        payoutsNaira: group.id === "group-market" ? "25000" : "0",
        differenceNaira: group.id === "group-market" ? "7000" : "10000",
      })),
      contributions: [],
      payouts: [],
    } as T;
  }
  if (path.endsWith("/contributions")) {
    const group = groups.find((item) => path.includes(item.id));
    const paymentRows: Payment[] = [{
      id: "receipt-1",
      amountNaira: group?.id === "group-daily" ? "2000" : "5000",
      receivedAt: "2026-11-26T10:00:00.000Z",
      status: "APPROVED",
      reference: "DEMO-001",
      allocations: [{ dueAt: "2026-11-26T09:00:00.000Z", amountNaira: "5000", membership: { member: members[0] } }],
    }];
    return paymentRows as T;
  }
  if (path.endsWith("/payouts")) {
    return [{
      id: "payout-1",
      amountNaira: "25000",
      paidAt: "2026-11-22T10:00:00.000Z",
      status: "PAID",
      membership: { member: members[0], collectionNumber: 1 },
      collectionSlot: { number: 1, dueAt: "2026-11-22T09:00:00.000Z" },
    }] as T;
  }
  if (path.endsWith("/schedule")) {
    return {
      slots: [1, 2, 3, 4].map((number) => ({
        id: `slot-${number}`,
        number,
        dueAt: `2026-11-${26 + number}T09:00:00.000Z`,
        members: number === 1 ? [{ membershipId: "market-1", name: "Ada Okafor", collected: true }] : [],
      })),
    } as T;
  }
  return [] as T;
}

export function naira(value: string | number | bigint) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 }).format(Number(value));
}

export function koboToNaira(kobo: string) {
  return naira(Number(kobo) / 100);
}

export function dateLabel(value?: string | null) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
}
