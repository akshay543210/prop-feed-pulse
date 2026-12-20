import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import sharp from "sharp";
import { fixture } from "./harness.js";
import { local } from "../server/http.js";
import { makeHandler } from "../api/index.js";
import { action } from "../server/actions.js";
import { localSupabase, denyDirectAccess } from "./supabase.js";
const integration = process.env.PFK_LOCAL_SUPABASE === "1";
const { pg, db, services, codes } = integration
  ? await localSupabase()
  : await fixture();
const server = local(makeHandler(db, services, true));
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = (process.env.SITE_ORIGIN =
  "http://127.0.0.1:" + server.address()["port"]);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const width = Number(process.env.WIDTH || 375);
const p = await browser.newPage({
  viewport: { width, height: 844 },
  isMobile: true,
  hasTouch: true,
});
p.setDefaultTimeout(45000);
const errors = [];
p.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message.slice(0, 80));
});
const go = async (path: string) => {
  const r = await p.goto(base + path);
  assert.equal(r.status(), 200);
  await p.evaluate(async () => {
    await document.fonts.ready;
  });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
};
const click = (name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
const label = (s: string) => p.getByLabel(s).first();
const login = async (email: string) => {
  await label("Email address").fill(email);
  await click("Send code");
  await label("Email code").waitFor();
  await label("Email code").fill(await codes.get(email));
  await click("Verify code");
  await label("Email code").waitFor({ state: "hidden" });
  return p.evaluate(() => sessionStorage.getItem("pfk"));
};
const call = (token: string, a: string, b: object = {}) =>
  action(db, services, token, a, b as Record<string, unknown>, "local");
try {
  await go("/");
  assert((await p.title()).includes("Payout Rejected"));
  assert.equal(await p.locator(".brand").innerText(), "Payout Rejected");
  await p.waitForTimeout(1300);
  await p.screenshot({ path: "/tmp/pfk-mobile.png" });
  await p.setViewportSize({ width: 1320, height: 1050 });
  await p.screenshot({ path: "/tmp/pfk-wide.png" });
  await p.setViewportSize({ width, height: 844 });
  assert.deepEqual(await p.locator(".rank-number").allTextContents(), [
    "#1",
    "#1",
    "#1",
    "#4",
  ]);
  assert.deepEqual(await p.locator(".rank-total b").allTextContents(), [
    "2",
    "2",
    "2",
    "1",
  ]);
  await click("Pause animation");
  assert.equal(
    await p
      .locator(".globe")
      .evaluate((el) => getComputedStyle(el).animationPlayState),
    "paused",
  );
  await click("Play animation");
  await p.locator(".legend button").last().click();
  assert.equal(await p.locator(".case").count(), 3);
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await p
      .locator(".globe")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await label("Rank firms by market").selectOption("CME Futures");
  assert.deepEqual(await p.locator(".rank-firm strong").allTextContents(), [
    "Vertex Harbor",
  ]);
  await p.locator(".rank-line").first().click();
  await p.waitForURL("**/firms/a0000000-0000-4000-8000-000000000002");
  await go("/firms");
  await go("/firms/a0000000-0000-4000-8000-000000000001");
  assert(
    (await (await fetch(base + "/sitemap.xml")).text()).includes(
      "b0000000-0000-4000-8000-000000000001",
    ),
  );
  await go("/submit");
  await label("Firm").selectOption({ index: 1 });
  await label("Plan").fill("100K");
  await label("Requested payout").fill("2111");
  await label("Denial date").fill("2026-01-01");
  await click("Continue →");
  await label("Reason shown").fill(
    "Daily loss rule was cited. I requested a review of the calculation.",
  );
  const image = await sharp({
    create: { width: 480, height: 220, channels: 3, background: "white" },
  })
    .withMetadata()
    .png()
    .toBuffer();
  await p.screenshot({ path: "/tmp/rejected-form.png", fullPage: true });
  await label("Screenshot").setInputFiles({
    name: "private.png",
    mimeType: "image/png",
    buffer: image,
  });
  await label("Purchase").fill("SECRET_COUPON");
  await label("Influencer name").fill("PRIVATE_HANDLE");
  await label("Influencer code").fill("PRIVATE_CODE");
  await label("Email or other evidence").fill("PRIVATE_MAIL");

  await click("Continue →");
  const privateValues = [
    "PRIVATE_HANDLE",
    "PRIVATE_CODE",
    "PRIVATE_MAIL",
    "SECRET_COUPON",
  ];
  for (const value of privateValues)
    assert(!(await p.locator("body").innerText()).includes(value));
  const owner = await login("owner@example.test");
  await click("Submit for review");
  await p.getByText("Sent for review", { exact: true }).waitFor();
  const [row] = (await call(
    owner,
    "mine",
  )) as import("../src/pfk/model.js").RecordRow[];
  assert.equal(row.influencer_name, "PRIVATE_HANDLE");
  assert.equal(row.influencer_code, "PRIVATE_CODE");
  assert.equal(row.proof_text, "PRIVATE_MAIL");
  const id = row.id,
    file = row.files[0],
    ownerId = await services.identify(owner);
  assert(
    !(
      await sharp(
        (await call(owner, "original", { file })) as Buffer,
      ).metadata()
    ).exif,
  );
  await assert.rejects(call("", "original", { file }));
  const account = async (email: string) => {
    await services.send(email);
    return services.verify(email, await codes.get(email));
  };
  const other = await account("other@example.test");
  await assert.rejects(call(other, "original", { file }));
  if (integration) await denyDirectAccess(id, file, other);
  const [anon, second, own] = await Promise.all(
    ["", await services.identify(other), ownerId].map((sub) =>
      db
        .transaction(async (q) => {
          await q(sub ? "set local role authenticated" : "set local role anon");
          await q("select set_config('request.jwt.claim.sub',$1,true)", sub);
          return q("select id from public.payout_cases where id=$1", id);
        })
        .catch(() => []),
    ),
  );
  assert.equal(anon.length, 0);
  assert.equal(second.length, 0);
  assert.equal(own.length, 1);
  assert.equal((await fetch(base + "/cases/" + id)).status, 404);
  assert.equal((await db.query("select * from pfk.drafts")).length, 0);
  const modEmail = "mod@example.test",
    mod = await account(modEmail);
  await db.query(
    "insert into public.user_roles(user_id,role) values ($1,'moderator')",
    await services.identify(mod),
  );
  await assert.rejects(call(mod, "publish", { id, revision: 0 }), /consent/);
  console.log("Private submission, metadata, access and consent checks passed");
  await go("/me");
  await p.locator("summary").first().click();
  await label("I consent").check();
  await label("I separately").check();
  const consentResponse = p.waitForResponse((r) =>
    r.url().endsWith("/api/consent"),
  );
  await click("Save consent");
  assert((await consentResponse).ok());
  await click("Sign out");
  await go("/admin/cases");
  await login(modEmail);
  await p.locator("summary").first().click();
  await click("View original 1");
  const img = p.getByAltText("Private original");
  await img.scrollIntoViewIfNeeded();
  await img.evaluate((el: HTMLImageElement) => el.decode());
  const r = await img.boundingBox();
  await p.mouse.move(r.x + 5, r.y + 5);
  await p.mouse.down();
  await p.mouse.move(r.x + 100, r.y + 70, { steps: 6 });
  await p.mouse.up();
  await label("Include flattened").check();
  await label("I checked").check();
  await click("Publish case");
  await p.getByText(/2111 USD · published/).waitFor();
  await go("/");
  assert.equal(await p.locator(".rank-total b").first().textContent(), "3");
  assert.equal(
    await p.locator(".rank-firm strong").first().textContent(),
    "Aurex Peak",
  );
  const url = "/cases/" + id;
  await go(url);
  const html = await (await fetch(base + url)).text();
  const publicData =
    html +
    (await (await fetch(base + "/published.json")).text()) +
    JSON.stringify(await call(mod, "drafts"));
  for (const value of privateValues) assert(!publicData.includes(value));

  assert(
    !html.includes("SECRET_COUPON") &&
      !html.includes(file) &&
      !html.includes(ownerId),
  );
  assert(html.includes("og:image") && html.includes("2111"));
  const first = await fetch(base + "/card/" + id + "-1.png");
  assert.equal(first.status, 200);
  const photo = await fetch(base + "/photo/" + id + "/1");
  assert.equal(photo.status, 200);
  assert(
    (
      await sharp(Buffer.from(await photo.arrayBuffer()))
        .raw()
        .toBuffer()
    )[480 * 3 * 30 + 30 * 3] === 0,
  );
  await go("/admin/cases");
  await p.locator("summary").first().click();
  await label("Finding").selectOption("Reversed");
  await label("Case status").selectOption("Resolved");
  await label("Public correction").fill("Payout released after review");
  await label("I checked").check();
  const publishResponse = p.waitForResponse((r) =>
    r.url().endsWith("/api/publish"),
  );
  await click("Publish correction");
  await p.locator("summary").first().waitFor();
  assert((await publishResponse).ok());
  await go(url);
  const revised = await (await fetch(base + url)).text();
  assert(
    revised.includes("Payout released after review") &&
      revised.includes(id + "-2.png") &&
      revised.includes("Resolved"),
  );
  assert.equal((await fetch(base + "/photo/" + id + "/1")).status, 404);
  assert.equal((await fetch(base + "/card/" + id + "-1.png")).status, 404);
  const d = { id, revision: 2 };
  await assert.rejects(call(mod, "publish", { id, revision: 1 }));
  await call(mod, "simulate", d);
  await call(mod, "approve", d);
  await Promise.all([call(mod, "simulate", d), call(mod, "simulate", d)]);
  assert.equal(
    (await db.query("select * from public.audit_logs where action='simulate'"))
      .length,
    1,
  );
  assert.deepEqual(
    (await db.query("select state from pfk.drafts order by revision")).map(
      (x) => x.state,
    ),
    ["cancelled", "simulated"],
  );
  await call(other, "vote", { id });
  await call(other, "message", {
    id,
    kind: "reply",
    body: "PRIVATE_UNREVIEWED",
  });
  await assert.rejects(
    call(other, "message", { id, kind: "firm", body: "Fake" }),
  );
  await db.query(
    "insert into pfk.reps values ($1,$2)",
    await services.identify(other),
    row.firm_id,
  );
  await call(other, "message", { id, kind: "firm", body: "Reply pending" });
  const [firmReply] = await db.query(
    "select id from pfk.messages where case_id=$1 and kind='firm'",
    id,
  );
  await call(mod, "moderate", {
    ...d,
    message: firmReply.id,
    approve: true,
    text: "Approved firm reply",
  });
  const discussion = await (await fetch(base + url)).text();
  assert(
    discussion.includes("Approved firm reply") &&
      !discussion.includes("PRIVATE_UNREVIEWED"),
  );
  await go("/");
  await call(owner, "consent", { id, posting: false, social: false });
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await p.waitForFunction(
    () => document.querySelector(".rank-total b")?.textContent === "2",
  );
  const snapshot = await (await fetch(base + "/published.json")).text();
  assert(
    !snapshot.includes(id) &&
      !snapshot.includes("SECRET_COUPON") &&
      !snapshot.includes(file),
  );
  assert.equal((await fetch(base + url)).status, 404);
  await call(owner, "consent", { id, posting: true, social: false });
  const fields = {
    ...(
      (await call(mod, "queue")) as import("../src/pfk/model.js").RecordRow[]
    ).find((r) => r.id === id).fields,
    checked: true,
  };
  await call(mod, "publish", {
    ...d,
    fields,
    correction: "Republished with consent",
  });
  assert.equal(
    (await db.query("select * from pfk.drafts where revision=3")).length,
    0,
  );
  await call(mod, "merge", {
    id,
    revision: 3,
    target: "b0000000-0000-4000-8000-000000000001",
  });
  assert.equal((await fetch(base + url, { redirect: "manual" })).status, 302);
  await call(mod, "remove", {
    id: "b0000000-0000-4000-8000-000000000001",
    revision: 1,
  });
  assert.equal((await fetch(base + url)).status, 404);
  await p.evaluate((t) => sessionStorage.setItem("pfk", t), owner);
  for (const withMail of [false, true]) {
    await go("/submit");
    await label("Firm").selectOption({ index: 1 });
    await label("Plan").fill("50K");
    await label("Requested payout").fill(withMail ? "111" : "222");
    await label("Denial date").fill("2026-01-01");
    await click("Continue →");
    await label("Not provided").check();
    if (withMail) {
      await label("Email or other evidence").fill("Private support email");
      await label("Influencer code").fill("ONLY_CODE");
    }
    await click("Continue →");
    await click("Submit for review");
    await p.getByText("Sent for review", { exact: true }).waitFor();
    const [item] = (await call(
      owner,
      "mine",
    )) as import("../src/pfk/model.js").RecordRow[];
    assert.equal(item.files.length, 0);
    assert.equal(item.proof_text, withMail ? "Private support email" : null);
    assert.equal(item.influencer_code, withMail ? "ONLY_CODE" : null);
    assert.equal(item.influencer_name, null);
    assert.equal((await fetch(base + "/cases/" + item.id)).status, 404);
  }
  console.log("Optional proof and referral privacy checks passed");
  assert.deepEqual(errors, []);
  console.log(
    "Mobile " +
      width +
      "px review, redaction, publish, correction, previews, social retries and withdrawal passed",
  );
} catch (e) {
  console.error("Mobile fixture failed");
  throw e;
} finally {
  await browser.close();
  server.close();
  await pg.close();
}
