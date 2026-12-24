import { instrumentLayout } from "../defaults";

const artwork = "/images/instruments/celesta.webp";
const landscapeMask = `radial-gradient(
  ellipse 58% 55% at 30% 35%,
  black 0%,
  black 32%,
  rgb(0 0 0 / 75%) 50%,
  rgb(0 0 0 / 25%) 68%,
  transparent 84%
)`;
const portraitMask = `radial-gradient(
  ellipse 58% 52% at 38% 45%,
  black 0%,
  black 32%,
  rgb(0 0 0 / 75%) 50%,
  rgb(0 0 0 / 25%) 68%,
  transparent 84%
)`;

export const pianoIdentityLayout = instrumentLayout({
  landscape: {
     edge: "left",
    align: "start",
    side: "outside",
    gap: 6,
    figure: {
      src: artwork,
      width: "clamp(240px, 42vw, 1200px)",
      x: "-20%",
      y: "10%",
      rotation: "-12deg",
      scale: 1,
      opacity: 0.3,
      mask: landscapeMask,
    },
  },
  portrait: {
    edge: "bottom",
    align: "start",
    side: "outside",
    gap: 8,
    figure: {
      src: artwork,
      width: "clamp(300px, 140vw, 720px)",
      x: "0%",
      y: "-5%",
      rotation: "6deg",
      scale: 1,
      opacity: 0.3,
      mask: portraitMask,
    },
  },
});
