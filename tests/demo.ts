import { fixture } from "./harness.js";
import { local } from "../server/http.js";
import { makeHandler } from "../api/index.js";
if (process.env.VERCEL || process.env.NODE_ENV === "production")
  throw Error("Local demo only");
const { db, services, codes } = await fixture();
const email = "reviewer@example.test";
await services.send(email);
const uid = await services.identify(
  await services.verify(email, codes.get(email)),
);
await db.query(
  "insert into public.user_roles(user_id,role) values ($1,'moderator')",
  uid,
);
const send = services.send;
services.send = async (address) => {
  if (!address.endsWith("@example.test")) throw Error("Demo address only");
  await send(address);
  console.log("Simulated inbox code (test only)", codes.get(address));
};
process.env.SITE_ORIGIN = "http://127.0.0.1:8080";
local(makeHandler(db, services)).listen(8080, "127.0.0.1", () =>
  console.log(
    "Ephemeral local demo at " +
      process.env.SITE_ORIGIN +
      " · trader@example.test or reviewer@example.test",
  ),
);
