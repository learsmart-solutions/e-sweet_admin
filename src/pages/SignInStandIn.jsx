import React from "react";
import { navigate } from "../lib/router";
import { ROLES, homeFor, signIn } from "../lib/session";
import BrandLogo from "../components/BrandLogo";

// Stand-in for the Admin log in screen (Figma 451:13159), which Aneeq is
// building. It signs in as a sample person in each role so the shell,
// navigation and permissions can be tried before log in and the API exist.
const SAMPLE_PEOPLE = [
  { id: "t-heritage", name: "Heritage A.", role: "admin" },
  { id: "t-sade", name: "Sade K.", role: "attendant" },
  { id: "t-tunde", name: "Tunde E.", role: "chef" },
  { id: "r-musa", name: "Musa I.", role: "driver" },
];

const SignInStandIn = () => {
  const continueAs = (person) => {
    signIn(person);
    navigate(homeFor(person.role), { replace: true });
  };

  return (
    <main className="grid min-h-svh place-items-center px-4 py-10">
      <div className="flex w-full max-w-[400px] flex-col gap-6 rounded-[24px] bg-cream-light p-8 shadow-sm">
        <div className="flex items-center gap-1.5">
          <BrandLogo />
          <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-cream-light">
            ADMIN
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-extrabold">Sample sign-in</h1>
          <p className="text-sm text-muted">
            The real log in screen is still being built. Pick a sample person to
            see the dashboard as their role.
          </p>
        </div>
        <ul className="flex flex-col gap-2">
          {SAMPLE_PEOPLE.map((person) => (
            <li key={person.role}>
              <button
                type="button"
                onClick={() => continueAs(person)}
                className="flex w-full items-center justify-between rounded-2xl border border-sand bg-cream px-4 py-3 text-left font-semibold outline-none hover:border-ink focus-visible:ring-2 focus-visible:ring-tomato"
              >
                <span>{person.name}</span>
                <span className="text-sm font-normal text-muted">
                  {ROLES[person.role].label} →
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
};

export default SignInStandIn;
