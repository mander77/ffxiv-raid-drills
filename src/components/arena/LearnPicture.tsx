import { useArenaSizes } from "../../hooks/useArenaSizes";
import { takeTetherEnd, zoneCorners } from "../../lib/geometry";
import { pastEndsOf, pieceLayers } from "../../lib/layers";
import { withoutChangedRocks } from "../../lib/rocks";
import { splitViewOf } from "../../lib/splitFraming";
import { spreadMarks } from "../../lib/spreadMarks";
import type { Overlay, Picture, Point, Preview, Role, TakeTether } from "../../types";
import { Arena } from "./Arena";
import { BossMark } from "./BossMark";
import { Pieces } from "./Pieces";
import { Shape } from "./Shape";
import { TakenTether } from "./TakenTether";
import { Tether } from "./Tether";
import { YouMark } from "./YouMark";
import { ZoneArea } from "./ZoneArea";

export interface LearnPictureProps {
  fig: Picture;
  /** True once the question is answered: the picture shows what the mechanic does and the correct
      spot in green. */
  answered: boolean;
  label: string;
  /** One answer to preview before you answer, in the neutral colour. */
  preview?: Preview;
  /** Your role: during the Arena Split, once the question is answered, the picture frames the
      platform your mark is on. Before the answer, or left out, it shows the whole split. */
  you?: Role;
  className?: string;
}

/** A still arena picture for a quiz question. Until it is answered, it shows the setup, or the
    setup with one answer previewed. After the answer, it shows what the mechanic does and the
    correct spot in green. */
export function LearnPicture({ fig: f, answered, label, preview, you, className }: LearnPictureProps) {
  const sizes = useArenaSizes();
  const extra = answered ? (f.after ?? []) : preview ? preview.pieces : (f.before ?? []);
  const pieces = [...f.overlays, ...extra];
  // The players on the answer picture, but not those the picture draws itself.
  const drawn = new Set(pieces.flatMap((o) => (o.t === "mark" ? [o.label] : [])));
  // TS note: Object.entries gives [key, value] pairs with string keys; `as` names them as roles.
  const players = answered ? (Object.entries(f.party ?? {}) as [Role, [number, number]][]).filter(([who]) => !drawn.has(who)) : [];
  const party = players.filter(([who]) => who !== you);
  // Your own mark, wherever the picture puts it, drawn in its glow (YouMark) instead.
  const isYours = (o: Overlay): boolean => o.t === "mark" && o.label === you;
  const yours: Point[] = [
    ...pieces.flatMap((o): Point[] => (o.t === "mark" && isYours(o) ? [[o.x, o.y]] : [])),
    ...players.flatMap(([who, at]) => (who === you ? [at] : [])),
  ];
  const zones = answered
    ? // biome-ignore lint/suspicious/noArrayIndexKey: the zones of a picture never change order.
      (f.answer ?? []).map((z, i) => <ZoneArea key={i} zone={z} look="correct" />)
    : // biome-ignore lint/suspicious/noArrayIndexKey: the zones of a picture never change order.
      (preview?.zones ?? []).map((z, i) => <ZoneArea key={i} zone={z} look="pick" />);
  // During the split the question shows the whole split, both platforms and their portals, so you
  // see what it asks about before you answer (no spots to keep: the whole split). Once answered,
  // the picture slides to your platform: your mark, where a knockback throws a player, and the
  // correct area all stay in view.
  const keep: Point[] =
    you && answered
      ? [...yours, ...pieces.flatMap((o): Point[] => (o.t === "knockback" ? [[o.x2, o.y2]] : [])), ...(f.answer ?? []).flatMap(zoneCorners)]
      : [];
  const layers = pieceLayers(withoutChangedRocks(pieces, pieces));
  // Every other player's mark, the picture's own and the party's, drawn a little apart where
  // players stand on top of each other or on you. Yours stay put.
  const ownMarks = layers.marks.flatMap((o): [Role, Point][] => (o.t === "mark" && !isYours(o) ? [[o.label, [o.x, o.y]]] : []));
  const drawnAt = spreadMarks([
    ...[...ownMarks, ...party].map(([who, at]) => ({ who, at })),
    ...(you ? yours.map((at) => ({ who: you, at, fixed: true })) : []),
  ]);
  /** A mark of another player, at its i-th drawn place. */
  const otherMark = (who: Role, i: number): Overlay => ({ t: "mark", x: drawnAt[i][0], y: drawnAt[i][1], label: who });
  /** Where each other player's mark is drawn. */
  const markAt = new Map([...ownMarks, ...party].map(([who], i) => [who, drawnAt[i]]));
  // A tether a player takes runs to its player once the picture has them on its line: their mark,
  // or on the answer their spot.
  const placed = new Map<string, Point>([
    ...players,
    ...pieces.flatMap((o): [string, Point][] => (o.t === "mark" ? [[o.label, [o.x, o.y]]] : [])),
  ]);
  /** A taken tether's player end: the player's mark once they hold it, else its rock. */
  const takenEnd = (t: TakeTether): Point => {
    const at = placed.get(t.by),
      end = takeTetherEnd(t, at);
    return end === at ? (markAt.get(t.by) ?? end) : end;
  };
  return (
    <Arena
      label={label}
      split={f.split}
      view={splitViewOf(keep, sizes.split)}
      pastEnds={pastEndsOf(pieces)}
      className={className}
      layers={{
        ground: <Pieces pieces={layers.ground} />,
        weapons: <Pieces pieces={layers.weapons} />,
        pushes: <Pieces pieces={layers.pushes} />,
        labels: <Pieces pieces={layers.labels} />,
        // The other players' marks, then yours over them, then the head markers on top.
        marks: (
          <>
            {ownMarks.map(([who], i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a picture's marks never change order.
              <Shape key={i} overlay={otherMark(who, i)} />
            ))}
            {you &&
              // biome-ignore lint/suspicious/noArrayIndexKey: a picture's marks never change order.
              yours.map(([x, y], i) => <YouMark key={i} you={you} x={x} y={y} />)}
            <Pieces pieces={layers.marks.filter((o) => o.t !== "mark")} />
          </>
        ),
        tethers: (
          <>
            <Pieces pieces={layers.tethers} />
            {party.flatMap(([who, at]) => {
              const portal = f.tethers?.party?.[who];
              return portal ? [<Tether key={who} portal={portal} to={markAt.get(who) ?? at} stands={at} other />] : [];
            })}
            {f.tethers?.take?.map((t) => (
              <TakenTether key={t.by} tether={t} to={takenEnd(t)} other={you !== undefined && t.by !== you} />
            ))}
          </>
        ),
        zones,
        boss: f.boss ? <BossMark boss={f.boss} /> : null,
        party: party.map(([who], i) => <Shape key={who} overlay={otherMark(who, ownMarks.length + i)} />),
      }}
    />
  );
}
