import { meshoptEnabled, meshoptVariant } from '../../../lib/model-inspector/meshopt-decoder'
import { instrumentDescriptions } from "../../../domain/instrument-descriptions";
import {
  familyNames,
  instrumentCatalog,
  type NavigationState,
  type OrchestraInstrument,
} from "../../../domain/orchestra";
import { mediaUrl, localMediaUrl } from "../../../shared/utilities/media-url";
import type { CameraPreset } from "./anatomy-camera";

export type InstrumentExperience = {
  instrumentId: OrchestraInstrument;
  name: string;
  familyName: string;
  description?: string;
  modelUrl?: string;
  // Turns the model from its authored pose to face the camera (radians,
  // Euler XYZ), applied once at load before it is centered.
  modelRotation: readonly [number, number, number];
  // Opening orbit. Framing keeps this direction and fits the distance to
  // the stage, so the captured distance is only the angle it was taken from.
  initialCamera?: CameraPreset;
  // Credits for the 3D model, shown in the explorer; absent for a model
  // without verified provenance (no credits button then).
  modelAttribution?: ModelAttribution;
  // A recorded orchestral performance featuring the instrument, opened from
  // the description into the off-canvas panel.
  performance?: InstrumentPerformance;
};

// A YouTube video and where in it the instrument is heard.
export type InstrumentPerformance = {
  videoId: string;
  startSeconds: number;
  performer: string;
  ensemble: string;
};

// Privacy-enhanced host, autoplay on open (the trigger click is the user
// gesture), and as little player UI as YouTube allows: no control bar
// (clicking the video still pauses and resumes) or keyboard shortcuts, no
// annotations, related videos only from the same channel, inline on iOS.
// Fullscreen stays allowed: the panel offers its own button for it. YouTube keeps its title and logo overlays
// regardless; showinfo and modestbranding no longer have any effect.
// enablejsapi (with the page origin) adds no UI; it lets the player report
// when it starts playing, so the panel can fade the picture in then.
export const performanceEmbedOrigin = "https://www.youtube-nocookie.com";
export function performanceEmbedUrl(
  performance: InstrumentPerformance,
  pageOrigin?: string,
) {
  const params = new URLSearchParams({
    start: String(performance.startSeconds),
    autoplay: "1",
    controls: "0",
    disablekb: "1",
    rel: "0",
    iv_load_policy: "3",
    playsinline: "1",
  });
  if (pageOrigin) {
    params.set("enablejsapi", "1");
    params.set("origin", pageOrigin);
  }
  return `${performanceEmbedOrigin}/embed/${performance.videoId}?${params}`;
}

// Rights metadata for a model asset, read from its public license record
// rather than the GLB, so a model's credits can change without re-exporting it. Generic
// over source and license: nothing below is specific to Sketchfab or CC BY.
export type ModelAttribution = {
  title: string;
  creator: string;
  creatorUrl: string;
  // The original model's page, and the platform it is on (link text).
  sourceUrl: string;
  sourceName?: string;
  license: string;
  licenseUrl: string;
  // What this project changed, as required by licenses like CC BY.
  modifications: string;
  copyrightNotice?: string;
  disclaimerNotice?: string;
  // Changes made by earlier adapters, for a model that is itself an adaptation.
  previousModifications?: string;
  // docs/architecture.md, "Licensing Metadata Architecture". Not shown to
  // visitors; an agent must never set 'approved'.
  verificationStatus:
    | "discovered"
    | "researched"
    | "requires-review"
    | "approved"
    | "rejected";
};

// The one model table: every instrument's model is chosen here and nowhere
// else. Each names the public license record of its asset (public/licenses/),
// which gives the file's path under the media CDN and, once its rights are
// known, the credits shown in the explorer, so the two cannot drift apart.
// `rotation` only for a model not authored facing the camera; `camera` is the
// opening view, authored against that model's geometry.
type ModelConfig = {
  license: string;
  rotation?: readonly [number, number, number];
  camera?: CameraPreset;
};
const models: Partial<Record<OrchestraInstrument, ModelConfig>> = {
  // Temporary shared photographed violin; both slots reuse one cached resource.
  violin: {
    license: "optimized/violin",
    camera: { target: [0.0000, 0.0000, 0.0000], position: [-0.1308, -0.5561, 1.5795] },
  },
  viola: { license: "optimized/viola", camera: { target: [0.0000, 0.0000, 0.0000], position: [0.3245, -0.7136, 1.4854] } },
  cello: { license: "optimized/cello", camera: { target: [0.0000, 0.0000, 0.0000], position: [-13.2104, -12.1569, -67.1706] } },
  doubleBass: { license: "optimized/double-bass", camera: { target: [0.0000, 0.0000, 0.0000], position: [6.0906, 3.0502, -1.5846] } },
  flute: { license: "optimized/flute", camera:{ target: [0.0000, 0.0000, 0.0000], position: [35.1162, 58.2024, -26.2524] } },
  oboe: {
    license: "optimized/oboe",
    camera: { target: [0, 0, 0], position: [5.387, 1.8539, -2.423] },
  },
  clarinet: {
    license: "optimized/clarinet",
    camera: { target: [0, 0, 0], position: [3.6401, 2.653, -2.16] },
  },
  bassoon: {
    license: "optimized/bassoon",
    camera: { target: [0, 0, 0], position: [3.3919, 1.2637, -3.4655] },
  },
  horn: {
    license: "optimized/horn",
    rotation: [Math.PI, 0, 0],
    camera: { target: [0, 0, 0], position: [3.4504, 1.3227, 0.5287] },
  },
  trumpet: {
    license: "optimized/trumpet",
    camera: { target: [0, 0, 0], position: [3.8354, -1.1959, 2.6253] },
  },
  trombone: {
    license: "optimized/trombone",
    camera: { target: [0, 0, 0], position: [4.595, 3.5221, 1.9918] },
  },
  tuba: {
    license: "optimized/tuba",
    camera: { target: [0, 0, 0], position: [4.4713, 2.9708, 2.3578] },
  },
  timpani: { license: "optimized/timpani",camera: { target: [0.0000, 0.0000, 0.0000], position: [5.1995, 2.9737, -1.3804] } },
  pitchedPercussion: { license: "optimized/marimba", camera: { target: [0.0000, 0.0000, 0.0000], position: [-592.9671, 361.1060, 572.3659] } },
  unpitchedPercussion: { license: "optimized/snare-drum", camera: { target: [0.0000, 0.0000, 0.0000], position: [2.4781, 3.9960, -5.4583] } },
  harp: {
    license: "optimized/harp",
    camera: { target: [0, 0, 0], position: [4.3911, 1.6379, 1.8386] },
  },
  piano: {
    license: "optimized/piano",
    camera: { target: [0.0, 0.0, 0.0], position: [13.229, 3.8546, 8.5455] },
  },
};
const noRotation = [0, 0, 0] as const;

// A public license record. Unknown rights are explicit nulls; credits remain
// absent until source metadata is available for the selected asset.
type LicenseRecord = Omit<ModelAttribution, "license"> & {
  assetPath: string;
  license: string | null;
};
const licenseRecords = import.meta.glob<LicenseRecord>(
  "../../../../public/licenses/**/*.json",
  {
    eager: true,
    import: "default",
  },
);

function modelRecord(instrumentId: OrchestraInstrument) {
  const model = models[instrumentId];
  if (!model) return undefined;
  const record =
    licenseRecords[`../../../../public/licenses/${model.license}.json`];
  if (!record)
    throw new Error(
      `No license record public/licenses/${model.license}.json for the ${instrumentId} model`,
    );
  return record;
}

// The model asset, relative to public/: what identifies its geometry.
export function modelAssetPath(instrumentId: OrchestraInstrument) {
  return modelRecord(instrumentId)?.assetPath;
}

function modelUrl(record: LicenseRecord) {
  const experimentalCollection = import.meta.env.VITE_MESHOPT_COLLECTION as Record<string, string> | null;
  const staged = experimentalCollection?.[record.assetPath];
  if (staged) {
    const endpoint = import.meta.env.VITE_ASSET_DELIVERY_ENDPOINT as string | undefined;
    if (endpoint && record.assetPath === "3d/horn/horn.glb") {
      return new URL(staged.split("/").at(-1)!, endpoint).href;
    }
    return mediaUrl(staged);
  }
  if (!experimentalCollection && meshoptVariant && meshoptEnabled && record.assetPath === "3d/flute/flute.glb") {
    const variant = meshoptVariant === "exact-cold" || meshoptVariant === "exact-worker" ? "exact" : meshoptVariant;
    return mediaUrl(`3d/flute/flute-${variant}.meshopt.glb`);
  }
  // Explicit local mode also covers production preview builds before R2 upload.
  const local =
    import.meta.env.VITE_LOCAL_MODELS === "true" ||
    (import.meta.env.DEV && import.meta.env.VITE_LOCAL_MODELS !== "false");
  if (!local) {
    const finalRoutes = import.meta.env.VITE_FINAL_ASSET_ROUTES as Record<string, {
      delivery: "public" | "protected"; path: string;
    }> | null;
    if (!finalRoutes) return mediaUrl(record.assetPath);
    const entry = finalRoutes[record.assetPath];
    if (!entry) return undefined;
    if (entry.delivery === "public") return mediaUrl(entry.path);
    return new URL(entry.path, import.meta.env.VITE_ASSET_DELIVERY_ENDPOINT).href;
  }
  const localCollection = import.meta.env.VITE_LOCAL_MIXED_MODELS as Record<string, string> | null;
  return localMediaUrl(localCollection?.[record.assetPath] ?? record.assetPath);
}

const utahSymphony = "Utah Symphony";
const performances: Partial<
  Record<OrchestraInstrument, InstrumentPerformance>
> = {
  violin: {
    videoId: "SfnSamBCMVA",
    startSeconds: 360,
    performer: "Madeline Adkins",
    ensemble: utahSymphony,
  },
  viola: {
    videoId: "ah6pcLZ0v64",
    startSeconds: 196,
    performer: "Brant Bayless",
    ensemble: utahSymphony,
  },
  cello: {
    videoId: "7b6Tsh8Bh_g",
    startSeconds: 427,
    performer: "Rainer Eudeikis",
    ensemble: utahSymphony,
  },
  doubleBass: {
    videoId: "f8C7KjI_tuI",
    startSeconds: 409,
    performer: "David Yavornitzky",
    ensemble: utahSymphony,
  },
  flute: {
    videoId: "YMrDGf0g8WM",
    startSeconds: 323,
    performer: "Mercedes Smith",
    ensemble: utahSymphony,
  },
  oboe: {
    videoId: "9TffWExcc_w",
    startSeconds: 410,
    performer: "Robert Stephenson",
    ensemble: utahSymphony,
  },
  clarinet: {
    videoId: "rMtHIbbQhHM",
    startSeconds: 128,
    performer: "Tad Calcara",
    ensemble: utahSymphony,
  },
  bassoon: {
    videoId: "HxryMK7fKMA",
    startSeconds: 225,
    performer: "Lori Wike",
    ensemble: utahSymphony,
  },
  horn: {
    videoId: "lg6b4HoGqbY",
    startSeconds: 491,
    performer: "Edmund Rollett",
    ensemble: utahSymphony,
  },
  trumpet: {
    videoId: "1MM8jyrzEdI",
    startSeconds: 316,
    performer: "Travis Peterson",
    ensemble: utahSymphony,
  },
  trombone: {
    videoId: "oaeV-SBeKAY",
    startSeconds: 365,
    performer: "Mark Davidson",
    ensemble: utahSymphony,
  },
  tuba: {
    videoId: "GTGaQ5uCC0k",
    startSeconds: 364,
    performer: "Gary Ofenloch",
    ensemble: utahSymphony,
  },
  timpani: {
    videoId: "e7-z8nLhiW4",
    startSeconds: 329,
    performer: "Eric Hopkins",
    ensemble: utahSymphony,
  },
};

const experiences = new Map<OrchestraInstrument, InstrumentExperience>(
  instrumentCatalog.map((instrument) => {
    const model = models[instrument.instrument];
    const record = modelRecord(instrument.instrument);
    return [
      instrument.instrument,
      {
        instrumentId: instrument.instrument,
        name: instrument.name,
        familyName: familyNames[instrument.familyId],
        description: instrumentDescriptions[instrument.instrument],
        modelUrl: record && modelUrl(record),
        modelRotation: model?.rotation ?? noRotation,
        initialCamera: model?.camera,
        modelAttribution: record?.license
          ? { ...record, license: record.license }
          : undefined,
        performance: performances[instrument.instrument],
      },
    ];
  }),
);

export const instrumentExperienceFor = (id: OrchestraInstrument) => experiences.get(id);

export const violinExperience = experiences.get("violin")!;

export function instrumentExperience(navigation: NavigationState) {
  return navigation.level === "instrument"
    ? experiences.get(navigation.instrumentId)
    : undefined;
}

export function canExplore(navigation: NavigationState) {
  return instrumentExperience(navigation) !== undefined;
}
