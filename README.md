# Bundlebench

[Receipts](evidence/receipts.md) · [Contract](https://explorer-studio.genlayer.com/address/0xa67973825F82C8B52Dae3911391d0069D276e2Cc) · [Deployment](https://explorer-studio.genlayer.com/tx/0x05f9b4798fecf4566e264ee085fb2bcb9d87c4f1ef232f10e6d27fab2bbe247a)

A reusable allocation primitive for a clerk clearing free-text, all-or-nothing bids. The catalogue owner appoints a separate clerk. The clerk cannot choose a winning subset directly.

## Bid semantics

List 2–6 distinct lots separated by pipes. Submit 2–8 pipe-separated amount:request pairs. Amounts are positive integers up to 1,000,000. The first lot is bit zero. Each judge independently interprets the full request, including synonyms and required attributes. A missing required item removes that bid. An ambiguous choice or conditional request suspends the whole batch for clarification.

Judges canonicalize one-based lot sets before comparison. For example [2,1] and [1,2] are equivalent. An invalid index aborts processing. An unmatched mask is 0 and a clarification is -1. For each feasible subset the contract sums the bids while forbidding reuse of a lot. Highest value wins. Equal totals keep the smallest subset integer with the first bid as the low bit. The award uses one-based bid positions.

NO_BIDS and CLARIFY allow a different batch. AWARDED locks the allocation. An amended batch replaces consideration of the earlier bids. No bidder authentication, escrow, ownership transfer or payments are implied. The clerk controls inclusion and amounts. Judges may agree on an incorrect interpretation, so review descriptions before committing. The original disputed mapping remains archived in evidence/v1.

## Integration

Use Node 24 and `npm ci`. Stable Studionet only, chain 61999, RPC https://studio.genlayer.com/api. The example accepts two authorized genlayer-js 2.2.1 clients. Use a fresh number if another writer opens it first. All arguments are public.

```js
import { address, read, submit, final, receipt } from './chain.js'
import { spec, method, good } from './case.js'

export async function example(owner, assigned, assignedAddress) {
  const id = 1 + await read(address, 0)
  async function commit(client, fn, args) {
    const hash = await submit(client, fn, args)
    console.log(hash)
    const tx = receipt(await final(hash))
    if (tx.status !== 'FINALIZED' || tx.execution !== 'SUCCESS')
      throw new Error(hash)
    return read(address, id)
  }
  const record = await commit(owner, 'open_case', [id, assignedAddress, spec])
  return commit(assigned, method, [id, record.events.length, good])
}
```

Use the length of the latest-final event list as the next revision. Inspect the last business decision even when execution succeeds. On timeout, reconcile the existing hash before sending another write.

## Reproduction

- `genvm-lint check contract.py --json` with genvm-linter 0.11.0 checks the declared runner. [Lint report](evidence/lint.json) includes the runner update advisory.
- `node tests/check.js` verifies deployed source, final execution, votes, consensus, initial validator counts, callers and latest-final snapshots. Later valid writes to an open record can change the snapshot.
- `python tests/faults.py` runs offline fault injection and boundary checks. Local fixtures never sign transactions.
- tests/run.js uses ephemeral SDK accounts. Live scripts are write-enabled and skip or refuse populated traces. Do not delete signed evidence to run them again. Separate traces preserve additional cases after RPC throttling.

Source SHA-256: `ad1e25bb6d2c83dd9ddb6673db9b0f385b96e532f0438af1fb12fdb12fff085e`

[Previous deployment](https://explorer-studio.genlayer.com/address/0xb9972E6c6D3e99E396A277288c1D06Ae2FB089a5) · [Original evidence](evidence/v1/) · MIT
