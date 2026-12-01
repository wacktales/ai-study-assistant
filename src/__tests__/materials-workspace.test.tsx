import * as React from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import { WorkspaceProvider } from "@/components/providers/workspace-provider";
import { MaterialsWorkspace } from "@/components/learning/materials-workspace";

vi.mock("next/navigation", () => ({
  usePathname: () => "/learning",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams("tab=materials"),
}));

function renderMaterials() {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <MaterialsWorkspace />
        </WorkspaceProvider>
      </ToastProvider>
    </ThemeProvider>,
  );
}

describe("Study Materials Workspace Integration", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ configured: false, provider: "local", model: null }),
      }),
    );
  });

  test("renders upload zone, local organizer badge, and processes multiple uploaded TXT/MD files", async () => {
    const { container } = renderMaterials();

    expect(await screen.findByText(/Local Structural Organizer Active/i)).toBeInTheDocument();
    expect(screen.getByText(/Upload Study Materials/i)).toBeInTheDocument();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).toBeTruthy();

    const f1 = new File(
      ["# Biology Unit 1\nMitosis: Cell division producing two identical daughter cells."],
      "biology.md",
      { type: "text/markdown" },
    );
    const f2 = new File(
      ["1. Thermochemistry\nEnthalpy: Heat absorbed or released at constant pressure."],
      "chemistry.txt",
      { type: "text/plain" },
    );

    Object.defineProperty(fileInput, "files", {
      value: [f1, f2],
    });
    fireEvent.change(fileInput);

    await waitFor(
      () => {
        expect(screen.getByText(/Study Assistant Actions/i)).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
  });
});
