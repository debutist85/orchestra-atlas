import type { FamilyId, OrchestraInstrument } from "./orchestra";

// General orientation for the
// full-instrument view. Pending musical review like the rest of the
// explorer's copy.
export const instrumentDescriptions: Partial<Record<OrchestraInstrument, string>> = {
  violin:
    "The smallest and highest-pitched member of the orchestral string family. Known for its expressive, singing tone.",
  viola:
    "The middle voice of the string family, larger and lower than the violin. Known for its warm, darker tone.",
  cello:
    "The tenor voice of the string family, held upright between the knees. Known for its rich, singing tone.",
  doubleBass:
    "The largest and lowest member of the orchestral string family. Known for its deep, weighty tone.",
  flute:
    "The highest voice of the woodwind family. Known for its clear, bright tone.",
  oboe: "A double-reed woodwind just below the flute. Known for its penetrating, reedy tone.",
  clarinet:
    "A single-reed woodwind with a wide range. Known for its warm, flexible tone.",
  bassoon:
    "The bass voice of the woodwind family, played with a double reed. Known for its reedy, agile low notes.",
  horn: "A middle voice of the orchestral brass family, between the trumpet and the trombone. Known for its warm, rounded tone.",
  trumpet:
    "The highest and brightest voice of the orchestral brass. Known for its brilliant, penetrating tone.",
  trombone:
    "A lower brass voice, played with a slide rather than valves. Known for its broad, singing tone.",
  tuba: "The lowest voice of the orchestral brass. Known for its deep, rounded foundation.",
  timpani:
    "Tunable drums that give the orchestra both pitch and pulse. Known for their resonant, dramatic strokes.",
  pitchedPercussion:
    "Mallet instruments that sound definite pitches. Explore the marimba here.",
  unpitchedPercussion:
    "Drums and cymbals that color the rhythm. Explore the snare drum here.",
  harp: "A plucked string instrument with a wide span of pitches. Known for its cascading, resonant sound.",
  piano:
    "A keyboard instrument whose hammers strike strings. Known for its wide range and expressive touch.",
};

export const familyDescriptions: Record<FamilyId, string> = {
  strings:
    "Sound is produced by bowing or plucking stretched strings. Forming the expressive foundation of the orchestra, they range from delicate, lyrical melodies to rich, sweeping harmonies.",
  woodwinds:
    "Sound is produced by directing air across an opening or through a vibrating reed. Their distinctive tone colors bring warmth, agility and expressive detail to the orchestra.",
  brass:
    "Sound is produced by vibrating the lips against a mouthpiece. Known for their resonant, powerful voices, brass instruments bring brilliance, grandeur and dramatic depth to the orchestra.",
  percussion:
    "Sound is produced by striking, shaking or scraping instruments. Ranging from delicate accents to thunderous climaxes, percussion brings rhythm, texture and dramatic emphasis to the orchestra.",
  other:
    "Harp and keyboard instruments enrich the orchestra with distinctive textures and tone colors, ranging from delicate, shimmering accents to resonant harmonies and expressive melodic passages.",
};
