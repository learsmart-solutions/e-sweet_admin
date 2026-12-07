import React from "react";
import searchIcon from "../assets/icons/search.svg";

// Figma "Page header" (444:10741): title and subtitle on the left, then an
// optional search field and any actions (usually one red button) on the
// right.
//
//   <PageHeader title="Live orders" subtitle="Friday 21 Nov · Kitchen open until 21:00"
//     search={{ placeholder: "Search order code or name", value, onChange }}
//     actions={<button className={buttonStyles.red}>+ Add dish</button>} />
const PageHeader = ({ title, subtitle, search, actions }) => (
  <header className="flex flex-wrap items-center gap-3">
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <h1 className="font-display text-[30px] leading-tight font-extrabold">{title}</h1>
      {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
    </div>

    {search && (
      <label className="flex h-[42px] w-full shrink-0 sm:w-[280px] items-center gap-2 rounded-full border border-ink/15 bg-cream-light px-3.5 focus-within:border-ink">
        <img src={searchIcon} alt="" width="16" height="16" className="size-4 shrink-0" />
        <span className="sr-only">{search.label ?? search.placeholder}</span>
        <input
          type="search"
          value={search.value}
          onChange={(event) => search.onChange(event.target.value)}
          placeholder={search.placeholder}
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
        />
      </label>
    )}

    {actions}
  </header>
);

export default PageHeader;
