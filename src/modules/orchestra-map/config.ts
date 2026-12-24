import { familyNames, instrumentMetadata, type OrchestraInstrument } from '../../domain/orchestra'
export type { OrchestraInstrument } from '../../domain/orchestra'

export type OrchestraFamily =
  | "strings"
  | "woodwinds"
  | "brass"
  | "percussion"
  | "auxiliary";
export type OrchestraSectionId =
  | "strings"
  | "woodwinds"
  | "brass"
  | "percussion"
  | "keyboard-instruments"
  | "plucked-instruments"
  | "conductor"
  | "grid";

export type OrchestraSceneConfig = {
  visuals: OrchestraVisualSettings;
  orchestraScale: number;
  conductorOrigin: [number, number, number];
  showNodeNumbers: boolean;
  showConductor: boolean;
  hiddenNodeIds: string[]; // Stable IDs, e.g. 'grid-r0-s0'; removal from this list restores a node.
  nodeSections: Partial<Record<string, OrchestraSectionId>>; // Semantic overrides by stable grid ID.
  defaultNodeSection: OrchestraSectionId;
  instrumentGroups: Partial<Record<OrchestraSectionId, {
    instrument: OrchestraInstrument;
    name: string;
    nodeIds: string[];
    color?: string; // Solid hue; neighboring groups form the family wash.
    colorBands?: { id: string; color: string; nodeIds: string[] }[]; // Extra hues inside one instrument.
  }[]>>;
  sectionHoverRegions: {
    enabled: boolean;
    padding: number; // World-space expansion beyond each real node's own edge.
  };
  nodeSizeMultipliers: Partial<Record<string, number>>; // Radius/diameter scale; never changes the node center.
  polarGrid: {
    innerRadius: number;
    ringCount: number;
    radialSpacing: number;
    fanStartAngle: number;
    fanEndAngle: number;
    spokeCount: number;
    nodeRadius: number;
    monochromeGrid: boolean;
    showGuides: boolean; // Only visible in development debug mode.
  };
  sections: Record<
    OrchestraSectionId,
    {
      name: string;
      family: OrchestraFamily;
      color: string;
    }
  >;
  camera: {
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    desktopOccupancy: number; // Fraction of the viewport the full-orchestra formation fills on desktop widths (>=1024px), up to maxOrchestraFramingViewport. See cameraFocus() in three/camera-focus.ts.
  };
};

// Art direction only. Per-section interaction values live in visual-state.ts.
// These settings are staged for the upcoming material/floor implementation.
export type OrchestraVisualSettings = {
  performance: {
    maxPixelRatio: number;
    maxRenderPixels: number;
    frameRate: number;
    antialias: boolean;
    antialiasSamples: number;
  };
  exposure: number; // Tone-mapping exposure; bloom uses the original HDR brightness.
  nodes: {
    ghost: {
      enabled: boolean;
      intervalSeconds: number;
      durationSeconds: number;
      opacity: number;
      offset: number;
      familyOpacity: number;
      familyDurationSeconds: number;
      familyOffset: number;
      selectedOpacity: number;
      selectedDurationSeconds: number;
      selectedOffset: number;
    };
    idle: {
      enabled: boolean;
      pulsePeriodSeconds: number; // Luminosity/glow pulse; geometry stays fixed.
      brightnessVariation: number; // Fractional pulse amplitude around neutral brightness.
    };
    // A rim/outline that lights up while an instrument is genuinely audible in
    // the recording (derived from real audio content), independent of zoom
    // and navigation dimming — distinct from the ghost wave and node color.
    audioHighlight: {
      enabled: boolean;
      color: string;
      offsetScale: number; // Outline shell radius at full intensity, as a multiple of the node radius.
      opacity: number; // Base musical rim opacity; invitation may fade it per instance.
      minActivity: number; // Floor (0..1) a ring jumps to on an instrument's onset, so quiet entrances show immediately.
      attackEasingRate: number; // Exponential blend rate (per second) while activity is rising — kept high for a prompt, visible onset.
      releaseEasingRate: number; // ...while falling — kept lower so the rim lingers/fades naturally after a note ends.
    };
    shape: "sphere" | "disk";
    diskThickness: number; // Thickness as a fraction of the node radius.
    emissiveIntensity: number;
    roughness: number;
    internalShadow: number; // 0–1 directional shading of the luminous interior.
    palette: {
      hueVariationDegrees: number;
      brightnessVariation: number; // Fractional variation around the base brightness.
    };
  };
  glow: {
    enabled: boolean;
    strength: number;
    radius: number;
    threshold: number;
  };
  floor: {
    enabled: boolean;
    color: string;
    clearance: number; // World units below the lowest sphere, before preset scaling.
    roughness: number;
    stageGlow: {
      enabled: boolean;
      color: string; // Lit floor tone at the center of the installation.
      radius: number; // Canonical world units, side-to-side spread.
      depthRadius: number; // Canonical world units, toward/away-from-camera spread.
      offset: number; // Canonical world units to shift the bright spot toward the viewer.
      intensity: number; // 0–1 blend toward `color` at the peak.
    };
    reflections: {
      enabled: boolean;
      mode: "original" | "softened";
      strength: number;
      blur: number;
      resolution: number;
      distance: number; // Canonical floor distance before softened reflections disappear.
    };
    shadows: { enabled: boolean; opacity: number; softness: number };
    lightSpill: { enabled: boolean; strength: number; radiusScale: number }; // Broad ambient wash.
    localPools: {
      enabled: boolean;
      intensity: number;
      radius: number; // Canonical world units, independent of player height.
      softness: number; // 0–1 feather width.
      density: number; // Fraction of players contributing, selected by stable ID.
      groundOffset: number; // Height above the stage, before preset scaling.
      stretch: number; // Depth-axis elongation, simulating a reflection falling toward the viewer.
    };
  };
  interaction: {
    transitionSeconds: number;
    neutralIntensity: number; // Baseline brightness; reserve HDR headroom for highlighting.
    familyIntensity: number; // Persistent family selection, leaving headroom for instruments.
    // Hover steps, each brighter than the last: hoveredIntensity (a family
    // on the full map) < instrumentHoveredIntensity (an instrument at family
    // depth) < selectedInstrumentHoveredIntensity (the selected instrument
    // at instrument depth, the brightest any node gets).
    instrumentHoveredIntensity: number; // Transient emphasis within the selected family.
    selectedInstrumentHoveredIntensity: number; // Hovering the selected instrument at instrument depth.
    hoveredIntensity: number; // Transient pointer emphasis, below a highlighted section.
    dimmedIntensity: number; // Main-map intensity multiplier at emphasis -1.
    minimapDimmedIntensity: number; // Brighter peripheral nodes in inspection.
    highlightedIntensity: number; // Intensity multiplier at emphasis +1.
  };
    // Ambient appearance only. Does not move seating, labels, or the camera.
    idleAnimation: {
    enabled: boolean;
    brightnessMin: number;
    brightnessMax: number;
    durationMin: number;
    durationMax: number;
    scaleAmount: number;
    reflectionResponse: number;
  };
  // The selected instrument's lights while its 3D model prepares; see
  // three/loading-wave.ts. Never moves other instruments' lights.
  loadingWave: {
    periodSeconds: number;
    singlePeriodSeconds: number;
    fullPeriodNodeCount: number;
    amplitude: number;
    glow: number;
    neighborDelaySeconds: number;
    maxSpreadCycles: number;
    directionDegrees: number;
    blendInSeconds: number;
    blendOutSeconds: number;
    minimumCycles: number; // Preparation lasts at least this many cycles, even when the model is cached or absent.
  };
};

export const orchestraSceneConfig: OrchestraSceneConfig = {
  visuals: {
    performance: {
      maxPixelRatio: 1.5,
      maxRenderPixels: 3000000,
      frameRate: 30,
      antialias: true,
      antialiasSamples: 4,
    },
    exposure: 1,
    nodes: {
      ghost: {
        enabled: true,
        // T (intervalSeconds) is shared across every level and must never
        // differ per zoom depth — see the vertex shader comment in
        // node-ghost.ts for why. Idle's longer durationSeconds only makes
        // each pulse linger longer against that same unchanged clock, for a
        // slower, more sustained ambient feel while zoomed all the way out.
        intervalSeconds: 0.85,
        durationSeconds: 2.3,
        opacity: 0.1,
        offset: 0.7,
        familyOpacity: 0.18,
        familyDurationSeconds: 1.9,
        familyOffset: 0.85,
        selectedOpacity: 0.23,
        selectedDurationSeconds: 1.9,
        selectedOffset: 0.95,
      },
      idle: {
        enabled: false,
        pulsePeriodSeconds: 6,
        brightnessVariation: 0,
      },
      audioHighlight: {
        enabled: true,
        color: "#ffffff",
        offsetScale: 1.38,
        opacity: 1,
        minActivity: 0.35,
        attackEasingRate: 20,
        releaseEasingRate: 6,
      },
      shape: "disk",
      diskThickness: 0.12,
      emissiveIntensity: 1.2,
      roughness: 0.55,
      internalShadow: 0.95,
      palette: { hueVariationDegrees: 8, brightnessVariation: 0.12 },
    },
    glow: { enabled: true, strength: 0.3, radius: 0.4, threshold: 0.65 },
    floor: {
      enabled: false,
      color: "#101216",
      clearance: 0.15,
      roughness: 0.2,
      stageGlow: {
        enabled: true,
        color: "#4a453c",
        radius: 9,
        depthRadius: 4.5,
        offset: 2,
        intensity: 0.55,
      },
      reflections: {
        enabled: false,
        mode: "softened",
        strength: 0.35,
        blur: 1.2,
        resolution: 512,
        distance: 1.2,
      },
      shadows: { enabled: false, opacity: 0.25, softness: 0.7 },
      lightSpill: { enabled: false, strength: 0.15, radiusScale: 3 },
      localPools: {
        enabled: false,
        intensity: 0.55,
        radius: 0.6,
        softness: 0.75,
        density: 0.35,
        groundOffset: 0.004,
        stretch: 3,
      },
    },
    interaction: {
      transitionSeconds: 0.7,
      neutralIntensity: 0.25,
      hoveredIntensity: 0.44,
      familyIntensity: 0.443,
      instrumentHoveredIntensity: 0.66,
      selectedInstrumentHoveredIntensity: 0.88,
      dimmedIntensity: 0.015,
      minimapDimmedIntensity: 0.075,
      highlightedIntensity: 0.88,
    },
    idleAnimation: {
      enabled: false,
      brightnessMin: 0.84,
      brightnessMax: 1.06,
      durationMin: 8,
      durationMax: 14,
      scaleAmount: 0.008,
      reflectionResponse: 0.25,
    },
    loadingWave: {
      periodSeconds: 2.3,
      singlePeriodSeconds: 1.2,
      fullPeriodNodeCount: 8,
      amplitude: 0.16,
      glow: 0.55,
      neighborDelaySeconds: 0.28,
      maxSpreadCycles: 0.85,
      directionDegrees: -12,
      blendInSeconds: 0.45,
      blendOutSeconds: 0.4,
      minimumCycles: 1,
    },
  },
  orchestraScale: 1,
  conductorOrigin: [0, 0, 0],
  showNodeNumbers: false,
  showConductor: true,
  hiddenNodeIds: [
    "grid-r0-s1",
    "grid-r0-s3",
    "grid-r0-s5",
    "grid-r0-s7",
    "grid-r0-s9",
    "grid-r0-s11", // Nodes 2, 4, 6, 8, 10, 12.
    "grid-r3-s4",
    "grid-r3-s8",
    "grid-r4-s0",
    "grid-r4-s3",
    "grid-r4-s12", // Nodes 44, 48, 53, 56, 65.
  ],
  defaultNodeSection: "strings",
  sectionHoverRegions: {
    enabled: true,
    padding: 0.52,
  },
  instrumentGroups: {
    "keyboard-instruments": [{
      instrument: "piano",
      name: instrumentMetadata("piano")!.name,
      color: "#2cb2ba",
      nodeIds: ["grid-r4-s1"], // 54, piano.
    }],
    "plucked-instruments": [{
      instrument: "harp",
      name: instrumentMetadata("harp")!.name,
      color: "#e65763",
      nodeIds: ["grid-r4-s2"], // 55.
    }],
    percussion: [{
      instrument: "pitchedPercussion",
      name: instrumentMetadata("pitchedPercussion")!.name,
      color: "#78509e",
      nodeIds: ["grid-r4-s4"], // 57, e.g. xylophone.
    }, {
      instrument: "unpitchedPercussion",
      name: instrumentMetadata("unpitchedPercussion")!.name,
      color: "#a76bbb",
      nodeIds: ["grid-r4-s5"], // 58, e.g. tam-tam.
    }, {
      instrument: "timpani",
      name: instrumentMetadata("timpani")!.name,
      color: "#df9cbc",
      nodeIds: ["grid-r4-s6"], // 59.
    }],
    woodwinds: [{
      instrument: "flute",
      name: instrumentMetadata("flute")!.name,
      color: "#2FD8E8",
      nodeIds: ["grid-r1-s5", "grid-r1-s6"], // 19, 20.
    }, {
      instrument: "oboe",
      name: instrumentMetadata("oboe")!.name,
      color: "#4A7FD6",
      nodeIds: ["grid-r1-s7", "grid-r1-s8"], // 21, 22.
    }, {
      instrument: "clarinet",
      name: instrumentMetadata("clarinet")!.name,
      color: "#376BC9",
      nodeIds: ["grid-r2-s5", "grid-r2-s6"], // 32, 33.
    }, {
      instrument: "bassoon",
      name: instrumentMetadata("bassoon")!.name,
      color: "#5B45C8",
      nodeIds: ["grid-r2-s7", "grid-r2-s8"], // 34, 35.
    }],
    brass: [{
      instrument: "horn",
      name: instrumentMetadata("horn")!.name,
      color: "#F4D941",
      nodeIds: ["grid-r3-s5", "grid-r3-s6", "grid-r3-s7"], // 45–47.
    }, {
      instrument: "trumpet",
      name: instrumentMetadata("trumpet")!.name,
      color: "#F0AE3B",
      nodeIds: ["grid-r4-s7", "grid-r4-s8"], // 60, 61.
    }, {
      instrument: "trombone",
      name: instrumentMetadata("trombone")!.name,
      color: "#EC8235",
      nodeIds: ["grid-r4-s9", "grid-r4-s10"], // 62, 63.
    }, {
      instrument: "tuba",
      name: instrumentMetadata("tuba")!.name,
      color: "#E06028",
      nodeIds: ["grid-r4-s11"], // 64.
    }],
    strings: [{
      instrument: "violin",
      name: instrumentMetadata("violin")!.name,
      color: "#f0772f",
      nodeIds: [
        "grid-r0-s0", "grid-r0-s2", "grid-r0-s4", // 1, 3, 5.
        "grid-r1-s0", "grid-r1-s1", "grid-r1-s2", "grid-r1-s3", "grid-r1-s4", // 14–18.
        "grid-r2-s0", "grid-r2-s1", "grid-r2-s2", "grid-r2-s3", "grid-r2-s4", // 27–31.
        "grid-r3-s0", "grid-r3-s1", "grid-r3-s2", "grid-r3-s3", // 40–43.
      ],
      colorBands: [
        {
          id: "violin1",
          color: "#f0772f",
          nodeIds: [
            "grid-r0-s0", "grid-r0-s2", // 1, 3.
            "grid-r1-s0", "grid-r1-s1", "grid-r1-s2", // 14–16.
            "grid-r2-s0", "grid-r2-s1", "grid-r2-s2", // 27–29.
            "grid-r3-s0", "grid-r3-s1", "grid-r3-s2", // 40–42.
          ],
        },
        {
          id: "violin2",
          color: "#F26850",
          nodeIds: [
            "grid-r0-s4", // 5.
            "grid-r1-s3", "grid-r1-s4", // 17, 18.
            "grid-r2-s3", "grid-r2-s4", // 30, 31.
            "grid-r3-s3", // 43.
          ],
        },
      ],
    }, {
      instrument: "viola",
      name: instrumentMetadata("viola")!.name,
      color: "#F75A71",
      nodeIds: [
        "grid-r0-s6", "grid-r0-s8", // 7, 9.
        "grid-r1-s9", // 23.
        "grid-r2-s9", "grid-r3-s9", // 36, 49.
      ],
    }, {
      instrument: "cello",
      name: instrumentMetadata("cello")!.name,
      color: "#FF0F7B",
      nodeIds: [
        "grid-r0-s10", "grid-r0-s12", // 11, 13.
        "grid-r1-s10", "grid-r1-s11", "grid-r1-s12", // 24–26.
        "grid-r2-s10", "grid-r2-s11", "grid-r2-s12", // 37–39.
      ],
    }, {
      instrument: "doubleBass",
      name: instrumentMetadata("doubleBass")!.name,
      color: "#C8168F",
      nodeIds: ["grid-r3-s10", "grid-r3-s11", "grid-r3-s12"], // 50–52.
    }],
  },
  nodeSizeMultipliers: {
    "conductor": 1.5, // Fill the visible circle of the spatial Play control.
    "grid-r2-s4": 0.8, // 31, matching node 30.
    "grid-r4-s11": 1.5, // 64, matching node 50.
    "grid-r4-s1": 1.5,
    "grid-r4-s2": 1.5, // 54-55.
    "grid-r4-s4": 1.2, // 57, matching horns.
    "grid-r4-s5": 1.5,
    "grid-r4-s6": 1.5, // 58-59.
    "grid-r4-s9": 1.2,
    "grid-r4-s10": 1.2, // 62, 63.
    "grid-r3-s10": 1.5,
    "grid-r3-s11": 1.5,
    "grid-r3-s12": 1.5, // 50–52.
    "grid-r3-s5": 1.2,
    "grid-r3-s6": 1.2,
    "grid-r3-s7": 1.2, // 45–47.
    "grid-r0-s10": 1.2,
    "grid-r0-s12": 1.2, // 11, 13.
    "grid-r1-s10": 1.2,
    "grid-r1-s11": 1.2,
    "grid-r1-s12": 1.2, // 24–26.
    "grid-r2-s10": 1.2,
    "grid-r2-s11": 1.2,
    "grid-r2-s12": 1.2, // 37–39.
    "grid-r0-s0": 0.8,
    "grid-r0-s2": 0.8,
    "grid-r0-s4": 0.8, // 1, 3, 5.
    "grid-r1-s0": 0.8,
    "grid-r1-s1": 0.8,
    "grid-r1-s2": 0.8,
    "grid-r1-s3": 0.8,
    "grid-r1-s4": 0.8, // 14–18.
    "grid-r2-s0": 0.8,
    "grid-r2-s1": 0.8,
    "grid-r2-s2": 0.8,
    "grid-r2-s3": 0.8, // 27–30.
    "grid-r3-s0": 0.8,
    "grid-r3-s1": 0.8,
    "grid-r3-s2": 0.8,
    "grid-r3-s3": 0.8, // 40–43.
  },
  nodeSections: {
    // Woodwinds: 19–22, 32–35. Node 31 belongs to Strings.
    "grid-r1-s5": "woodwinds",
    "grid-r1-s6": "woodwinds",
    "grid-r1-s7": "woodwinds",
    "grid-r1-s8": "woodwinds",
    "grid-r2-s4": "strings",
    "grid-r2-s5": "woodwinds",
    "grid-r2-s6": "woodwinds",
    "grid-r2-s7": "woodwinds",
    "grid-r2-s8": "woodwinds",
    // Brass: 45–47, 60–64.
    "grid-r3-s5": "brass",
    "grid-r3-s6": "brass",
    "grid-r3-s7": "brass",
    "grid-r4-s7": "brass",
    "grid-r4-s8": "brass",
    "grid-r4-s9": "brass",
    "grid-r4-s10": "brass",
    "grid-r4-s11": "brass",
    // Percussion: 57–59. Keyboard: 54. Plucked: 55.
    "grid-r4-s4": "percussion",
    "grid-r4-s5": "percussion",
    "grid-r4-s6": "percussion",
    "grid-r4-s1": "keyboard-instruments",
    "grid-r4-s2": "plucked-instruments",
  },
  polarGrid: {
    innerRadius: 2.7,
    ringCount: 5,
    radialSpacing: 1.128,
    fanStartAngle: -77.1,
    fanEndAngle: 77.1,
    spokeCount: 13,
    nodeRadius: 0.24,
    monochromeGrid: false,
    showGuides: true,
  },
  sections: {
    grid: { name: "Polar grid", family: "auxiliary", color: "#bac3cd" },
    strings: {
      name: familyNames.strings,
      family: "strings",
      color: "#FC5552",
    },
    woodwinds: {
      name: familyNames.woodwinds,
      family: "woodwinds",
      color: "#376BC9",
    },
    brass: {
      name: familyNames.brass,
      family: "brass",
      color: "#F0AE3B",
    },
    percussion: {
      name: familyNames.percussion,
      family: "percussion",
      color: "#a887c4",
    },
    "keyboard-instruments": {
      name: "Keyboard instruments",
      family: "auxiliary",
      color: "#2cb2ba",
    },
    "plucked-instruments": {
      name: "Plucked instruments",
      family: "auxiliary",
      color: "#e65763",
    },
    conductor: { name: "Conductor", family: "auxiliary", color: "#ffffff" },
  },
  camera: {
    position: [0, 6, 30],
    target: [0, 0, 0],
    fov: 24,
    desktopOccupancy: 0.78,
  },
};
