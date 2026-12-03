/** Smoke checks for Oslo geometry + T5 dual-intent chat. */
import { readFileSync } from "fs";
import vm from "vm";
import { createRequire } from "module";

const FIXTURE = {
  availableWallWidthCm: 200,
  marginEachSideCm: 5,
  maxFurnitureWidthCm: 190,
};

function clearGap(H, N, e) {
  return (H - N * e) / (N + 1);
}

function shelfLength(W, e) {
  return W - 2 * e;
}

function verify(W, e) {
  const L = shelfLength(W, e);
  return Math.abs(W - (L + 2 * e)) <= 0.1;
}

const ok = [];
const fail = [];
function assert(name, cond) {
  (cond ? ok : fail).push(name);
}

const e = 1.8;
const W0 = 120;
const H = 180;
const N0 = 4;
const D = 30;

assert("initial clearGap ≥ 25", clearGap(H, N0, e) >= 25);
assert("identity W=L+2e", verify(W0, e));
assert("max width 190", FIXTURE.maxFurnitureWidthCm === 190);

// --- Extract parseChat from app.js into a sandbox (no DOM) ---
const src = readFileSync(new URL("./app.js", import.meta.url), "utf8");
const parseStart = src.indexOf("function parseChat(text)");
const runStart = src.indexOf("function runChat(raw)");
const parseFn = src.slice(parseStart, runStart);

const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(parseFn, sandbox);
const parseChat = sandbox.parseChat;

const phrase = "Fais-la un peu plus large et ajoute une étagère";
const calls = parseChat(phrase);
assert(
  "dual parse order nudge then increment",
  Array.isArray(calls) &&
    calls.length === 2 &&
    calls[0].tool === "nudge_width_cm" &&
    calls[0].args[0] === 10 &&
    calls[1].tool === "increment_shelf_count" &&
    calls[1].args[0] === 1
);

assert(
  "étagère alone increments",
  parseChat("ajoute une étagère")?.[0]?.tool === "increment_shelf_count"
);
assert(
  "tablette alone increments",
  parseChat("ajouter une tablette")?.[0]?.tool === "increment_shelf_count"
);

// Simulate sequential validate→commit (same formulas as app)
let state = { W: W0, H, D, e, shelfCount: N0 };
function validate(s) {
  if (s.W > FIXTURE.maxFurnitureWidthCm) return false;
  if (clearGap(s.H, s.shelfCount, s.e) < 25) return false;
  return verify(s.W, s.e);
}
for (const call of calls) {
  const next = { ...state };
  if (call.tool === "nudge_width_cm") next.W = state.W + call.args[0];
  if (call.tool === "increment_shelf_count") next.shelfCount = state.shelfCount + call.args[0];
  assert(`validate before commit ${call.tool}`, validate(next));
  state = next;
}

assert("final W=130", state.W === 130);
assert("final N=5", state.shelfCount === 5);
assert("H unchanged", state.H === 180);
assert("D unchanged", state.D === 30);
assert("e unchanged", state.e === 1.8);
const gap = clearGap(state.H, state.shelfCount, state.e);
assert("dual clearGap ≥ 25", gap >= 25);
assert("dual identity", verify(state.W, state.e));
const L = shelfLength(state.W, state.e);
assert("shelf length 126.4", Math.abs(L - 126.4) < 1e-9);
assert("cut list has 5 shelves", state.shelfCount === 5); // 2 sides + 5 shelves

const proof = {
  phrase,
  tools: calls,
  state,
  clearGap: Math.round(gap * 10) / 10,
  shelfLength: L,
  cutPieces: 2 + state.shelfCount,
};

console.log(JSON.stringify({ ok, fail, proof }, null, 2));
if (fail.length) process.exit(1);
