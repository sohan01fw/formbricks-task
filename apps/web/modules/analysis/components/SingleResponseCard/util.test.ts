import { describe, expect, test } from "vitest";
import { formatResponseSummary, isSubmissionTimeMoreThan5Minutes, isValidValue } from "./util";

describe("isValidValue", () => {
  test("returns false for an empty string", () => {
    expect(isValidValue("")).toBe(false);
  });

  test("returns false for a blank string", () => {
    expect(isValidValue("   ")).toBe(false);
  });

  test("returns true for a non-empty string", () => {
    expect(isValidValue("hello")).toBe(true);
  });

  test("returns true for numbers", () => {
    expect(isValidValue(0)).toBe(true);
    expect(isValidValue(42)).toBe(true);
  });

  test("returns false for an empty array", () => {
    expect(isValidValue([])).toBe(false);
  });

  test("returns true for a non-empty array", () => {
    expect(isValidValue(["item"])).toBe(true);
  });

  test("returns false for an empty object", () => {
    expect(isValidValue({})).toBe(false);
  });

  test("returns true for a non-empty object", () => {
    expect(isValidValue({ key: "value" })).toBe(true);
  });
});

describe("isSubmissionTimeMoreThan5Minutes", () => {
  test("returns true if submission time is more than 5 minutes ago", () => {
    const currentTime = new Date();
    const oldTime = new Date(currentTime.getTime() - 6 * 60 * 1000); // 6 minutes ago
    expect(isSubmissionTimeMoreThan5Minutes(oldTime)).toBe(true);
  });

  test("returns false if submission time is less than or equal to 5 minutes ago", () => {
    const currentTime = new Date();
    const recentTime = new Date(currentTime.getTime() - 4 * 60 * 1000); // 4 minutes ago
    expect(isSubmissionTimeMoreThan5Minutes(recentTime)).toBe(false);
  });
});

//test for fromatresponsesummary

const survey = {
  name: "Customer Survey",
  blocks: [
    {
      elements: [
        { id: "q1", headline: { default: "How was onboarding?" } },
        { id: "q2", headline: { default: "Rate us" } },
        { id: "q3", headline: { default: "Comments" } },
      ],
    },
  ],
};

const baseResponse = {
  id: "r1",
  createdAt: new Date("2026-01-01T10:00:00Z"),
  surveyId: "s1",
  contactAttributes: null,
  data: {},
};

describe("formatResponseSummary", () => {
  test("formats normal response", () => {
    const result = formatResponseSummary(
      {
        ...baseResponse,
        contactAttributes: { name: "John", email: "john@test.com" },
        data: {
          q1: "Good",
          q2: 5,
          q3: "Needs improvement",
        },
      } as any,
      survey as any
    );

    expect(result).toContain("Survey: Customer Survey");
    expect(result).toContain("John");
    expect(result).toContain("john@test.com");
    expect(result).toContain("How was onboarding?");
    expect(result).toContain("Good");
  });

  test("handles anonymous response", () => {
    const result = formatResponseSummary(
      {
        ...baseResponse,
        data: { q1: "Ok" },
      } as any,
      survey as any
    );

    expect(result).toContain("Respondent: Anonymous");
  });

  test("handles skipped answers", () => {
    const result = formatResponseSummary(
      {
        ...baseResponse,
        data: { q1: "" },
      } as any,
      survey as any
    );

    expect(result).toContain("No answer");
  });

  test("handles array answers", () => {
    const result = formatResponseSummary(
      {
        ...baseResponse,
        data: { q1: ["A", "B"] },
      } as any,
      survey as any
    );

    expect(result).toContain("A, B");
  });

  test("handles unknown object answers safely", () => {
    const result = formatResponseSummary(
      {
        ...baseResponse,
        data: {
          q1: { foo: "bar" },
        },
      } as any,
      survey as any
    );

    expect(result).toContain("{");
  });
});
