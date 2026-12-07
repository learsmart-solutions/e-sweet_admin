import React, { useEffect } from "react";
import BrandLogo from "../../components/BrandLogo";
import KitchenScene from "./KitchenScene";

// Figma "Admin · Log in" (451:13159): the kitchen at dusk on the left half
// (laptops and up) and a card on the right. On phones and tablets (drivers,
// the counter tablet) only the card shows. Log in, Activate account and
// Forgot password all use it.
//
// Props: title (the card's heading, also the tab title), intro (a line
// under it), children (the form).
const AuthLayout = ({ title, intro, children }) => {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · e'sweet Admin`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  return (
    <div className="flex min-h-svh">
      <aside className="relative hidden w-1/2 overflow-hidden bg-ink lg:block">
        <KitchenScene />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/0 to-ink/75" />
        <div className="absolute bottom-[88px] left-14 flex flex-col gap-2">
          <p className="text-[13px] font-bold tracking-[0.1em] text-sun">KITCHEN DASHBOARD</p>
          <p className="font-display text-[44px] leading-tight font-extrabold text-cream-light">
            Orders in, food out.
          </p>
          <p className="text-[15px] text-cream-light">20A Idiroko Road, Sango Otta</p>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="flex w-full max-w-[460px] flex-col gap-4 rounded-[28px] bg-cream-light p-6 sm:p-9">
          <BrandLogo />
          <h1 className="font-display text-[26px] leading-tight font-extrabold sm:text-[30px]">{title}</h1>
          {intro && <p className="text-sm leading-5 text-muted">{intro}</p>}
          {children}
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
