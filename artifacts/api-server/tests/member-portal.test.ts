import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { pool } from "@workspace/db";
import app from "../src/app";

test("member portal registration, cookies, roster privacy and group isolation", async () => {
  const previousSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "member-portal-test-secret-with-at-least-32-characters";
  const ids = {
    owner: randomUUID(),
    groups: [randomUUID(), randomUUID()],
    people: [randomUUID(), randomUUID(), randomUUID()],
    members: [randomUUID(), randomUUID(), randomUUID()],
    cycle: randomUUID(),
    obligation: randomUUID(),
  };
  const phoneDigits = String(Math.floor(Math.random() * 10_000_000_000)).padStart(10, "0");
  const phone = `080${phoneDigits.slice(0, 8)}`;
  const pin = "6042";
  let accountId: string | undefined;
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}/api`;
  let cookies = "";
  let csrf = "";

  async function post(path: string, body: unknown, includeCsrf = false) {
    return fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(cookies ? { cookie: cookies } : {}),
        ...(includeCsrf ? { "x-ajo-member-csrf": csrf } : {}),
      },
      body: JSON.stringify(body),
    });
  }

  try {
    for (const groupId of ids.groups) {
      await pool.query(
        `INSERT INTO ajo_groups
         (id,name,description,amount,schedule,collection_dates,policy,status)
         VALUES ($1,$2,'Portal test group',100000,'{}','[]','{}','active')`,
        [groupId, `Member portal test ${randomUUID()}`],
      );
    }
    for (const [index, memberId] of ids.members.entries()) {
      const groupId = ids.groups[index < 2 ? 0 : 1]!;
      await pool.query("INSERT INTO ajo_people (id,name,phone) VALUES ($1,$2,$3)", [
        ids.people[index]!,
        `Roster member ${index + 1}`,
        `0803000000${index + 1}`,
      ]);
      await pool.query(
        `INSERT INTO ajo_members (id,person_id,group_id,name,phone,notes,slot,status)
         VALUES ($1,$2,$3,$4,$5,'',$6,'active')`,
        [memberId, ids.people[index]!, groupId, `Roster member ${index + 1}`, `0803000000${index + 1}`, index + 1],
      );
    }
    await pool.query(
      `INSERT INTO ajo_cycles (id,group_id,number,status,contribution_dates,collection_dates,policy)
       VALUES ($1,$2,1,'active','[]','[]','{}')`,
      [ids.cycle, ids.groups[0]],
    );
    await pool.query(
      `INSERT INTO ajo_obligations (id,group_id,cycle_id,member_id,due_date,original_date,amount,original_amount)
       VALUES ($1,$2,$3,$4,'2026-04-01','2026-04-01',100000,100000)`,
      [ids.obligation, ids.groups[0], ids.cycle, ids.members[1]],
    );
    await pool.query(
      "INSERT INTO ajo_users (id,name,email,role,status) VALUES ($1,'Portal test owner',$2,'owner','active')",
      [ids.owner, `${randomUUID()}@example.test`],
    );

    const lookup = await post("/member/auth/lookup", { phone });
    assert.equal(lookup.status, 200);
    assert.equal((await lookup.json()).hasAccount, false);

    const registration = await post("/member/auth/register", {
      phone,
      name: "Portal test applicant",
      pin,
      pinConfirmation: pin,
    });
    assert.equal(registration.status, 201);
    const storedAccount = (await pool.query(
      "SELECT id,phone,pin_hash FROM ajo_member_accounts WHERE phone=$1",
      [`+234${phone.slice(1)}`],
    )).rows[0];
    accountId = storedAccount.id;
    assert.equal(storedAccount.phone, `+234${phone.slice(1)}`);
    assert.notEqual(storedAccount.pin_hash, pin);
    assert.match(storedAccount.pin_hash, /^scrypt\$16384\$/);

    const login = await post("/member/auth/login", { phone, pin });
    assert.equal(login.status, 200);
    const loginBody = await login.json();
    assert.equal(loginBody.memberships.length, 0);
    const setCookies = login.headers.getSetCookie();
    cookies = setCookies.map(value => value.split(";")[0]).join("; ");
    csrf = decodeURIComponent(setCookies.find(value => value.startsWith("ajo_member_csrf="))!.split(";")[0]!.split("=")[1]!);
    assert.match(cookies, /ajo_member_session=/);
    assert.match(setCookies.find(value => value.startsWith("ajo_member_session="))!, /HttpOnly/);

    const catalog = await fetch(`${baseUrl}/member/catalog`, { headers: { cookie: cookies } });
    assert.equal(catalog.status, 200);
    assert.equal(catalog.headers.get("cache-control"), "no-store");
    const catalogBody = await catalog.json();
    const preApprovalGroup = catalogBody.groups.find((group: { id: string }) => group.id === ids.groups[0]);
    assert.ok(preApprovalGroup);
    assert.deepEqual(preApprovalGroup.members[0], { name: "Roster member 1", slot: 1 });
    assert.equal("phone" in preApprovalGroup.members[0], false);
    assert.equal("amount" in preApprovalGroup, false);

    const privateBeforeApproval = await fetch(`${baseUrl}/member/groups/${ids.groups[0]}`, { headers: { cookie: cookies } });
    assert.equal(privateBeforeApproval.status, 404);

    assert.ok(accountId);
    await pool.query(
      "INSERT INTO ajo_member_access (id,account_id,group_id,member_id,approved_by) VALUES ($1,$2,$3,$4,$5)",
      [randomUUID(), accountId, ids.groups[0], ids.members[0], ids.owner],
    );

    const approvedGroup = await fetch(`${baseUrl}/member/groups/${ids.groups[0]}`, { headers: { cookie: cookies } });
    assert.equal(approvedGroup.status, 200);
    const groupBody = await approvedGroup.json();
    assert.equal(groupBody.members[0].phone, "08030000001");
    assert.equal(groupBody.contributions[0].memberName, "Roster member 2", "approved members can view another member's payment status");
    assert.equal(groupBody.contributions[0].status, "unpaid");

    const crossGroup = await fetch(`${baseUrl}/member/groups/${ids.groups[1]}`, { headers: { cookie: cookies } });
    assert.equal(crossGroup.status, 404);

    const noCsrf = await post("/member/join-requests", { groupId: ids.groups[1] });
    assert.equal(noCsrf.status, 403);
    const joinRequest = await post("/member/join-requests", { groupId: ids.groups[1] }, true);
    assert.equal(joinRequest.status, 201);
    assert.equal((await joinRequest.json()).status, "pending");
    const stillPrivate = await fetch(`${baseUrl}/member/groups/${ids.groups[1]}`, { headers: { cookie: cookies } });
    assert.equal(stillPrivate.status, 404);

    const correctionBody = {
      groupId: ids.groups[0],
      recordType: "contribution",
      recordId: ids.obligation,
      details: "Please review this contribution record",
    };
    const correctionWithoutCsrf = await post("/member/correction-requests", correctionBody);
    assert.equal(correctionWithoutCsrf.status, 403);
    const correction = await post("/member/correction-requests", correctionBody, true);
    assert.equal(correction.status, 201);
    const correctionResult = await correction.json();
    const savedCorrection = (await pool.query(
      "SELECT member_id,record_member_id,status FROM ajo_member_correction_requests WHERE id=$1",
      [correctionResult.requestId],
    )).rows[0];
    assert.equal(savedCorrection.member_id, ids.members[0]);
    assert.equal(savedCorrection.record_member_id, ids.members[1], "members may request review of any visible group record");
    assert.equal(savedCorrection.status, "pending");
    const correctedGroup = await fetch(`${baseUrl}/member/groups/${ids.groups[0]}`, { headers: { cookie: cookies } });
    const correctedGroupBody = await correctedGroup.json();
    assert.equal(correctedGroupBody.correctionRequests[0].recordMemberName, "Roster member 2");
    const duplicateCorrection = await post("/member/correction-requests", correctionBody, true);
    assert.equal(duplicateCorrection.status, 409);
    const crossGroupCorrection = await post("/member/correction-requests", { ...correctionBody, groupId: ids.groups[1] }, true);
    assert.equal(crossGroupCorrection.status, 404);

    const logout = await post("/member/auth/logout", {}, true);
    assert.equal(logout.status, 200);
    const sessionAfterLogout = await fetch(`${baseUrl}/member/auth/session`, { headers: { cookie: cookies } });
    assert.equal(sessionAfterLogout.status, 200);
    assert.equal((await sessionAfterLogout.json()).account, null);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (accountId) {
      await pool.query("DELETE FROM ajo_member_correction_requests WHERE account_id=$1", [accountId]);
      await pool.query("DELETE FROM ajo_member_join_requests WHERE account_id=$1", [accountId]);
      await pool.query("DELETE FROM ajo_member_access WHERE account_id=$1", [accountId]);
      await pool.query("DELETE FROM ajo_member_accounts WHERE id=$1", [accountId]);
    }
    await pool.query("DELETE FROM ajo_obligations WHERE id=$1", [ids.obligation]);
    await pool.query("DELETE FROM ajo_cycles WHERE id=$1", [ids.cycle]);
    await pool.query("DELETE FROM ajo_members WHERE id=ANY($1)", [ids.members]);
    await pool.query("DELETE FROM ajo_people WHERE id=ANY($1)", [ids.people]);
    await pool.query("DELETE FROM ajo_groups WHERE id=ANY($1)", [ids.groups]);
    await pool.query("DELETE FROM ajo_users WHERE id=$1", [ids.owner]);
    if (previousSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSecret;
  }
});
