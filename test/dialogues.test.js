import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getAdvisorReply, hasPredefinedReply } from "../src/responseEngine.js";

const dialogueData = JSON.parse(
  await readFile(new URL("../src/dialogues.json", import.meta.url), "utf8"),
);

test("all ten predefined advisor dialogue responses remain matched", () => {
  const cases = [
    ["what happened?", 0],
    ["why are you angry?", 1],
    ["that was bad behavior", 2],
    ["I am just sitting", 3],
    ["come fast", 4],
    ["need time management", 5],
    ["can I come there?", 6],
    ["hello", 7],
    ["I disappointed you", 8],
    ["I didn't expect that", 9],
  ];

  assert.equal(dialogueData.dialogues.length, 10);
  for (const [message, responseIndex] of cases) {
    assert.equal(hasPredefinedReply(message), true, `${message} should use a predefined reply`);
    assert.equal(getAdvisorReply(message), dialogueData.dialogues[responseIndex]);
  }
});
