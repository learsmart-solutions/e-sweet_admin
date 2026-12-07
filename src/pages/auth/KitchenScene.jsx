import React from "react";
import sky from "../../assets/scene/sky.svg";
import skyline from "../../assets/scene/skyline.svg";
import street from "../../assets/scene/street.svg";
import roofSign from "../../assets/scene/roof-sign.svg";
import body from "../../assets/scene/body.svg";
import servingWindow from "../../assets/scene/window.svg";
import awning from "../../assets/scene/awning.svg";
import lights from "../../assets/scene/lights.svg";
import door from "../../assets/scene/door.svg";
import props from "../../assets/scene/props.svg";

// Figma "Scene / Container at dusk" (3:532): the container kitchen at
// night, drawn on a 1600 × 900 frame. It fills the height of whatever holds
// it and stays centred, so the sides crop on narrow panels. Positions are
// percentages of the frame and text sizes are in cqh (1cqh = 9px at full
// size), so everything scales together. Decoration only: hidden from
// screen readers.

const LAYERS = [
  { src: sky, inset: "0" },
  { src: skyline, inset: "44.56% -1.94% 23.44% -1.25%" },
  { src: street, inset: "73.33% 0 0 0" },
  { src: roofSign, inset: "20.67% 38.13% 73.11% 38.13%" },
  { src: body, inset: "26.44% 18.63% 23.11% 18.63%" },
  { src: servingWindow, inset: "35.56% 27.88% 34% 27.88%" },
  // The awning is drawn closed in its file; flipped, it hangs open.
  { src: awning, inset: "26.59% 28.13% 64.22% 28.13%", flip: true },
  { src: lights, inset: "28.95% 18.75% 65% 18.75%" },
  { src: door, inset: "36.67% 21.13% 25.33% 72.63%" },
  { src: props, inset: "60.44% 3.88% 23% 11.62%" },
];

// left / top in frame pixels (1600 × 900), size in frame pixels.
const px = (value, of) => `${(value / of) * 100}%`;
const cqh = (value) => `${(value / 9).toFixed(3)}cqh`;

const Label = ({ left, top, size, tracking = 0, className = "", children }) => (
  <p
    className={`absolute -translate-x-1/2 font-bold whitespace-nowrap ${className}`}
    style={{
      left: px(left, 1600),
      top: px(top, 900),
      fontSize: cqh(size),
      letterSpacing: cqh(tracking),
    }}
  >
    {children}
  </p>
);

const KitchenScene = () => (
  <div
    aria-hidden="true"
    className="absolute top-0 left-1/2 aspect-[16/9] h-full -translate-x-1/2 select-none"
    style={{ containerType: "size" }}
  >
    {LAYERS.map((layer) => (
      <div key={layer.src} className="absolute" style={{ inset: layer.inset }}>
        <img
          src={layer.src}
          alt=""
          draggable="false"
          className={`absolute inset-0 block size-full max-w-none ${layer.flip ? "-scale-y-100" : ""}`}
        />
      </div>
    ))}

    <Label left={800.5} top={197.5} size={18} tracking={6} className="text-cream">
      E’SWEET’S KITCHEN
    </Label>
    <p
      className="absolute -translate-x-1/2 font-logo leading-none font-extrabold whitespace-nowrap text-[#d62828]"
      style={{
        left: "50%",
        top: px(418, 900),
        fontSize: cqh(50),
        letterSpacing: cqh(-2),
        textShadow: "0 0 10px rgba(255,64,51,0.9), 0 0 28px rgba(255,51,38,0.6)",
      }}
    >
      e<span className="text-[#f2a516]">'</span>sweet
    </p>
    <Label left={799.5} top={606} size={20} tracking={5} className="text-cream">
      JOLLOF · SHAWARMA · SWALLOW · SMALL CHOPS
    </Label>
    <p
      className="absolute -translate-x-1/2 -translate-y-1/2 -rotate-90 font-display font-extrabold whitespace-nowrap text-cream"
      style={{ left: px(392, 1600), top: px(459, 900), fontSize: cqh(40), letterSpacing: cqh(4) }}
    >
      TAKE-OUT
    </p>
    <Label left={1212} top={478.5} size={13} tracking={1} className="text-tomato">
      OPEN
    </Label>
    <Label left={1476} top={589} size={14} tracking={2} className="text-sun">
      TODAY
    </Label>
    <div
      className="absolute -translate-x-1/2 text-center font-bold whitespace-nowrap text-cream"
      style={{ left: px(1476, 1600), top: px(616, 900), fontSize: cqh(12), lineHeight: cqh(20) }}
    >
      <p>Jollof 3.5k</p>
      <p>Suya 2.5k</p>
      <p>Zobo 800</p>
    </div>
  </div>
);

export default KitchenScene;
