"use client";

import { createContext, useContext, useMemo } from "react";
import { TResponseWithQuotas } from "@formbricks/types/responses";
import { TSurvey } from "@formbricks/types/surveys/types";

export interface SurveyContextType {
  survey: TSurvey;
  responses: TResponseWithQuotas[];
}

const SurveyContext = createContext<SurveyContextType | null>(null);
SurveyContext.displayName = "SurveyContext";

export const useSurvey = () => {
  const context = useContext(SurveyContext);
  if (!context) {
    throw new Error("useSurvey must be used within a SurveyContextWrapper");
  }
  return context;
};

// Client wrapper component to be used in server components
interface SurveyContextWrapperProps {
  survey: TSurvey;
  responses: TResponseWithQuotas[];
  children: React.ReactNode;
}

export const SurveyContextWrapper = ({ survey, responses, children }: SurveyContextWrapperProps) => {
  const surveyContextValue = useMemo(
    () => ({
      survey,
      responses,
    }),
    [survey, responses]
  );

  return <SurveyContext.Provider value={surveyContextValue}>{children}</SurveyContext.Provider>;
};
