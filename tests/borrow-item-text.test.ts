import { describe, expect, it } from "vitest";
import { borrowItemText } from "../scripts/lib/borrow-item-text.mjs";

const standards = [
  { id: "STD_Finished", name: "Finished Thing", parts: ["Part One", "Part Two"], text: "Does a thing." },
  { id: "STD_PartOne", name: "Part One", parts: null, text: "A part." },
  { id: "STD_NoText", name: "Quiet Thing", parts: ["Part One", "Part One"], text: null },
  { id: "STD_Twin1", name: "Twin", parts: null, text: "First text." },
  { id: "STD_Twin2", name: "Twin", parts: null, text: "Other text." },
];

describe("borrowItemText", () => {
  it("borrows when the name and the recipe match, parts in any order", () => {
    expect(borrowItemText({ id: "SET_Finished", name: "Finished Thing", parts: ["Part Two", "Part One"] }, standards)).toEqual({
      text: "Does a thing.",
      textFrom: "STD_Finished",
    });
  });

  it("does not borrow when the recipe differs", () => {
    expect(borrowItemText({ id: "SET_Finished", name: "Finished Thing", parts: ["Part One", "Part One"] }, standards)).toBeNull();
  });

  it("does not borrow when only the recipe matches", () => {
    expect(borrowItemText({ id: "SET_Other", name: "Other Thing", parts: ["Part One", "Part Two"] }, standards)).toBeNull();
  });

  it("borrows for an item part on the name alone", () => {
    expect(borrowItemText({ id: "SET_PartOne", name: "Part One", parts: null }, standards)).toEqual({
      text: "A part.",
      textFrom: "STD_PartOne",
    });
  });

  it("never matches a part to a finished item of the same name", () => {
    expect(borrowItemText({ id: "SET_X", name: "Finished Thing", parts: null }, standards)).toBeNull();
  });

  it("skips standard items without text, and itself", () => {
    expect(borrowItemText({ id: "SET_Q", name: "Quiet Thing", parts: ["Part One", "Part One"] }, standards)).toBeNull();
    expect(borrowItemText({ id: "STD_PartOne", name: "Part One", parts: null }, standards)).toBeNull();
  });

  it("borrows nothing when matching standard items disagree", () => {
    expect(borrowItemText({ id: "SET_Twin", name: "Twin", parts: null }, standards)).toBeNull();
  });

  it("breaks a disagreement with the standard item whose ID ends the same way", () => {
    expect(borrowItemText({ id: "SET_Twin2", name: "Twin", parts: null }, standards)).toEqual({ text: "Other text.", textFrom: "STD_Twin2" });
  });

  it("ignores letter case in names", () => {
    expect(borrowItemText({ id: "SET_P", name: "part one", parts: null }, standards)).toEqual({ text: "A part.", textFrom: "STD_PartOne" });
  });
});
