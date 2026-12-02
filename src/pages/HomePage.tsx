// The Home page (/): what the site does, a card that links to each tab, and About Me.
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LearnPicture } from "../components/arena/LearnPicture";
import { ClickSpotIcon } from "../components/icons";
import { PageContainer } from "../components/PageContainer";
import type { FightData } from "../data/fights/types";
import { useFight } from "../hooks/useFight";
import { useFightLink } from "../hooks/useFightLink";
import { ROLES } from "../lib/party";
import { useSlotStore } from "../stores/slot";
import type { Role, SlotName } from "../types";

/** A card under "Start Here": one tab, in the order to learn the fight. */
interface StartCard {
  path: string;
  name: string;
  /** Its place in the order; the cheat sheet is a reference, with no step. */
  step?: number;
  about: string;
  count: string;
}

/** The tabs to start with, in order, then the cheat sheet. */
const startCards = (fight: FightData): readonly StartCard[] => [
  {
    path: "/learn",
    name: "Learn",
    step: 1,
    about: "What each mechanic does, with a picture.",
    count: `${fight.learnCards.length} questions`,
  },
  {
    path: "/practice",
    name: "Practice",
    step: 2,
    about: "Click where you stand, one mechanic at a time.",
    count: `${fight.drills.length} mechanics`,
  },
  { path: "/timeline", name: "Timeline", step: 3, about: "Which mechanic comes next.", count: `${fight.timelineCards.length} questions` },
  {
    path: "/pressure",
    name: "Pressure",
    step: 4,
    about: "All of it fast: timed questions, or the whole fight on the clock.",
    count: "Quick round or full fight",
  },
  { path: "/sheet", name: "Cheat Sheet", about: "Everything on one page.", count: "One page" },
];

/** Why the tool exists, in the author's words. */
const ABOUT_ME = [
  "I have played Final Fantasy XIV for more than ten years and tried savage raiding many times. As a casual player, I struggle to master the mechanics, and I cannot practice in the game as much as I would like.",
  "So I built this tool to learn fights outside the game, at my own pace, without making seven other people wait for me. I hope it helps you too.",
];

/** Each role as its players, inside a sentence. */
const PLAYERS: Record<Role, string> = { Tank: "tanks", Healer: "healers", Melee: "melee", Ranged: "ranged" };

/** The roles that have drills today, at the start of a sentence, such as "Healers" or "Tanks and
    healers". They come from the role switch, so Home needs no change when a role comes in. */
const rolesToday = (): string => {
  const list = listOf(ROLES.filter((r) => r.ready).map((r) => PLAYERS[r.role]));
  return list.charAt(0).toUpperCase() + list.slice(1);
};
/** Words in a sentence: "a", "a and b", "a, b and c". */
const listOf = (words: readonly string[]): string =>
  words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : (words[0] ?? "");
/** The roles that have drills, and those still to come, as Home's "Today" line says them. */
const TODAY = listOf(ROLES.filter((r) => r.ready).map((r) => PLAYERS[r.role]));
const LATER = ROLES.filter((r) => !r.ready).map((r) => PLAYERS[r.role]);

interface TabSketchProps {
  /** The tab's address, such as "/learn". */
  path: string;
  fight: FightData;
  slot: SlotName;
}

/** A sketch of a tab behind its Start Here card's text, across the whole card: what you see on
    that tab, made of the site's own pictures and plain bars. In grey and faded, so the text stays
    easy to read and the arena's colours keep their meanings. What is drawn over a picture takes the
    arena's own dark ink, since the arena floor stays light in dark mode too. A new player tells the cards apart
    before reading them. Hidden from screen readers: the card's name says where it goes. */
function TabSketch({ path, fight, slot }: TabSketchProps) {
  const picture = (card: string) => fight.pictures[card]?.(slot);
  const { learn, practice, pressure, sheet } = fight.startPictures;
  let sketch: ReactNode = null;
  if (path === "/learn") {
    // A question: its picture with the first answer shown on it, and the answers beside it.
    const fig = picture(learn);
    sketch = fig && (
      <>
        <LearnPicture fig={fig} answered={false} preview={fig.options?.[0]} label="" className="block h-auto w-full" />
        <div className="absolute inset-y-0 right-4 flex w-2/5 flex-col justify-center gap-2">
          <div className="h-7 rounded-md bg-arena-ink" />
          <div className="h-7 rounded-md border-2 border-arena-ink" />
          <div className="h-7 rounded-md border-2 border-arena-ink" />
        </div>
      </>
    );
  } else if (path === "/practice") {
    // A mechanic before you answer, and the pointer clicking where you stand.
    const fig = picture(practice);
    sketch = fig && (
      <>
        <LearnPicture fig={fig} answered={false} label="" className="block h-auto w-full" />
        <ClickSpotIcon className="absolute top-1/2 left-2/3 size-16 fill-arena-ink text-arena-ink" />
      </>
    );
  } else if (path === "/timeline") {
    // The casts coming up: a square for each, with its name as a bar.
    sketch = (
      <div className="absolute inset-y-0 right-6 flex w-1/2 flex-col justify-center gap-2">
        {["w-4/5", "w-3/5", "w-full", "w-2/5", "w-3/4"].map((width) => (
          <div key={width} className="flex items-center gap-2">
            <span className="size-6 shrink-0 rounded-md bg-foreground" />
            <span className={cn("h-3 rounded-full bg-foreground", width)} />
          </div>
        ))}
      </div>
    );
  } else if (path === "/pressure") {
    // The fight on the clock: the arena, the boss's cast bar and your time running out.
    const fig = picture(pressure);
    sketch = fig && (
      <>
        <LearnPicture fig={fig} answered label="" className="block h-auto w-full" />
        <div className="absolute inset-x-1/4 top-5 h-5 overflow-hidden rounded-md border-2 border-arena-ink">
          <div className="h-full w-3/5 bg-arena-ink" />
        </div>
        <div className="absolute inset-x-6 bottom-4 h-3 overflow-hidden rounded-full border-2 border-arena-ink">
          <div className="h-full w-1/4 bg-arena-ink" />
        </div>
      </>
    );
  } else {
    // A page of pictures, one for each mechanic.
    sketch = (
      <div className="grid grid-cols-3 gap-2 p-2">
        {sheet.map((card) => {
          const fig = picture(card);
          return fig && <LearnPicture key={card} fig={fig} answered label="" className="block h-auto w-full rounded-sm" />;
        })}
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center opacity-10 grayscale">
      {sketch}
    </div>
  );
}

interface OutLinkProps {
  href: string;
  children: string;
}

/** A link to another site, which opens in a new tab. */
function OutLink({ href, children }: OutLinkProps) {
  return (
    <a href={href} target="_blank" rel="noopener" className="text-primary underline underline-offset-4">
      {children}
    </a>
  );
}

export function HomePage() {
  const slot = useSlotStore((s) => s.slot);
  const fight = useFight();
  const link = useFightLink();
  /** The Learn card's answer picture at the top of the page: the first mechanic of the fight,
      with the party's spot in green and you in it. */
  const fig = fight.pictures[fight.hero.card]?.(slot);
  return (
    <main>
      <PageContainer className="space-y-10 py-6">
        {/* The banner: a gradient from the top left, sage in light mode and pale green in dark mode
            (the banner colour in app.css), with a Learn card's answer picture in a frame: white in light
            mode, dark in dark mode. On a phone the picture is a short strip from the middle of the
            arena, and the frame still goes all the way around it. */}
        <section className="flex flex-col gap-6 rounded-xl border bg-linear-135 from-banner/60 to-card dark:from-banner to-60% p-6 shadow-sm sm:flex-row sm:items-center">
          {fig && (
            <div className="shrink-0 rounded-lg bg-white p-1.5 shadow-md sm:w-60 dark:bg-card">
              <div className="overflow-hidden rounded-md max-sm:h-28">
                <LearnPicture
                  fig={fig}
                  answered
                  label={fight.hero.label}
                  // On a phone: the picture is 108 units wide, with 4 units of room each side of the
                  // 100-unit arena. Make it 108% wide and move it 4% left, so the arena floor fills
                  // the strip from edge to edge and the white frame is the same on every side.
                  className="block h-auto w-full max-sm:-mt-[41%] max-sm:-ml-[4%] max-sm:w-[108%] max-sm:max-w-none"
                />
              </div>
            </div>
          )}
          <div className="space-y-3">
            <h2 className="font-display text-3xl tracking-wide text-balance">Practice Savage Mechanics Without a Party</h2>
            {/* What the site is for and who it is for, first: a player who has read the guides
                practices here, and a player on another strat or role sees the spots will not match. */}
            <p className="font-semibold">Practice fights you already studied, without being in the game.</p>
            <p>Read the guide and watch a video first. This site does not teach a fight from scratch.</p>
            <p>
              Spots follow the <OutLink href={fight.links.guide}>wtfdig strat</OutLink> named at the top.
              {LATER.length > 0 && ` ${rolesToday()} only for now.`}
            </p>
            <p>
              You are set as <span className="font-semibold">{slot}</span>. Change it with the Light Party switch at the top. Your progress
              stays in this browser.
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-2xl tracking-wide">Start Here</h2>
          <p className="text-sm text-muted-foreground">Go in order.</p>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {startCards(fight).map((c) => (
              <li key={c.path}>
                <Link
                  to={link(c.path)}
                  className="block h-full rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {/* The banner's gradient, lighter, under a faded sketch of the tab. Pointing at a
                      card deepens the gradient. */}
                  <Card className="relative h-full overflow-hidden bg-linear-135 from-banner/30 to-card to-60% transition-colors hover:from-banner/60 dark:from-banner/25 dark:hover:from-banner/50">
                    <TabSketch path={c.path} fight={fight} slot={slot} />
                    <CardHeader className="relative">
                      {/* The step's number, large, in the condensed face; the cheat sheet has none. */}
                      {c.step ? (
                        <span className="font-display text-4xl leading-none text-muted-foreground">{c.step}</span>
                      ) : (
                        <Badge variant="secondary">Reference</Badge>
                      )}
                      <CardTitle className="font-display text-xl tracking-wide">{c.name}</CardTitle>
                      <CardDescription>{c.about}</CardDescription>
                    </CardHeader>
                    <CardFooter className="relative mt-auto text-xs text-muted-foreground">{c.count}</CardFooter>
                  </Card>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        {/* About Me: the text, and my character beside it. On a phone the picture goes on top. It
            matches the banner: the same gradient, from the picture's side (top right), and the
            picture in the same frame. */}
        <section className="flex flex-col-reverse gap-6 rounded-xl border bg-linear-225 from-banner/60 to-card to-60% p-6 shadow-sm sm:flex-row sm:items-center dark:from-banner">
          <div className="min-w-0 flex-1 space-y-3">
            <h2 className="font-display text-2xl tracking-wide">About Me</h2>
            {ABOUT_ME.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p className="rounded-lg bg-muted px-3 py-2 text-sm">
              Today: {fight.info.short} {TODAY}. Coming later: {listOf([...LATER, "more fights"])}.
            </p>
            <p className="text-sm text-muted-foreground">
              Positions follow the <OutLink href={fight.links.guide}>wtfdig guide</OutLink>; attack sizes come from{" "}
              <OutLink href={fight.links.bossmod}>BossMod</OutLink> and times from <OutLink href={fight.links.cactbot}>cactbot</OutLink>.
            </p>
          </div>
          {/* My character: a static file in public/, cropped wide and aimed a fifth of the way down, so
              it shows the face, the card and both arms. */}
          <div className="w-full shrink-0 rounded-lg bg-white p-1.5 shadow-md sm:w-[42%] sm:max-w-85 dark:bg-card">
            <img
              src="/nydori-banner.jpeg"
              width={436}
              height={800}
              loading="lazy"
              decoding="async"
              alt="My character in Final Fantasy XIV, in a green hooded robe, holding up a card"
              className="block h-50 w-full rounded-md object-cover object-[50%_20%] sm:h-60"
            />
          </div>
        </section>
      </PageContainer>
    </main>
  );
}
