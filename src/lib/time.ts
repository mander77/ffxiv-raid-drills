// Fight times as text. A fight time is seconds into the fight; the text is minutes and seconds.

/** "1:24" to 84. */
export const sec = (t: string): number => {
  const [m, s] = t.split(":").map(Number);
  return m * 60 + s;
};
/** 84 to "1:24". The seconds round down, as on a clock, so 119.6 is "1:59". */
export const clock = (t: number): string => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
/** 84.6 to "1:25": the nearest second, as the cheat sheet's timeline and the mechanic text write
    a time. */
export const nearClock = (t: number): string => clock(Math.round(t));
/** The first time in a card's time text, in seconds: "0:50 to 1:45" and "0:50" both give 50. */
export const firstSec = (t: string): number => sec(t.match(/\d+:\d{2}/)?.[0] ?? "0:00");
