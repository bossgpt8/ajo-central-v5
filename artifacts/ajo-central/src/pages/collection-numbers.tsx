import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { LockKeyhole, MoveVertical, Unlock } from 'lucide-react';
import type { AjoMember } from '@workspace/api-client-react';
import { useLookups, useWs } from '@/lib/ws';
import { can, isOwner } from '@/lib/access';
import { formatDate, formatKobo } from '@/lib/money';
import { ActionForm, Empty, Field, PageHead, ReasonField, Status, requireReason } from '@/components/ajo';

function MoveForm({ member, onClose }: { member: AjoMember; onClose: () => void }) {
  const [slot, setSlot] = useState(String(member.slot));
  const [reason, setReason] = useState('');
  return (
    <ActionForm title={`Move ${member.name}'s number`} onClose={onClose}
      intro="Numbers are set by hand. Sharing a number means sharing that pot equally. The next screen shows the effect on collection dates and expected payouts; a change that breaks equal payouts is refused."
      build={() => {
        const n = Number(slot);
        if (!Number.isInteger(n) || n < 1 || n > 366) return 'Enter a number from 1 to 366.';
        if (n === member.slot) return 'That is already the member\u2019s number.';
        return requireReason(reason) ?? { action: 'assign_slot', groupId: member.groupId, memberId: member.id, slot: n, reason: reason.trim() };
      }}>
      <Field id="slot-new" label={`New collection number (now ${member.slot})`}><input id="slot-new" type="number" min={1} max={366} value={slot} onChange={(e) => setSlot(e.target.value)} data-testid="input-new-slot" /></Field>
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
}

function UnlockForm({ member, onClose }: { member: AjoMember; onClose: () => void }) {
  const [reason, setReason] = useState('');
  return (
    <ActionForm title={`Unlock ${member.name}'s number`} onClose={onClose} danger
      intro="Owner approval. A number cannot be unlocked while any payout payment to this member is still recorded and not reversed."
      build={() => requireReason(reason) ?? { action: 'unlock_slot', groupId: member.groupId, memberId: member.id, reason: reason.trim() }}>
      <ReasonField value={reason} onChange={setReason} />
    </ActionForm>
  );
}

export default function CollectionNumbersPage() {
  const ws = useWs();
  const L = useLookups();
  const groups = ws.groups.filter((g) => g.status !== 'archived');
  const [groupId, setGroupId] = useState(groups[0]?.id ?? '');
  const [move, setMove] = useState<AjoMember | null>(null);
  const [unlock, setUnlock] = useState<AjoMember | null>(null);
  const cycle = groupId ? L.activeCycle(groupId) : undefined;
  const slots = useMemo(() => {
    const map = new Map<number, AjoMember[]>();
    ws.members.filter((m) => m.groupId === groupId && m.status !== 'exited').forEach((m) => map.set(m.slot, [...(map.get(m.slot) ?? []), m]));
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [ws.members, groupId]);
  const ent = (memberId: string) => ws.entitlements.find((e) => e.memberId === memberId && (!cycle || e.cycleId === cycle.id));
  const arrange = can(ws.user, 'arrange_numbers', groupId);

  return (
    <>
      <PageHead title="Collection numbers" subtitle="Turns are given by hand. More than one person can share a number; they split that pot equally." />
      <div className="ajo-toolbar">
        <select className="ajo-search" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group" data-testid="select-numbers-group">{groups.length === 0 && <option value="">No groups</option>}{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </div>
      {slots.length === 0 ? <div className="ajo-card"><Empty title="No members in this group" detail="Add members first; each gets a collection number." action={<Link href="/members" className="ajo-btn">Go to members</Link>} /></div> : (
        <div className="ajo-grid two">
          {slots.map(([slot, people]) => {
            const e0 = ent(people[0].id);
            return (
              <section key={slot} className="ajo-card" data-testid={`card-slot-${slot}`}>
                <div className="ajo-section-head">
                  <div><div className="ajo-small-caps">Number</div><div style={{ font: "600 34px/1 'Newsreader', serif" }}>{slot}</div></div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="ajo-row-detail" style={{ marginTop: 0 }}>{e0 ? `Collects ${formatDate(e0.collectionDate)}` : 'No date in a running cycle'}</div>
                    {people.length > 1 && <Status kind="neutral">{`Shared by ${people.length}`}</Status>}
                  </div>
                </div>
                <div className="ajo-list">
                  {people.map((m) => { const e = ent(m.id); return (
                    <div key={m.id} className="ajo-list-row">
                      <div className="ajo-row-main"><Link href={`/members/${m.id}`} className="ajo-row-title">{m.name}</Link><div className="ajo-row-detail">{e ? `Share ${formatKobo(e.gross)} gross · ${formatKobo(e.net)} net` : 'No share yet'}</div></div>
                      <div className="ajo-actions" style={{ flexWrap: 'nowrap' }}>
                        {e?.locked ? <Status kind="warn">Locked</Status> : arrange && <button className="ajo-btn small soft" onClick={() => setMove(m)} data-testid={`button-move-${m.id}`}><MoveVertical size={15} />Move</button>}
                        {e?.locked && isOwner(ws.user) && <button className="ajo-btn small secondary" onClick={() => setUnlock(m)} data-testid={`button-unlock-${m.id}`}><Unlock size={15} />Unlock</button>}
                      </div>
                    </div>); })}
                </div>
                {people.some((m) => ent(m.id)?.locked) && <p className="ajo-help" style={{ marginTop: 10 }}><LockKeyhole size={13} style={{ verticalAlign: 'middle' }} /> A locked member has been paid. Other people on this number can still be moved on their own.</p>}
              </section>
            );
          })}
        </div>
      )}
      {move && <MoveForm member={move} onClose={() => setMove(null)} />}
      {unlock && <UnlockForm member={unlock} onClose={() => setUnlock(null)} />}
    </>
  );
}
