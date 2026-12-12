import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VacationCountdown } from "@/components/network/vacation-countdown";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("VacationCountdown", () => {
  it("personalizes the message and updates the remaining days immediately", () => {
    const target = Date.UTC(2026, 11, 22, 11);
    vi.useFakeTimers();
    vi.setSystemTime(target - 10 * 24 * 60 * 60 * 1000 - 1000);

    render(<VacationCountdown name="Nora" />);

    expect(
      screen.getByRole("heading", {
        name: "Venga Nora, que quedan 11 días para irnos de vacaciones!",
      }),
    ).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1000));

    expect(
      screen.getByRole("heading", {
        name: "Venga Nora, que quedan 10 días para irnos de vacaciones!",
      }),
    ).toBeInTheDocument();
  });
});
