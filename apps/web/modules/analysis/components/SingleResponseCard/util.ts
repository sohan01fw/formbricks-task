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
