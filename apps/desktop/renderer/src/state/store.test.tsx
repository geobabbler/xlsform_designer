import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useEditorStore } from "./store";

describe("editor store integration", () => {
  it("supports undo/redo for add and update", () => {
    const { result } = renderHook(() => useEditorStore());

    act(() => {
      result.current.actions.addField("text");
    });
    const fieldId = result.current.state.doc.fields[0]?.id;
    expect(fieldId).toBeTruthy();

    act(() => {
      result.current.actions.updateField(fieldId!, { name: "age", label: "Age" });
    });

    expect(result.current.state.doc.fields[0]?.name).toBe("age");

    act(() => {
      result.current.actions.undo();
    });
    expect(result.current.state.doc.fields[0]?.name).toBe("");

    act(() => {
      result.current.actions.redo();
    });
    expect(result.current.state.doc.fields[0]?.name).toBe("age");
  });

  it("propagates choice list renames into select fields", () => {
    const { result } = renderHook(() => useEditorStore());

    act(() => {
      result.current.actions.createChoiceList("fruits");
      result.current.actions.addField("select_one");
    });

    const field = result.current.state.doc.fields[0];
    const listId = result.current.state.doc.choiceLists[0]?.id;
    act(() => {
      result.current.actions.updateField(field.id, { listName: "fruits", name: "fruit", label: "Fruit" });
      result.current.actions.updateChoiceListName(listId!, "produce");
    });

    const updated = result.current.state.doc.fields[0];
    if (updated.type !== "select_one" && updated.type !== "select_multiple") {
      throw new Error("Expected select field");
    }
    expect(updated.listName).toBe("produce");
  });
});
