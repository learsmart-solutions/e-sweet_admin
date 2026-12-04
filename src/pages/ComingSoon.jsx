import React from "react";
import PageHeader from "../components/PageHeader";
import EmptyState from "../components/EmptyState";

// Placeholder for a section whose page hasn't been built yet. Replace it by
// setting the section's `page` in src/sections.js.
const ComingSoon = ({ section }) => (
  <div className="flex flex-col gap-8">
    <PageHeader title={section.title ?? section.label} subtitle="Not built yet" />
    <div className="grid place-items-center pt-16">
      <EmptyState title={`${section.title ?? section.label} is on its way`}>
        {section.owner === "Not designed yet"
          ? "There's no design for this page yet."
          : section.owner
            ? `${section.owner} is building this page.`
            : "Nobody has been assigned to build this page yet."}
      </EmptyState>
    </div>
  </div>
);

export default ComingSoon;
