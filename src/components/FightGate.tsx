import { use } from "react";
import { Navigate, Outlet, useParams } from "react-router";
import { fightById, loadFight } from "../data/fights";
import { useFightScope } from "../hooks/useFightScope";
import { FightDataContext } from "../lib/fightScope";
import { FightChooser } from "./FightChooser";

/** The pages of a fight (App.tsx). An address with an unknown fight opens Home. An address with
    no fight opens its page when the site has one fight, and asks you to pick one when it has more.
    It loads the fight's data the first time, and waits for it (App's Suspense shows an empty page
    meanwhile), so every page below can read the fight with useFight. */
export function FightGate() {
  const { fight: id } = useParams();
  const { fight } = useFightScope();
  if (id !== undefined && !fightById(id)) return <Navigate to="/" replace />;
  if (!fight) return <FightChooser />;
  // `use` waits for the fight's data: the same promise on every draw (loadFight), so it loads
  // once, and once it has loaded, `use` gives it at once. `use` may come after an early return,
  // unlike a hook, but it must run on every draw that reaches it.
  const data = use(loadFight(fight));
  return (
    <FightDataContext value={data}>
      <Outlet />
    </FightDataContext>
  );
}
