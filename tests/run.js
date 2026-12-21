import { client, read, rpc, final, receipt } from "../chain.js";
import { createAccount } from "genlayer-js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spec, method, cases } from "../case.js";
const owner = createAccount(),
  partner = createAccount();
const file = "evidence/live.json";
const data = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file))
  : { calls: [] };
const save = () => fs.writeFileSync(file, JSON.stringify(data, null, 2));
const code = fs.readFileSync("contract.py", "utf8");
assert.equal(await rpc.getChainId(), 61999);
async function send(a, fn, args) {
  const c = client(a),
    fees = await c.estimateTransactionFees();
  const hash = fn
    ? await c.writeContract({
        address: data.address,
        functionName: fn,
        args,
        fees,
        leaderOnly: false,
      })
    : await c.deployContract({ code, args: [], fees, leaderOnly: false });
  console.log(fn, hash);
  const item = { hash, fn, args };
  if (fn) data.calls.push(item);
  else data.deployment = item;
  save();
  return item;
}
async function verify(item) {
  let tx;
  for (let attempt = 0; attempt < 4 && !tx; attempt++) {
    try {
      tx = await final(item.hash);
    } catch (err) {
      if (attempt === 3) throw err;
    }
  }
  Object.assign(item, receipt(tx));
  save();
  console.log(
    item.status,
    item.execution,
    item.output?.[0]?.payload?.readable,
    item.reason?.payload,
  );
  assert.equal(item.status, "FINALIZED");
  return tx;
}
if (!data.address) {
  const tx = await verify(data.deployment || (await send(owner, null, [])));
  assert.equal(data.deployment.execution, "SUCCESS");
  data.address = tx.data.contract_address;
  save();
}
assert.equal(await rpc.getContractCode(data.address), code);
data.sha256 = createHash("sha256").update(code).digest("hex");
save();
fs.writeFileSync(
  "chain.js",
  fs.readFileSync("chain.js", "utf8").replace("UNDEPLOYED", data.address),
);
if (data.calls.length) process.exit();
let n;
async function run(a, fn, args, error = false) {
  const item = await send(a, fn, args);
  await verify(item);
  item.state = await read(data.address, n);
  save();
  if (error) assert.equal(item.execution, "ERROR");
  if (error) assert.deepEqual(item.state, data.calls.at(-2).state);
  console.log(item.state.events.at(-1));
  return item.state;
}
for (const [index, sequence] of cases.entries()) {
  n = 1 + (await read(data.address, 0));
  let state = await run(owner, "open_case", [n, partner.address, spec]);
  if (!index) {
    await run(owner, method, [n, 0, sequence[0]], true);
    await run(partner, method, [n, 0, ""], true);
  }
  for (const step of sequence) {
    const [fn, entry, byOwner] = Array.isArray(step)
      ? step
      : [method, step, false];
    const revision = state.events.length;
    state = await run(byOwner ? owner : partner, fn, [n, revision, entry]);
    if (!index && revision === 0 && state.events.length === 1)
      await run(partner, method, [n, 0, entry], true);
  }
}
