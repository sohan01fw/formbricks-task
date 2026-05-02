import { TResponseDataValue } from "@formbricks/types/responses";

export const isValidValue = (value: TResponseDataValue) => {
  return (
    (typeof value === "string" && value.trim() !== "") ||
    (Array.isArray(value) && value.length > 0) ||
    typeof value === "number" ||
    (typeof value === "object" && Object.entries(value).length > 0)
  );
};

export const isSubmissionTimeMoreThan5Minutes = (submissionTimeISOString: Date) => {
  const submissionTime: Date = new Date(submissionTimeISOString);
  const currentTime: Date = new Date();
  const timeDifference: number = (currentTime.getTime() - submissionTime.getTime()) / (1000 * 60); // Convert milliseconds to minutes
  return timeDifference > 5;
};

//Formating the response for clipboard cpy
type Response = {
  id: string;
  createdAt: Date;
  surveyId: string;
  contactAttributes: Record<string, string> | null;
  data: Record<string, any>;
};

type Survey = {
  name: string;
  blocks: {
    elements: {
      id: string;
      headline?: { default?: string };
    }[];
  }[];
};

const stripHtml = (html: string) => html.replace(/<[^>]*>/g, "");

const buildQuestionMap = (survey: Survey) => {
  const map = new Map<string, string>();

  survey.blocks.forEach((block) => {
    block.elements.forEach((el) => {
      map.set(el.id, stripHtml(el.headline?.default || ""));
    });
  });

  return map;
};

const formatAnswer = (answer: any) => {
  if (answer === null || answer === undefined || answer === "") return "No answer";

  if (Array.isArray(answer)) {
    return answer.length ? answer.join(", ") : "No answer";
  }

  if (typeof answer === "object") {
    return JSON.stringify(answer);
  }

  return String(answer);
};

export const formatResponseSummary = (response: Response, survey: Survey) => {
  const lines: string[] = [];

  const questionMap = buildQuestionMap(survey);

  lines.push(`Survey: ${survey.name}`);
  lines.push(`Submitted: ${new Date(response.createdAt).toLocaleString()}`);
  lines.push(`Response ID: ${response.id}`);
  lines.push("");

  const contact = response.contactAttributes as { name?: string; email?: string } | null;

  if (contact?.name || contact?.email) {
    lines.push("Respondent:");
    if (contact.name) lines.push(`Name: ${contact.name}`);
    if (contact.email) lines.push(`Email: ${contact.email}`);
  } else {
    lines.push("Respondent: Anonymous");
  }

  lines.push("");
  lines.push("Responses:");
  lines.push("");

  Object.entries(response.data || {}).forEach(([questionId, answer]) => {
    lines.push(`Q: ${questionMap.get(questionId) || questionId}`);
    lines.push(`A: ${formatAnswer(answer)}`);
    lines.push("");
  });

  return lines.join("\n");
};

type SignalBucket = "negative" | "neutral" | "positive";
type SignalSource = "nps" | "rating" | "csat";

export type SuggestedNextAction = {
  title: string;
  reason: string;
  confidence: "low" | "medium" | "high";
  signals: Array<{
    source: SignalSource;
    label: string;
    bucket: SignalBucket;
  }>;
};

type SurveyElement = {
  id: string;
  type: string;
  range?: number;
  max?: number;
};

type SurveyType = {
  blocks: {
    elements: SurveyElement[];
  }[];
};

type ResponseType = {
  data: Record<string, any>;
};

const getNpsBucket = (score: number): SignalBucket => {
  if (score <= 6) return "negative";
  if (score <= 8) return "neutral";
  return "positive";
};

const getRatingBucket = (score: number, max: number): SignalBucket => {
  const ratio = score / max;
  if (ratio <= 0.4) return "negative";
  if (ratio < 0.8) return "neutral";
  return "positive";
};

// Fix: check negative phrases BEFORE positive to avoid
// "somewhat dissatisfied" matching "satisfied" → positive.
// Also: "somewhat satisfied" → Neutral per PRD.
const getCsatBucket = (value: string): SignalBucket | null => {
  const v = value.toLowerCase();

  // Negative phrases first (most specific)
  if (v.includes("very dissatisfied") || v.includes("somewhat dissatisfied") || v.includes("dissatisfied"))
    return "negative";

  // Neutral phrases
  if (
    v.includes("neither satisfied nor dissatisfied") ||
    v.includes("neither") ||
    v.includes("neutral") ||
    v.includes("somewhat satisfied") // PRD: Neutral
  )
    return "neutral";

  // Positive phrases
  if (
    v.includes("very satisfied") ||
    v.includes("satisfied") ||
    v.includes("happy") ||
    v.includes("excellent") ||
    v.includes("great")
  )
    return "positive";

  return null;
};

const buildReason = (signal: SuggestedNextAction["signals"][number], hasMixedPositive: boolean): string => {
  const suffix = hasMixedPositive ? ", despite other positive signals." : ".";

  if (signal.source === "nps") {
    const score = signal.label.replace("NPS ", "");
    return `The respondent gave an NPS score of ${score}${suffix}`;
  }
  if (signal.source === "rating") {
    return `The respondent gave a rating of ${signal.label}${suffix}`;
  }
  // CSAT: label is the raw answer string
  return `The respondent selected "${signal.label}"${suffix}`;
};

export const getSuggestedNextAction = ({
  survey,
  response,
}: {
  survey: SurveyType;
  response: ResponseType;
}): SuggestedNextAction => {
  const signals: SuggestedNextAction["signals"] = [];

  // Build id → element map
  const elementMap = new Map<string, SurveyElement>();
  survey.blocks.forEach((b) => b.elements.forEach((el) => elementMap.set(el.id, el)));

  Object.entries(response.data || {}).forEach(([id, answer]) => {
    const q = elementMap.get(id);
    if (!q || answer == null) return;

    if (q.type === "nps" && typeof answer === "number") {
      signals.push({
        source: "nps",
        label: `NPS ${answer}`,
        bucket: getNpsBucket(answer),
      });
    }

    if (q.type === "rating" && typeof answer === "number" && answer > 0) {
      const max = q.range || q.max || 5;
      signals.push({
        source: "rating",
        label: `${answer}/${max}`,
        bucket: getRatingBucket(answer, max),
      });
    }

    if (q.type === "multipleChoiceSingle" && typeof answer === "string") {
      const bucket = getCsatBucket(answer);
      if (bucket) {
        signals.push({ source: "csat", label: answer, bucket });
      }
    }
  });

  if (signals.length === 0) {
    return {
      title: "No action suggested",
      reason: "No NPS, rating, or CSAT-style answer was found.",
      confidence: "low",
      signals: [],
    };
  }

  const buckets = signals.map((s) => s.bucket);
  const hasNegative = buckets.includes("negative");
  const hasPositive = buckets.includes("positive");
  const allSame = new Set(buckets).size === 1;

  // Confidence
  let confidence: SuggestedNextAction["confidence"];
  if (hasNegative) {
    confidence = "high";
  } else if (allSame) {
    // All positive or all neutral
    confidence = hasPositive ? "high" : "medium";
  } else {
    // Mixed positive + neutral (no negative)
    confidence = "medium";
  }

  // Action + reason
  if (hasNegative) {
    const negSignal = signals.find((s) => s.bucket === "negative")!;
    return {
      title: "Follow up with respondent",
      reason: buildReason(negSignal, hasPositive),
      confidence,
      signals,
    };
  }

  if (hasPositive) {
    const posSignal = signals.find((s) => s.bucket === "positive")!;
    return {
      title: "Ask for testimonial",
      reason: buildReason(posSignal, false),
      confidence,
      signals,
    };
  }

  // Neutral only
  const neuSignal = signals.find((s) => s.bucket === "neutral")!;
  return {
    title: "Monitor feedback",
    reason: buildReason(neuSignal, false),
    confidence: "medium",
    signals,
  };
};
