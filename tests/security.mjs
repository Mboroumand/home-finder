// Checks that only household members can reach data and files.
// Runs against a LOCAL Supabase with an empty database: npx supabase db reset && npm run test:security
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert(/127\.0\.0\.1|localhost/.test(URL_ ?? ""), "Only run this against a local Supabase");

const client = () => createClient(URL_, KEY, { auth: { persistSession: false } });
async function person(name) {
  const db = client();
  const { error } = await db.auth.signUp({ email: `${name}@example.com`, password: "password123" });
  assert.ifError(error);
  return db;
}
const ok = async (query) => {
  const { data, error } = await query;
  assert.ifError(error);
  return data;
};
const refused = async (query, what) => assert((await query).error, `should be refused: ${what}`);
const passed = (m) => console.log("✓", m);

const [owner, outsider, kid] = [await person("owner"), await person("outsider"), await person("kid")];
const hid = await ok(owner.rpc("create_household", { household_name: "Home", display_name: "Owner" }));
await ok(owner.rpc("load_sample_data"));
const [item] = await ok(owner.from("items").select("id,location_id").limit(1));
const path = `${hid}/${item.id}/test.jpg`;
await ok(owner.storage.from("files").upload(path, new Blob(["x"], { type: "image/jpeg" })));

await refused(outsider.rpc("create_household", { household_name: "Mine", display_name: "X" }), "second household");
const tables = ["households", "household_members", "household_invites", "locations", "items", "item_moves", "attachments", "loans", "shopping_items"];
for (const t of tables) assert.equal((await ok(outsider.from(t).select("*"))).length, 0, `outsider reads ${t}`);
for (const t of tables) await refused(client().from(t).select("*"), `signed-out read of ${t}`);
passed("outsiders and signed-out visitors see nothing");

await refused(outsider.from("items").insert({ household_id: hid, name: "spam" }), "outsider insert");
await ok(outsider.from("items").delete().eq("id", item.id));
assert.equal((await ok(owner.from("items").select("id").eq("id", item.id))).length, 1);
await refused(outsider.from("household_members").insert({ household_id: hid, user_id: (await outsider.auth.getUser()).data.user.id, display_name: "X" }), "self-join");
await refused(outsider.storage.from("files").download(path), "outsider photo download");
await refused(outsider.storage.from("files").createSignedUrl(path, 60), "outsider photo link");
await refused(outsider.storage.from("files").upload(`${hid}/x.jpg`, new Blob(["x"], { type: "image/jpeg" })), "outsider upload");
assert.equal((await fetch(`${URL_}/storage/v1/object/public/files/${path}`)).ok, false, "bucket is private");
passed("outsiders cannot write, join or open photos");

const token = await ok(owner.rpc("create_invite", { invite_email: "kid@example.com" }));
await refused(outsider.rpc("accept_invite", { invite_token: token, display_name: "X" }), "invite for another email");
await ok(kid.rpc("accept_invite", { invite_token: token, display_name: "Kid" }));
assert((await ok(kid.from("items").select("id"))).length > 0);
await ok(kid.storage.from("files").download(path));
await refused(kid.rpc("create_invite", { invite_email: "a@example.com" }), "member invites");
await refused(kid.from("household_members").update({ role: "owner" }).eq("display_name", "Kid"), "self-promotion");
await refused(owner.from("items").update({ household_id: crypto.randomUUID() }).eq("id", item.id), "moving data to another household");
passed("invited member has access, but cannot invite or promote themselves");
