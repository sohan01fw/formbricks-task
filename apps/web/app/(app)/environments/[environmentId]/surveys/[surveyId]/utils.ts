export const downloadResponsesFile = (
  fileName: string,
  fileContents: string,
  fileType: "csv" | "xlsx" | "txt"
): void => {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("downloadResponsesFile can only be used in a browser environment");
  }

  const trimmedName = (fileName ?? "").trim();

  const extMap = {
    csv: ".csv",
    xlsx: ".xlsx",
    txt: ".txt",
  };

  const mimeMap = {
    csv: "text/csv;charset=utf-8",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    txt: "text/plain;charset=utf-8",
  };

  const requiredExt = extMap[fileType];

  let normalizedFileName = trimmedName || `responses-${new Date().toISOString().slice(0, 10)}${requiredExt}`;

  if (!normalizedFileName.toLowerCase().endsWith(requiredExt)) {
    normalizedFileName = `${normalizedFileName}${requiredExt}`;
  }

  let file: File;

  if (fileType === "xlsx") {
    const binaryString = atob(fileContents);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    file = new File([bytes], normalizedFileName, {
      type: mimeMap.xlsx,
    });
  } else {
    file = new File([fileContents], normalizedFileName, {
      type: mimeMap[fileType],
    });
  }

  const link = document.createElement("a");
  const url = URL.createObjectURL(file);

  link.href = url;
  link.download = normalizedFileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
};

//Formating the response array for clipboard cpy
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

export const formatResponseSummaries = (responses: Response[], survey: Survey) => {
  const questionMap = buildQuestionMap(survey);

  return responses
    .map((response) => {
      const lines: string[] = [];

      lines.push(`Survey: ${survey.name}`);
      lines.push(`Submitted: ${new Date(response.createdAt).toLocaleString()}`);
      lines.push(`Response ID: ${response.id}`);
      lines.push("");

      const contact = response.contactAttributes as {
        name?: string;
        email?: string;
      } | null;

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
    })
    .join("\n\n---\n\n");
};
