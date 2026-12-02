import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { assert, test } from "vitest";
import { Header } from "../../src/components/Header";
import { ThemeProvider } from "../../src/components/ThemeProvider";
import { TooltipProvider } from "../../src/components/ui/tooltip";
import { FIGHTS } from "../../src/data/fights";
import { FightContext } from "../../src/lib/fightScope";
import { render } from "../render";

test("the site name goes back to Home", async () => {
  render(
    <MemoryRouter initialEntries={["/sheet"]}>
      <ThemeProvider>
        <TooltipProvider>
          <Header />
          <Routes>
            <Route path="/" element={<p>Home page</p>} />
            <Route path="/sheet" element={<p>Cheat Sheet page</p>} />
          </Routes>
        </TooltipProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
  const title = screen.getByRole("link", { name: "FFXIV Raid Drills" });
  assert.equal(title.getAttribute("href"), "/");
  await userEvent.setup().click(title);
  assert.ok(screen.getByText("Home page"));
});

test("the header names the fight and the strats the positions follow", () => {
  render(
    <MemoryRouter>
      <FightContext value={{ fight: FIGHTS[0], base: "" }}>
        <ThemeProvider>
          <TooltipProvider>
            <Header />
          </TooltipProvider>
        </ThemeProvider>
      </FightContext>
    </MemoryRouter>,
  );
  const list = screen.getByRole("list", { name: "Fight and strats" });
  const tags = within(list)
    .getAllByRole("listitem")
    .map((li) => li.textContent);
  assert.deepEqual(tags, ["M11S The Tyrant (Savage)", "Hector (Toxic)", "Hector No Buddies", "Fixed (3CJ)"]);
});
