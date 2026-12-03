import React from "react";
import mark from "../assets/logo-mark.svg";

// Figma "Logo": the 2026 container mark next to the wordmark, drawn as live
// text so it stays sharp. `markOnly` is the collapsed sidebar's version.
const BrandLogo = ({ markOnly = false }) => {
  if (markOnly) {
    return <img src={mark} alt="e'sweet" width="52" height="31" className="block h-[31px] w-[52px]" />;
  }

  return (
    <span className="flex items-center gap-[6.5px]">
      <img src={mark} alt="" width="48" height="29" className="block h-[28.7px] w-[47.5px]" />
      <span
        className="font-logo text-[21px] leading-none font-extrabold tracking-[-0.05em] text-tomato"
        aria-label="e'sweet"
      >
        e<span className="text-sun">'</span>sweet
      </span>
    </span>
  );
};

export default BrandLogo;
