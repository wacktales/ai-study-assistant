import { expect, it, vi } from "vitest";
import { playCompletionChime, prepareCompletionAudio } from "@/lib/timer/notifications";

it("unlocks audio on Start and reuses it for consecutive completion chimes", async () => {
  const start = vi.fn();
  const resume = vi.fn(async () => {
    context.state = "running";
  });
  const context = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    resume,
    createOscillator: () => ({
      frequency: { value: 0 },
      connect: vi.fn(),
      start,
      stop: vi.fn(),
    }),
    createGain: () => ({
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    }),
  };
  const AudioContextMock = vi.fn(function () {
    return context;
  });
  vi.stubGlobal("AudioContext", AudioContextMock);

  try {
    prepareCompletionAudio();
    expect(resume).toHaveBeenCalledTimes(1);
    await playCompletionChime();
    await playCompletionChime();

    expect(AudioContextMock).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(8);
  } finally {
    vi.unstubAllGlobals();
  }
});
