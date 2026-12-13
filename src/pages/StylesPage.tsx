// The styles page (/styles): how the site shows an answer, and every icon it uses, with what each
// one means. No tab leads here, only the footer; it is a reference for the owner, to check the styles side by
// side in light and dark mode. Each sample is the site's own component, so it shows the real style.
// The standard attacks come from src/lib/attacks.ts, the functions every fight draws them with.
// A click on an icon's card opens it zoomed in.
import { type ReactNode, use, useId, useMemo } from "react";
import "../components/arena/arena.css";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Shape } from "../components/arena/Shape";
import { Weapon } from "../components/arena/Weapon";
import { CastSquare } from "../components/CastSquare";
import { MechanicIcon } from "../components/MechanicIcon";
import { PageContainer } from "../components/PageContainer";
import { CATEGORIES } from "../data/categories";
import { loadEveryFight } from "../data/fights";
import { CATEGORY_ICON, CATEGORY_TEXT } from "../lib/categoryStyle";
import { FightDataContext } from "../lib/fightScope";
import { KINDS, kindInfo } from "../lib/kinds";
import { hitsFirst } from "../lib/layers";
import { READY_ROLES } from "../lib/party";
import { drillFor, everyKindOf } from "../lib/practice";
import { withSeed } from "../lib/random";
import { pageTitle } from "../lib/tabs";
import type { Category, Drill, DrillKind, FightData, Marker, Overlay, Scene } from "../types";
import {
  ANSWER_STYLES,
  ARENA_LINES,
  ATTACKS,
  type AttackSample,
  CATEGORY_MEANING,
  EXAMPLE_SOAK,
  EXAMPLE_SOAKED_BY,
  INTERFACE_GROUPS,
  KIND_GROUPS,
  MID,
  ROCKS,
  WEAPONS,
} from "./styles/samples";

/** How many abilities of the fights have a category. */
const rowsWith = (fights: readonly FightData[], cat: Category): number =>
  fights.flatMap((f) => f.abilities).filter((a) => a.cats.includes(cat)).length;

const CODES = ["STYL", "2345", "ZZZZ", "K7QM"];

/** The piece a marker on a player draws, as the arena draws a head marker. */
function markerPiece(marker: Marker): Overlay {
  switch (marker) {
    case "stack":
      return { t: "stackMark", x: 0, y: 0 };
    case "spread":
      return { t: "target", x: 0, y: 0 };
    case "meteor":
      return { t: "meteorMark", x: 0, y: 0 };
  }
}

/** Every piece a scene can draw: its floor, each step's pieces, and the marker on a player. A
    piece that depends on where you stand is drawn at your correct spot, or the middle. */
function piecesOf(scene: Scene): Overlay[] {
  const head = scene.headMark;
  return [
    ...scene.overlays,
    ...scene.steps.flatMap((st) => [
      ...(st.reveal ?? []),
      ...(st.cue ?? []),
      ...(st.hits ?? []),
      ...(st.leave ? [st.leave] : []),
      ...(st.revealOnSpot?.(st.stand ?? MID) ?? []),
    ]),
    ...(head ? [markerPiece(head.marker ?? "stack")] : []),
  ];
}

/** True when a drill draws a piece that `test` picks, in any variant, role or tried pattern. */
function drillDraws(d: Drill, test: (o: Overlay) => boolean): boolean {
  return (d.variants ?? [null]).some((v) =>
    READY_ROLES.filter((role) => drillFor(d, role)).some((role) =>
      CODES.some((code) => withSeed(code, () => piecesOf(d.build(role, v)).some(test))),
    ),
  );
}

function drillTitles(fights: readonly FightData[], keep: (d: Drill) => boolean): string[] {
  return fights.flatMap((f) => f.drills.filter(keep).map((d) => (fights.length > 1 ? `${f.info.short}: ${d.title}` : d.title)));
}

/** The titles of the Practice mechanics of a kind. */
const drillsOf = (fights: readonly FightData[], kind: DrillKind): string[] => drillTitles(fights, (d) => everyKindOf(d).includes(kind));

interface UsedByProps {
  titles: readonly string[];
}

/** The mechanics that use something, as a card shows them. */
function UsedBy({ titles }: UsedByProps) {
  return <p className="text-xs text-muted-foreground">{titles.length ? titles.join(" · ") : "No mechanic uses it yet."}</p>;
}

export function StylesPage() {
  // Every fight's data, for the lists of the mechanics that use each icon. The arena samples draw
  // at the first fight's sizes: they show the styles, not a fight.
  const fights = use(loadEveryFight());
  return (
    <FightDataContext value={fights[0]}>
      <main>
        <title>{pageTitle("Styles")}</title>
        <PageContainer className="space-y-10 py-6">
          <header className="space-y-1">
            <h1 className="font-display text-3xl font-bold">Styles</h1>
            <p className="text-muted-foreground">How the site shows an answer, and every icon it uses.</p>
          </header>

          <Section title="Answers">
            <ul className="grid gap-3 lg:grid-cols-2">
              {ANSWER_STYLES.map((a) => (
                <li key={a.name} className="space-y-3 rounded-lg border bg-card p-4">
                  <div className="space-y-1">
                    <h3 className="font-semibold">{a.name}</h3>
                    <p className="text-sm text-muted-foreground">{a.meaning}</p>
                  </div>
                  {a.sample}
                </li>
              ))}
            </ul>
          </Section>

          {KIND_GROUPS.map((group) => (
            <Section key={group.title} title={group.title}>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.kinds.map((kind) => (
                  <KindItem key={kind} kind={kind} fights={fights} />
                ))}
              </ul>
            </Section>
          ))}

          <Section title="Categories of the Timeline">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(CATEGORIES) as Category[]).map((cat) => (
                <CategoryItem key={cat} cat={cat} fights={fights} />
              ))}
            </ul>
          </Section>

          {INTERFACE_GROUPS.map((group) => (
            <Section key={group.title} title={group.title}>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.icons.map(({ icon: Icon, name, meaning }) => (
                  <IconItem
                    key={name}
                    picture={<Icon aria-hidden="true" className="size-6" />}
                    zoomed={<Icon aria-hidden="true" className="size-48" />}
                    name={name}
                    meaning={meaning}
                  />
                ))}
              </ul>
            </Section>
          ))}

          <Section title="Lines on the Arena">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ARENA_LINES.map((l) => (
                <IconItem
                  key={l.name}
                  picture={<ArenaPiece className="h-6 w-18">{l.piece}</ArenaPiece>}
                  zoomed={<ArenaPiece className="h-24 w-72">{l.piece}</ArenaPiece>}
                  name={l.name}
                  meaning={l.meaning}
                >
                  {l.drawnBy && <DrawnBy test={l.drawnBy} fights={fights} />}
                </IconItem>
              ))}
            </ul>
          </Section>

          <Section title="Rocks">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ROCKS.map((r) => (
                <IconItem
                  key={r.name}
                  picture={<ArenaSquare className="size-16" sample={r} />}
                  zoomed={<ArenaSquare className="size-56" sample={r} />}
                  name={r.name}
                  meaning={r.meaning}
                />
              ))}
            </ul>
          </Section>

          <Section title="Standard Attacks">
            <p className="text-muted-foreground">Every attack is one of these. Its size and place change, and for some, its direction.</p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ATTACKS.map((a) => (
                <IconItem
                  key={a.name}
                  picture={<ArenaSquare className="size-16" sample={a} />}
                  zoomed={<ArenaSquare className="size-56" sample={a} />}
                  name={a.name}
                  meaning={a.meaning}
                />
              ))}
            </ul>
          </Section>

          <Section title="The Boss's Weapons">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {WEAPONS.map((w) => (
                <IconItem
                  key={w.name}
                  picture={
                    <svg className="arena size-12" viewBox="44.5 44.5 11 11" aria-hidden="true">
                      <Weapon overlay={w.overlay} />
                    </svg>
                  }
                  zoomed={
                    <svg className="arena size-56" viewBox="44.5 44.5 11 11" aria-hidden="true">
                      <Weapon overlay={w.overlay} />
                    </svg>
                  }
                  name={w.name}
                  meaning={w.meaning}
                />
              ))}
            </ul>
          </Section>
        </PageContainer>
      </main>
    </FightDataContext>
  );
}

interface SectionProps {
  title: string;
  children: ReactNode;
}

/** One section of the page, named by its heading, so a screen reader can jump to it. */
function Section({ title, children }: SectionProps) {
  const id = useId();
  return (
    <section className="space-y-4" aria-labelledby={id}>
      <h2 id={id} className="font-display text-2xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

interface ArenaPieceProps {
  children: ReactNode;
  className?: string;
}

/** A small strip of the arena floor, 60 by 20 units, with one piece on it. */
function ArenaPiece({ children, className }: ArenaPieceProps) {
  return (
    <svg className={cn("arena", className)} viewBox="0 0 60 20" aria-hidden="true">
      <rect className="floor" x="0" y="0" width="60" height="20" />
      {children}
    </svg>
  );
}

interface ArenaSquareProps {
  sample: AttackSample;
  className?: string;
}

/** The arena floor, 100 units across (or the part of it the sample asks for), with the attack on
    it and the arena's edge on top. */
function ArenaSquare({ sample, className }: ArenaSquareProps) {
  return (
    <svg className={cn("arena", className)} viewBox={sample.view ?? "0 0 100 100"} aria-hidden="true">
      <rect className="floor" x="0" y="0" width="100" height="100" />
      {hitsFirst(sample.overlays).map((o, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of a sample never change order.
        <Shape key={i} overlay={o} />
      ))}
      <rect className="edge" x="0" y="0" width="100" height="100" />
    </svg>
  );
}

interface IconItemProps {
  picture: ReactNode;
  /** The picture zoomed in, for the dialog a click on the card opens. */
  zoomed: ReactNode;
  name: string;
  meaning: string;
  children?: ReactNode;
}

/** One icon: its picture, its name and what it means. A click anywhere on the card opens a dialog
    with the picture zoomed in. The name is the button, stretched over the card, so the card keeps
    its heading and a screen reader hears one button named after the icon. */
function IconItem({ picture, zoomed, name, meaning, children }: IconItemProps) {
  return (
    <li className="relative flex gap-4 rounded-lg border bg-card p-4 transition-colors has-[button:hover]:bg-accent">
      <div className="flex shrink-0 items-start gap-2">{picture}</div>
      <div className="min-w-0 space-y-1">
        <Dialog>
          <h3 className="font-semibold">
            <DialogTrigger className="text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-hidden focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {name}
            </DialogTrigger>
          </h3>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{name}</DialogTitle>
              <DialogDescription>{meaning}</DialogDescription>
            </DialogHeader>
            <div className="flex items-end justify-center gap-4 py-4">{zoomed}</div>
          </DialogContent>
        </Dialog>
        <p className="text-sm text-muted-foreground">{meaning}</p>
        {children}
      </div>
    </li>
  );
}

interface KindItemProps {
  kind: DrillKind;
  fights: readonly FightData[];
}

/** A kind of mechanic: its icon large and in its square on the list, and the mechanics that use it. */
function KindItem({ kind, fights }: KindItemProps) {
  // A role tower shows as the tanks' own, the only one today.
  const soakedBy = KINDS[kind].soakedBy ? EXAMPLE_SOAKED_BY : undefined;
  const { name, meaning, soaked } = kindInfo(kind, soakedBy);
  const drills = drillsOf(fights, kind);
  // A tower's number comes from each mechanic; 2 shows where it goes.
  const soak = soaked ? EXAMPLE_SOAK : undefined;
  return (
    <IconItem
      picture={
        <>
          <span className="flex size-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <MechanicIcon kind={kind} soak={soak} soakedBy={soakedBy} className="size-10" />
          </span>
          <CastSquare mark={{ cats: [], kind, soak, soakedBy }} />
        </>
      }
      zoomed={
        <>
          <span className="flex size-56 items-center justify-center rounded-3xl bg-primary text-primary-foreground">
            <MechanicIcon kind={kind} soak={soak} soakedBy={soakedBy} className="size-48" />
          </span>
          <CastSquare mark={{ cats: [], kind, soak, soakedBy }} />
        </>
      }
      name={name}
      meaning={meaning}
    >
      <UsedBy titles={drills} />
    </IconItem>
  );
}

interface CategoryItemProps {
  cat: Category;
  fights: readonly FightData[];
}

/** An ability category: its icon large, in its colour, and at its size beside a name, its cast's
    square with seconds on it, and how many abilities of the fight have it. */
function CategoryItem({ cat, fights }: CategoryItemProps) {
  const Icon = CATEGORY_ICON[cat];
  const rows = rowsWith(fights, cat);
  return (
    <IconItem
      picture={
        <>
          <Icon aria-hidden="true" className={cn("size-10", CATEGORY_TEXT[cat])} />
          <Icon aria-hidden="true" className={cn("size-4", CATEGORY_TEXT[cat])} />
          <CastSquare mark={{ cats: [cat] }}>12</CastSquare>
        </>
      }
      zoomed={<Icon aria-hidden="true" className={cn("size-48", CATEGORY_TEXT[cat])} />}
      name={CATEGORIES[cat]}
      meaning={CATEGORY_MEANING[cat]}
    >
      <p className="text-xs text-muted-foreground">{rows === 1 ? "1 ability in the fight." : `${rows} abilities in the fight.`}</p>
    </IconItem>
  );
}

interface DrawnByProps {
  test: (o: Overlay) => boolean;
  fights: readonly FightData[];
}

/** The mechanics that draw a piece on the arena. It builds every mechanic's patterns, so it runs
    once per card. */
function DrawnBy({ test, fights }: DrawnByProps) {
  const titles = useMemo(() => drillTitles(fights, (d) => drillDraws(d, test)), [fights, test]);
  return <UsedBy titles={titles} />;
}
