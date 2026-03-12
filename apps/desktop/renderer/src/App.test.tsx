import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("app integration", () => {
  it("adds a field from widget palette and updates properties", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /text/i }));

    expect(screen.getByText(/untitled/i)).toBeTruthy();

    const rightPanel = document.querySelector(".panel-right") as HTMLElement;
    const textInputs = within(rightPanel).getAllByRole("textbox");
    const nameInput = textInputs[1] as HTMLInputElement;
    const labelInput = textInputs[2] as HTMLInputElement;

    fireEvent.change(nameInput, { target: { value: "respondent" } });
    fireEvent.change(labelInput, { target: { value: "Respondent" } });

    expect(screen.getByDisplayValue("respondent")).toBeTruthy();
    expect(screen.getByDisplayValue("Respondent")).toBeTruthy();
  });

  it("keeps focus while typing choice list names", () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /add choice list/i }));
    const input = screen.getByDisplayValue("choices") as HTMLInputElement;
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "fruits" } });

    expect(input.isConnected).toBe(true);
    expect(input.value).toBe("fruits");
    expect(screen.getByDisplayValue("fruits")).toBeTruthy();
  });

  it("focuses first blocking error on export attempt", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /text/i }));
    fireEvent.click(screen.getByRole("button", { name: "Export XLSX" }));

    const rightPanel = document.querySelector(".panel-right") as HTMLElement;
    const textInputs = within(rightPanel).getAllByRole("textbox");
    const nameInput = textInputs[1] as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(nameInput));
    expect(screen.getByText(/Fix validation errors before export/i)).toBeTruthy();
    expect(screen.getAllByText(/Field name is required/i).length).toBeGreaterThan(0);
  });

  it("disables geospatial widgets after adding one and re-enables after delete", () => {
    render(<App />);

    const geoPointButton = screen.getByRole("button", { name: /geo point/i }) as HTMLButtonElement;
    const geoTraceButton = screen.getByRole("button", { name: /geo trace/i }) as HTMLButtonElement;
    const geoShapeButton = screen.getByRole("button", { name: /geo shape/i }) as HTMLButtonElement;

    expect(geoPointButton.disabled).toBe(false);
    expect(geoTraceButton.disabled).toBe(false);
    expect(geoShapeButton.disabled).toBe(false);

    fireEvent.click(geoPointButton);

    expect(geoPointButton.disabled).toBe(true);
    expect(geoTraceButton.disabled).toBe(true);
    expect(geoShapeButton.disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(geoPointButton.disabled).toBe(false);
    expect(geoTraceButton.disabled).toBe(false);
    expect(geoShapeButton.disabled).toBe(false);
  });
});
