/** Queue tests: pause/resume/stop/restart, duplicates, corrupt files. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  QueueController,
  validateImageFile,
} from "../../apps/web/src/lib/detector/queue.ts";

const STAGE1 = ["0 Honey Bee or Beehive", "1 Not Honey Bee or Not Beehive"];
const STAGE2 = [
  "0 Healthy Honey Bee or Healthy Beehive",
  "1 Deformed Wing Virus (DWV)",
  "2 Varroa Mite Infestation",
  "3 Chalkbrood Disease",
];

function fakeResult() {
  return {
    stage1: {
      rawLabel: STAGE1[0],
      label: "Honey Bee or Beehive",
      confidence: 0.95,
      probabilities: STAGE1.map((raw, i) => ({
        rawLabel: raw,
        label: raw.replace(/^\d+\s*/, ""),
        probability: i === 0 ? 0.95 : 0.05,
      })),
    },
    stage2: {
      rawLabel: STAGE2[1],
      label: "Deformed Wing Virus (DWV)",
      confidence: 0.87,
      probabilities: STAGE2.map((raw, i) => ({
        rawLabel: raw,
        label: raw.replace(/^\d+\s*/, ""),
        probability: i === 1 ? 0.87 : 0.04,
      })),
    },
    valid: true,
    gateSkipped: false,
  };
}

function addFile(queue, id, sha1) {
  return queue.add({
    id,
    fileName: `${id}.png`,
    fileSize: 10,
    sha1,
    thumbnail: null,
    blob: new Blob([id]),
  });
}

function deferred() {
  let resolve;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

test("validateImageFile rejects wrong types and oversize files", () => {
  assert.equal(validateImageFile({ type: "image/jpeg", size: 100 }), null);
  assert.equal(validateImageFile({ type: "image/png", size: 100 }), null);
  assert.equal(validateImageFile({ type: "image/webp", size: 100 }), null);
  assert.match(validateImageFile({ type: "image/gif", size: 100 }) ?? "", /JPEG, PNG/);
  assert.match(validateImageFile({ type: "text/plain", size: 100 }) ?? "", /JPEG, PNG/);
  assert.match(validateImageFile({ type: "image/jpeg", size: 21 * 1024 * 1024 }) ?? "", /20 MB/);
  assert.equal(validateImageFile({ type: "image/jpeg", size: 20 * 1024 * 1024 }), null);
});

test("duplicates: same SHA-1 marks the second item duplicate, first stays new", () => {
  const queue = new QueueController();
  const first = addFile(queue, "a", "sha-same");
  const second = addFile(queue, "b", "sha-same");
  assert.equal(first.status, "new");
  assert.equal(second.status, "duplicate");
  assert.match(second.error ?? "", /Duplicate/);
  assert.equal(queue.items.length, 2);
});

test("run analyses new items in order and records results", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  const seen = [];
  const outcome = await queue.run(async (blob) => {
    seen.push(await blob.text());
    return fakeResult();
  });
  assert.equal(outcome, "finished");
  assert.deepEqual(seen, ["a", "b"]);
  assert.deepEqual(queue.items.map((i) => i.status), ["completed", "completed"]);
  assert.ok(queue.items.every((i) => i.result !== null && i.analysedAt !== null));
  assert.equal(queue.running, false);
});

test("corrupt file: a rejecting classifier marks failed and the run continues", async () => {
  const queue = new QueueController();
  addFile(queue, "bad", "sha-bad");
  addFile(queue, "good", "sha-good");
  const outcome = await queue.run(async (blob) => {
    if ((await blob.text()) === "bad") throw new Error("Analysis failed: corrupt image data");
    return fakeResult();
  });
  assert.equal(outcome, "finished");
  assert.equal(queue.items[0].status, "failed");
  assert.match(queue.items[0].error ?? "", /corrupt image/);
  assert.equal(queue.items[1].status, "completed");
});

test("pause holds the next item until resume", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  const gate = deferred();
  let startedB = false;
  const runPromise = queue.run(async (blob) => {
    const name = await blob.text();
    if (name === "a") await gate.promise;
    if (name === "b") startedB = true;
    return fakeResult();
  });
  // Wait until item "a" is processing, then pause before it finishes.
  for (let i = 0; i < 50 && queue.items[0].status !== "processing"; i += 1) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(queue.items[0].status, "processing");
  queue.pause();
  gate.resolve();
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(startedB, false);
  assert.equal(queue.items[1].status, "pending");
  queue.resume();
  const outcome = await runPromise;
  assert.equal(outcome, "finished");
  assert.equal(startedB, true);
  assert.deepEqual(queue.items.map((i) => i.status), ["completed", "completed"]);
});

test("stop returns the remaining items to new", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  addFile(queue, "c", "sha-c");
  const gate = deferred();
  const runPromise = queue.run(async (blob) => {
    if ((await blob.text()) === "a") await gate.promise;
    return fakeResult();
  });
  for (let i = 0; i < 50 && queue.items[0].status !== "processing"; i += 1) {
    await new Promise((r) => setTimeout(r, 10));
  }
  queue.requestStop();
  gate.resolve();
  const outcome = await runPromise;
  assert.equal(outcome, "stopped");
  assert.deepEqual(queue.items.map((i) => i.status), ["completed", "new", "new"]);
});

test("restart re-analyses completed and retries failed items", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  let calls = 0;
  await queue.run(async () => {
    calls += 1;
    if (calls === 1) throw new Error("boom");
    return fakeResult();
  });
  assert.deepEqual(queue.items.map((i) => i.status), ["failed", "completed"]);
  await queue.restart(async () => fakeResult());
  assert.deepEqual(queue.items.map((i) => i.status), ["completed", "completed"]);
  assert.ok(queue.items[1].reanalysedAt !== null, "re-analysed item records the time");
  assert.equal(queue.items[0].reanalysedAt, null);
});

test("analyseSingle runs only that item, and appends during a run", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  addFile(queue, "c", "sha-c");
  const started = await queue.analyseSingle("a", async () => fakeResult());
  assert.equal(started, true);
  assert.deepEqual(queue.items.map((i) => i.status), ["completed", "new", "new"]);
  const gate = deferred();
  const runPromise = queue.analyseScope("new", async (blob) => {
    if ((await blob.text()) === "b") await gate.promise;
    return fakeResult();
  });
  for (let i = 0; i < 50 && queue.items[1].status !== "processing"; i += 1) {
    await new Promise((r) => setTimeout(r, 10));
  }
  // Re-analysing "a" during the run appends it instead of erroring.
  assert.equal(queue.analyseSingle("a", async () => fakeResult()), true);
  assert.equal(queue.items[0].status, "pending");
  gate.resolve();
  await runPromise;
  assert.deepEqual(queue.items.map((i) => i.status), ["completed", "completed", "completed"]);
  assert.ok(queue.items[0].reanalysedAt !== null);
});

test("remove and clear drop items and their blobs", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  assert.equal(queue.remove("a"), true);
  assert.equal(queue.remove("a"), false);
  assert.equal(queue.items.length, 1);
  const snapshot = queue.clearAll();
  assert.equal(queue.items.length, 0);
  queue.restore(snapshot);
  assert.equal(queue.items.length, 1);
  queue.clear();
  const outcome = await queue.run(async () => fakeResult());
  assert.equal(outcome, "finished");
});

test("scopes: counts and eligibility follow status and selection", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  addFile(queue, "c", "sha-c");
  addFile(queue, "d", "sha-d");
  await queue.analyseSingle("a", async () => fakeResult());
  await queue.analyseSingle("b", async () => { throw new Error("boom"); });
  queue.setSelected("c", true);
  queue.setSelected("a", true);
  assert.equal(queue.scopeCount("new"), 2);
  assert.equal(queue.scopeCount("selected"), 1);
  assert.equal(queue.scopeCount("not-analysed"), 3);
  assert.equal(queue.scopeCount("all"), 4);
  assert.equal(queue.scopeCount("reanalyse-selected"), 1);
  assert.equal(queue.scopeCount("reanalyse-completed"), 1);
  assert.equal(queue.scopeCount("retry-failed"), 1);
  const seen = [];
  await queue.analyseScope("selected", async (blob) => {
    seen.push(await blob.text());
    return fakeResult();
  });
  assert.deepEqual(seen, ["c"]);
  assert.equal(queue.items[3].status, "new", "unselected new item untouched");
});

test("selection operations: all, none, invert, select new", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  await queue.analyseSingle("a", async () => fakeResult());
  queue.selectAll();
  assert.deepEqual(queue.items.map((i) => i.selected), [true, true]);
  queue.invertSelection();
  assert.deepEqual(queue.items.map((i) => i.selected), [false, false]);
  queue.selectNew();
  assert.deepEqual(queue.items.map((i) => i.selected), [false, true]);
  queue.selectNone();
  assert.deepEqual(queue.items.map((i) => i.selected), [false, false]);
});

test("removing the processing item cancels it and the run continues", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  addFile(queue, "b", "sha-b");
  const gate = deferred();
  const runPromise = queue.run(async (blob) => {
    if ((await blob.text()) === "a") await gate.promise;
    return fakeResult();
  });
  for (let i = 0; i < 50 && queue.items[0].status !== "processing"; i += 1) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(queue.remove("a"), true);
  gate.resolve();
  const outcome = await runPromise;
  assert.equal(outcome, "finished");
  assert.equal(queue.items.length, 1);
  assert.equal(queue.items[0].status, "completed");
});

test("uploading during a run adds as new and can append to the run", async () => {
  const queue = new QueueController();
  addFile(queue, "a", "sha-a");
  const gate = deferred();
  const runPromise = queue.run(async (blob) => {
    if ((await blob.text()) === "a") await gate.promise;
    return fakeResult();
  });
  for (let i = 0; i < 50 && queue.items[0].status !== "processing"; i += 1) {
    await new Promise((r) => setTimeout(r, 10));
  }
  addFile(queue, "b", "sha-b");
  assert.equal(queue.items[1].status, "new", "upload does not auto-analyse");
  const queued = queue.analyseScope("new", async () => fakeResult());
  assert.equal(queued, 1);
  assert.equal(queue.items[1].status, "pending");
  gate.resolve();
  await runPromise;
  assert.deepEqual(queue.items.map((i) => i.status), ["completed", "completed"]);
});

test("latest batch is tracked for the just-added highlight", () => {
  const queue = new QueueController();
  const batch = queue.nextBatch();
  const a = queue.add({ id: "a", fileName: "a.png", fileSize: 1, sha1: "s1", thumbnail: null, blob: new Blob(["a"]), batch });
  const b = addFile(queue, "b", "sha-b");
  assert.equal(a.batch, batch);
  assert.ok(b.batch > a.batch);
  assert.equal(queue.latestBatch, b.batch);
});

test("video snapshots: allowDuplicate keeps identical frames, group helpers work", async () => {
  const queue = new QueueController("en");
  const addSnap = (id, sec) =>
    queue.add({
      id,
      fileName: `clip @ 0:0${sec}.png`,
      fileSize: 10,
      sha1: "identical-frame",
      thumbnail: null,
      blob: new Blob([id]),
      allowDuplicate: true,
      videoGroupId: "g1",
      videoGroupName: "clip.mp4",
      videoTimestampSec: sec,
    });
  const a = addSnap("a", 0);
  const b = addSnap("b", 2);
  assert.equal(a.status, "new");
  assert.equal(b.status, "new", "identical snapshot frames are not duplicates");
  assert.equal(b.videoGroupId, "g1");
  assert.equal(b.videoTimestampSec, 2);
  assert.deepEqual(queue.itemsInGroup("g1").map((i) => i.id), ["a", "b"]);
  assert.deepEqual(queue.itemsInGroup("nope"), []);

  await queue.enqueue(["a"], async () => fakeResult());
  assert.equal(queue.items[0].status, "completed");
  assert.equal(queue.releaseBlob("a"), true);
  assert.equal(queue.releaseBlob("a"), false);
  assert.equal(queue.hasBlob("a"), false);
  assert.equal(queue.scopeCount("reanalyse-completed"), 0);
  assert.equal(queue.analyseSingle("a", async () => fakeResult()), false);
  // Enqueueing a released item skips it instead of failing its result.
  assert.equal(await queue.enqueue(["a"], async () => fakeResult()), "finished");
  assert.equal(queue.items[0].status, "completed");
  assert.ok(queue.items[0].result);

  // Photo duplicate detection is unchanged without allowDuplicate.
  const photo = queue.add({
    id: "p",
    fileName: "p.jpg",
    fileSize: 10,
    sha1: "identical-frame",
    thumbnail: null,
    blob: new Blob(["p"]),
  });
  assert.equal(photo.status, "duplicate");
  assert.equal("videoGroupId" in photo, false);

  assert.equal(queue.releaseGroupBlobs("g1"), 1, "only b still held a blob");
  const removed = queue.removeGroup("g1");
  assert.deepEqual(removed.map((i) => i.id), ["a", "b"]);
  assert.deepEqual(queue.items.map((i) => i.id), ["p"]);
});
