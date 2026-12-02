// Fight times as text: minutes and seconds.
import { assert, test } from "vitest";
import { clock, nearClock, sec } from "../../src/lib/time";

test("sec reads minutes and seconds", () => {
  assert.equal(sec("1:24"), 84);
  assert.equal(sec("0:05"), 5);
});

test("clock rounds the seconds down, as a clock does", () => {
  assert.equal(clock(84), "1:24");
  assert.equal(clock(119.6), "1:59");
  assert.equal(clock(5), "0:05");
});

test("nearClock rounds to the nearest second", () => {
  assert.equal(nearClock(84.6), "1:25");
  assert.equal(nearClock(84.4), "1:24");
});
