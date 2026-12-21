import {
  read,
  submit,
  final,
  receipt,
  client,
  rpc,
  address,
} from "../chain.js";
import { createAccount } from "genlayer-js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { spec, good, cases } from "../case.js";
const path = "evidence/awards.json",
  live = "evidence/live.json";
const retry = async (fn) => {
  for (let i = 0; ; i++)
    try {
      return await fn();
    } catch (e) {
      if (i >= 6) throw e;
      await new Promise((done) => setTimeout(done, 18000));
    }
};
assert.equal(await retry(() => rpc.getChainId()), 61999);
const trace = JSON.parse(fs.readFileSync(live));
const last = trace.calls.at(-1);
if (!last.state) {
  last.state = await retry(() => read(address, last.args[0]));
  fs.writeFileSync(live, JSON.stringify(trace, null, 2));
}
assert(!fs.existsSync(path));
const series = [];
const save = () => fs.writeFileSync(path, JSON.stringify(series, null, 2));
for (const batch of [good, cases[1][0]]) {
  const owner = createAccount(),
    clerk = createAccount();
  const n = 1 + (await retry(() => read(address, 0)));
  for (const [actor, fn, args] of [
    [owner, "open_case", [n, clerk.address, spec]],
    [clerk, "clear", [n, 0, batch]],
  ]) {
    const hash = await submit(client(actor), fn, args);
    const c = { hash, fn, args };
    series.push(c);
    save();
    console.log(hash);
    Object.assign(c, receipt(await retry(() => final(hash))));
    c.state = await retry(() => read(address, n));
    save();
    console.log(c.execution, c.state.events.at(-1));
    assert.equal(c.execution, "SUCCESS");
  }
}
