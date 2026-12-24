import { useState } from 'react';
import { Copy, Pencil, ShieldCheck, UserPlus } from 'lucide-react';
import { useGetAjoIdentityLinks, type AjoIdentityLink, type AjoUser } from '@workspace/api-client-react';
import { useWs } from '@/lib/ws';
import { PERMISSIONS, can, isOwner, roleLabel } from '@/lib/access';
import { ActionForm, Empty, Field, PageHead, ReasonField, SectionHead, Status } from '@/components/ajo';
import { useCommand } from '@/components/command';
import { SoundEffectsToggle } from '@/components/sound-effects';

function StaffForm({ staff, onClose }: { staff?: AjoUser; onClose: () => void }) {
  const ws = useWs();
  const me = ws.user;
  const [name, setName] = useState(staff?.name ?? '');
  const [email, setEmail] = useState(staff?.email ?? '');
  const [role, setRole] = useState<string>(staff?.role ?? '');
  const [status, setStatus] = useState<string>(staff?.status ?? 'invited');
  const [perms, setPerms] = useState<string[]>(staff?.permissions ?? []);
  const [groups, setGroups] = useState<string[]>(staff?.groupIds ?? []);
  const [reason, setReason] = useState('');
  const owner = isOwner(me);
  const mayGrant = (k: string) => owner || me.permissions.includes(k);
  const toggle = (list: string[], set: (v: string[]) => void, id: string, on: boolean) => set(on ? [...list, id] : list.filter((x) => x !== id));
  return (
    <ActionForm title={staff ? `Update ${staff.name}` : 'Invite a staff member'} onClose={onClose} wide
      intro="The person can see only the groups selected below. They must verify a sign-in with this exact email; the owner then approves their access."
      build={() => {
        if (!name.trim()) return 'Enter the name.';
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Enter a valid email address.';
        if (role !== 'admin' && role !== 'staff') return 'Choose administrator or staff.';
        if (!groups.length) return 'Tick at least one group this person may see.';
        if (perms.some((p) => !mayGrant(p))) return 'You cannot grant a power you do not hold yourself.';
        if (staff && reason.trim().length < 4) return 'Write a short reason for this change.';
        const user = { id: staff?.id ?? '', name: name.trim(), email: email.trim().toLowerCase(), role, status: staff ? status : 'invited', permissions: perms, groupIds: groups } as AjoUser;
        return { action: staff ? 'update_staff' : 'invite_staff', staff: user, reason: reason.trim() || undefined };
      }}>
      <div className="ajo-form-row">
        <Field id="st-name" label="Name"><input id="st-name" value={name} onChange={(e) => setName(e.target.value)} data-testid="input-staff-name" /></Field>
        <Field id="st-email" label="Email address"><input id="st-email" type="email" value={email} disabled={!!staff} onChange={(e) => setEmail(e.target.value)} data-testid="input-staff-email" /></Field>
      </div>
      <div className="ajo-form-row">
        <Field id="st-role" label="Role"><select id="st-role" value={role} onChange={(e) => setRole(e.target.value)} data-testid="select-staff-role"><option value="">Choose...</option><option value="admin">Administrator</option><option value="staff">Staff</option></select></Field>
        {staff && <Field id="st-status" label="Access"><select id="st-status" value={status} onChange={(e) => setStatus(e.target.value)} data-testid="select-staff-status"><option value="invited">Invited, not yet signed up</option><option value="active">Active</option><option value="suspended">Suspended (cannot sign in to the book)</option></select></Field>}
      </div>
      <div className="ajo-field"><label>Groups this person can see</label>
        {ws.groups.length === 0 ? <p className="ajo-help">No groups yet.</p> : ws.groups.map((g) => (
          <label key={g.id} className="ajo-permission" style={{ display: 'flex', gap: 10, padding: '6px 0' }}><input type="checkbox" checked={groups.includes(g.id)} onChange={(e) => toggle(groups, setGroups, g.id, e.target.checked)} data-testid={`checkbox-staff-group-${g.id}`} /><span>{g.name}</span></label>))}
      </div>
      <div className="ajo-field"><label>Powers</label>
        {PERMISSIONS.map((p) => { const off = !mayGrant(p.key) || (p.key === 'shortfall_payouts' && role === 'staff'); return (
          <label key={p.key} className="ajo-permission" style={{ display: 'flex', gap: 10, padding: '7px 0', opacity: off ? 0.55 : 1 }}>
            <input type="checkbox" disabled={off} checked={perms.includes(p.key)} onChange={(e) => toggle(perms, setPerms, p.key, e.target.checked)} data-testid={`checkbox-perm-${p.key}`} />
            <span><b>{p.label}</b><br /><small className="ajo-help">{p.detail}{off && !mayGrant(p.key) ? ' You do not hold this power.' : ''}</small></span>
          </label>); })}
      </div>
      {staff && <ReasonField value={reason} onChange={setReason} />}
    </ActionForm>
  );
}

function IdentityLinkDecisionForm({ request, decision, onClose }: {
  request: AjoIdentityLink;
  decision: 'approve_firebase_link' | 'reject_firebase_link';
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const approve = decision === 'approve_firebase_link';
  return (
    <ActionForm
      title={approve ? 'Approve sign-in' : 'Reject sign-in'}
      onClose={onClose}
      danger={!approve}
      intro={`${request.name} (${request.email}) requested access as ${roleLabel(request.role)}. ${approve ? 'Approving links this verified sign-in to the existing AJO account.' : 'Rejecting keeps the AJO account unchanged and denies this sign-in.'}`}
      build={() => reason.trim().length < 4
        ? 'Write a reason of at least 4 characters.'
        : { action: decision, targetUserId: request.userId, reason: reason.trim() }}
    >
      <div className="ajo-form-card">
        <b>Requested</b><br />
        <span>{new Date(request.requestedAt).toLocaleString()}</span>
        <p className="ajo-help" style={{ marginBottom: 0 }}>No financial information is included in this request.</p>
      </div>
      <ReasonField value={reason} onChange={setReason} placeholder="Explain why this account is approved or rejected" />
    </ActionForm>
  );
}

function IdentityLinkRequests() {
  const ws = useWs();
  const owner = isOwner(ws.user);
  const query = useGetAjoIdentityLinks({
    query: {
      enabled: owner,
      refetchInterval: 30_000,
      refetchOnWindowFocus: true,
    },
  });
  const [selected, setSelected] = useState<{ request: AjoIdentityLink; decision: 'approve_firebase_link' | 'reject_firebase_link' } | null>(null);
  if (!owner) return null;
  return (
    <section className="ajo-card ajo-section ajo-approval-panel">
      <SectionHead title="Pending sign-in approvals" detail="Review invited people before they can open an AJO account." />
      <div className="ajo-notice ajo-approval-explainer"><ShieldCheck size={18} /><span><b>Owner review only.</b> These requests are for account access, not contributions or payouts. No savings data is included.</span></div>
      {query.isLoading ? (
        <div className="ajo-approval-skeleton" aria-busy="true" aria-label="Checking account requests">{[0, 1].map((i) => <div className="ajo-card tight" key={i}><div className="ajo-skeleton" /><div className="ajo-skeleton short" /><div className="ajo-skeleton short" /></div>)}</div>
      ) : query.error ? (
        <div className="ajo-approval-error"><div className="ajo-notice error" role="alert">Could not load account requests. Your financial records are not affected. Check your connection and retry.</div><button className="ajo-btn secondary small" onClick={() => void query.refetch()} data-testid="button-retry-account-requests">Retry</button></div>
      ) : query.data?.requests.length ? (
        <div className="ajo-approval-list">
          {query.data.requests.map((request) => (
            <article className="ajo-approval-card" key={request.userId} data-testid={`row-identity-link-${request.userId}`}>
              <div className="ajo-approval-card-head">
                <span className="ajo-approval-avatar">{request.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
                <div className="ajo-row-main"><div className="ajo-row-title">{request.name}</div><div className="ajo-row-detail">{request.email}</div></div>
                <Status kind="warn">Needs review</Status>
              </div>
              <div className="ajo-approval-meta"><span>{roleLabel(request.role)}</span><span>Requested {new Date(request.requestedAt).toLocaleDateString()}</span></div>
              <p className="ajo-approval-copy">Approving links this verified sign-in to the invited AJO account. Check the name and email carefully.</p>
              <div className="ajo-actions ajo-approval-actions">
                <button className="ajo-btn" onClick={() => setSelected({ request, decision: 'approve_firebase_link' })} data-testid={`button-approve-identity-${request.userId}`}>Review and approve</button>
                <button className="ajo-btn danger" onClick={() => setSelected({ request, decision: 'reject_firebase_link' })} data-testid={`button-reject-identity-${request.userId}`}>Reject request</button>
              </div>
            </article>
          ))}
        </div>
      ) : <Empty title="No pending sign-in requests" detail="You are up to date. Requests appear after an invited person verifies their email." />}
      {selected && <IdentityLinkDecisionForm request={selected.request} decision={selected.decision} onClose={() => setSelected(null)} />}
    </section>
  );
}

export function AdministratorsPage() {
  const ws = useWs();
  const [form, setForm] = useState<AjoUser | 'new' | null>(null);
  const manage = can(ws.user, 'manage_staff');
  const list = [...ws.administrators].sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.name.localeCompare(b.name)));
  return (
    <>
      <PageHead title="People and access" subtitle="Choose who can open the book and which groups they can see."
        actions={manage ? <button className="ajo-btn" onClick={() => setForm('new')} data-testid="button-invite-staff"><UserPlus size={17} />Invite</button> : undefined} />
      {isOwner(ws.user) && <IdentityLinkRequests />}
      {list.length === 0 ? <div className="ajo-card"><Empty title="Nobody listed" /></div> : (
        <div className="ajo-table-wrap"><table className="ajo-table">
          <thead><tr><th>Name</th><th>Role</th><th>Groups</th><th>Powers</th><th>Access</th><th><span className="sr-only">Action</span></th></tr></thead>
          <tbody>{list.map((u) => (
            <tr key={u.id} data-testid={`row-staff-${u.id}`}>
              <td><div className="ajo-row-title">{u.name}</div><div className="ajo-row-detail">{u.email}</div></td>
              <td>{u.role === 'owner' ? <Status kind="good">Owner</Status> : roleLabel(u.role)}</td>
              <td>{u.role === 'owner' ? 'All' : u.groupIds.length}</td>
              <td>{u.role === 'owner' ? 'All' : u.permissions.length}</td>
              <td><Status kind={u.status === 'active' ? 'good' : u.status === 'invited' ? 'warn' : 'bad'}>{humanStatus(u.status)}</Status></td>
              <td>{u.role === 'owner' ? <span className="ajo-help"><ShieldCheck size={14} style={{ verticalAlign: 'middle' }} /> Protected</span> : manage && u.id !== ws.user.id && <button className="ajo-btn small soft" onClick={() => setForm(u)} data-testid={`button-edit-staff-${u.id}`}><Pencil size={15} />Change</button>}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      <p className="ajo-help" style={{ marginTop: 12 }}>The owner account is set up by the system from a nominated email and cannot be changed or removed here.</p>
      {form && <StaffForm staff={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
    </>
  );
}

function humanStatus(s: string) { return s === 'active' ? 'Active' : s === 'invited' ? 'Invited' : 'Suspended'; }

export function SettingsPage() {
  const ws = useWs();
  const run = useCommand();
  const owner = isOwner(ws.user);
  const [businessName, setBusinessName] = useState(ws.settings.businessName);
  const [contributionMessage, setCM] = useState(ws.settings.contributionMessage);
  const [payoutMessage, setPM] = useState(ws.settings.payoutMessage);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState('');
  const copy = async (k: string, text: string) => { try { await navigator.clipboard.writeText(text); setCopied(k); } catch { setErr('Copying is blocked by this browser. Select the text and copy it by hand.'); } };
  const save = async () => {
    if (!businessName.trim()) { setErr('Enter the business name.'); return; }
    setErr(''); setBusy(true);
    await run({ action: 'save_settings', settings: { ...ws.settings, businessName: businessName.trim(), contributionMessage, payoutMessage } }, { title: 'Save settings' });
    setBusy(false);
  };
  return (
    <>
      <PageHead title="Settings" subtitle="Naira only. Dates use Lagos time." />
      <section className="ajo-card ajo-form">
        <Field id="s-name" label="Business name"><input id="s-name" value={businessName} disabled={!owner} onChange={(e) => setBusinessName(e.target.value)} data-testid="input-business-name" /></Field>
        <div className="ajo-form-row"><Field id="s-cur" label="Currency"><input id="s-cur" value="Nigerian naira (NGN)" disabled /></Field><Field id="s-tz" label="Time zone"><input id="s-tz" value="Africa/Lagos" disabled /></Field></div>
        {([['c', 'Contribution reminder message', contributionMessage, setCM], ['p', 'Payout message', payoutMessage, setPM]] as const).map(([k, label, v, set]) => (
          <Field key={k} id={`s-msg-${k}`} label={label} help="Copy and send it yourself. The app does not send messages.">
            <textarea id={`s-msg-${k}`} value={v} disabled={!owner} onChange={(e) => set(e.target.value)} data-testid={`input-message-${k}`} />
            <button type="button" className="ajo-btn small secondary" style={{ marginTop: 8, width: 'fit-content' }} onClick={() => copy(k, v)} data-testid={`button-copy-${k}`}><Copy size={15} />{copied === k ? 'Copied' : 'Copy message'}</button>
          </Field>
        ))}
        {err && <div className="ajo-notice error" role="alert">{err}</div>}
        {owner ? <div className="ajo-actions"><button className="ajo-btn" onClick={save} disabled={busy} data-testid="button-save-settings">{busy ? 'Checking...' : 'Check before saving'}</button></div> : <p className="ajo-help">Only the owner can change settings.</p>}
      </section>
      <section className="ajo-card ajo-section">
        <SectionHead title="Sound effects" detail="Short, quiet confirmation sounds for sign-in, saved changes and important notices. No music." />
        <div className="ajo-list-row">
          <div><b>Sound confirmations</b><p className="ajo-help">Choose whether this device plays helpful sounds. Your choice stays saved on this device.</p></div>
          <SoundEffectsToggle />
        </div>
      </section>
      <section className="ajo-card ajo-section">
        <SectionHead title="Backups" />
        <div className="ajo-notice warn">No backup or test restore has been verified from inside this app. Do not treat the book as backed up until the owner has confirmed a restore with the hosting provider.</div>
      </section>
    </>
  );
}
