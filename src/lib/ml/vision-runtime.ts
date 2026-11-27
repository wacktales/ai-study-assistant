import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
  ObjectDetector,
} from "@mediapipe/tasks-vision";

const MEDIAPIPE_WASM_ROOT =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm";
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const HAND_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const OBJECT_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite";

export interface VisionModelsBundle {
  faceLandmarker: FaceLandmarker;
  handLandmarker: HandLandmarker | null;
  objectDetector: ObjectDetector | null;
  delegateUsed: "GPU" | "CPU";
  close: () => void;
}

async function createWithFallback<T>(
  factory: (delegate: "GPU" | "CPU") => Promise<T>,
): Promise<{ instance: T; delegate: "GPU" | "CPU" }> {
  try {
    const instance = await factory("GPU");
    return { instance, delegate: "GPU" };
  } catch {
    const instance = await factory("CPU");
    return { instance, delegate: "CPU" };
  }
}

/**
 * Loads MediaPipe WASM/WebGL tasks locally in the browser.
 * Attempts GPU acceleration first and falls back gracefully to CPU if unavailable.
 */
export async function loadVisionModels(options: {
  enableHands: boolean;
  enablePhone: boolean;
}): Promise<VisionModelsBundle> {
  const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_ROOT);

  const faceRes = await createWithFallback((delegate) =>
    FaceLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate },
      runningMode: "VIDEO",
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    }),
  );

  let handLandmarker: HandLandmarker | null = null;
  if (options.enableHands) {
    const handRes = await createWithFallback((delegate) =>
      HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate },
        runningMode: "VIDEO",
        numHands: 2,
      }),
    );
    handLandmarker = handRes.instance;
  }

  let objectDetector: ObjectDetector | null = null;
  if (options.enablePhone) {
    const objRes = await createWithFallback((delegate) =>
      ObjectDetector.createFromOptions(vision, {
        baseOptions: { modelAssetPath: OBJECT_MODEL_URL, delegate },
        runningMode: "VIDEO",
        scoreThreshold: 0.25,
        maxResults: 5,
        categoryAllowlist: ["cell phone"],
      }),
    );
    objectDetector = objRes.instance;
  }

  return {
    faceLandmarker: faceRes.instance,
    handLandmarker,
    objectDetector,
    delegateUsed: faceRes.delegate,
    close() {
      try {
        faceRes.instance.close();
      } catch {
        // Ignore close errors
      }
      try {
        handLandmarker?.close();
      } catch {
        // Ignore close errors
      }
      try {
        objectDetector?.close();
      } catch {
        // Ignore close errors
      }
    },
  };
}
