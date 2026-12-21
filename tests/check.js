import { read, rpc, address } from "../chain.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
const live = JSON.parse(fs.readFileSync("evidence/live.json"));
assert.equal(await retry(() => rpc.getChainId()), 61999);
assert.equal(live.address, address);
const code = await retry(() => rpc.getContractCode(address));
assert.equal(code, fs.readFileSync("contract.py", "utf8"));
assert.equal(live.sha256, createHash("sha256").update(code).digest("hex"));
const rows = await retry(() =>
  rpc.request({
    method: "sim_getTransactionsForAddress",
    params: [address],
  }),
);
const series = [
  live.calls,
  JSON.parse(fs.readFileSync("evidence/awards.json")),
];
assert.equal(live.deployment.execution, "SUCCESS");
assert.deepEqual(
  live.calls.slice(0, 5).map((c) => c.execution),
  ["SUCCESS", "ERROR", "ERROR", "SUCCESS", "ERROR"],
);
const all = [live.deployment, ...series.flat()];
assert.equal(new Set(all.map((e) => e.hash)).size, all.length);
for (const event of all) {
  const row = rows.find((t) => t.hash === event.hash);
  assert.equal(row.status, "FINALIZED");
  assert.equal(event.status, row.status);
  assert.equal(
    row.consensus_data.leader_receipt[0].execution_result,
    event.execution,
  );
  assert.equal(row.num_of_initial_validators, event.validators);
  assert(event.validators > 0);
  assert.deepEqual(row.consensus_data.votes, event.votes);
  assert.equal(row.from_address.toLowerCase(), event.from.toLowerCase());
  assert.equal(event.consensus, "MAJORITY_AGREE");
  assert.equal(
    (await retry(() => rpc.getTransaction({ hash: event.hash }))).result_name,
    event.consensus,
  );
  console.log(event.hash, event.execution);
}
const records = new Map();
for (const c of series.flat()) {
  const n = c.args[0],
    prev = records.get(n);
  if (c.execution === "ERROR") {
    assert.deepEqual(c.state, prev);
  } else {
    assert.equal(c.execution, "SUCCESS");
    if (c.fn === "open_case") {
      assert(!prev);
      assert.equal(c.state.owner, c.from.toLowerCase());
      assert.equal(c.state.partner, c.args[1].toLowerCase());
      assert.equal(c.state.events.length, 0);
    } else {
      assert.equal(prev.events.length, c.args[1]);
      assert.equal(c.state.events.length, c.args[1] + 1);
      assert.equal(c.state.events.at(-1).entry, c.args[2]);
      assert.deepEqual(c.state.events.slice(0, -1), prev.events);
    }
  }
  records.set(n, c.state);
}
for (const [n, last] of records) {
  assert.deepEqual(await retry(() => read(address, n)), last);
  console.log(
    n,
    last.events.map((e) => e.result),
  );
}
assert.deepEqual(
  records.get(1).events.map((e) => e.result),
  ["NO_BIDS", "CLARIFY"],
);
assert(!records.get(1).closed);
assert.deepEqual(records.get(2).award, [1, 2]);
assert.deepEqual(records.get(3).award, [3]);
assert.equal(records.get(2).events[0].total, 22);
assert.equal(records.get(3).events[0].total, 25);
async function retry(fn) {
  for (let i = 0; ; i++)
    try {
      return await fn();
    } catch (error) {
      if (i === 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 22000));
    }
}
