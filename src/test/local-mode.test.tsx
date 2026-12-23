import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AppShell } from "@/components/medvision/AppShell";
import { useViewer, type Volume } from "@/lib/medvision/store";
import { grid } from "@/lib/medvision/spatial";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
afterEach(() => {
  cleanup();
  useViewer.getState().clear();
});

it("suppresses metrics, demo overlays and CSV until the local session is cleared", () => {
  const mask: Volume = {
    grid: grid(
      [3, 4, 5],
      [1, 1, 1],
      [
        [1, 0, 0, 0],
        [0, 1, 0, 0],
        [0, 0, 1, 0],
        [0, 0, 0, 1],
      ],
    ),
    bytes: 412,
    regions: {},
    image: {} as Volume["image"],
    range: [0, 1],
  };
  useViewer.getState().put("gt", mask);
  const { rerender } = render(<AppShell module="Evaluation" />);
  expect(screen.getByText(/Research Prototype — Not for Clinical Use/)).toBeInTheDocument();
  expect(screen.queryByText(/Export demo CSV/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Mock metrics/i)).not.toBeInTheDocument();
  expect(screen.getByText(/overlay blocked/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Brush" })).toBeDisabled();
  rerender(<AppShell module="Registration" />);
  expect(screen.getByText("Registration · Planned")).toBeInTheDocument();
  expect(screen.queryByLabelText("Synthetic cerebral vascular model")).not.toBeInTheDocument();
  rerender(<AppShell module="Evaluation" />);
  fireEvent.click(screen.getByText(/Clear files/));
  expect(screen.getByText(/Export demo CSV/)).toBeInTheDocument();
  expect(screen.getByText("Demonstration study")).toBeInTheDocument();
});
