import { ResourceNotFoundError } from "@formbricks/types/errors";
import { getResponses } from "@/app/api/v1/management/responses/lib/response";
import { RESPONSES_PER_PAGE } from "@/lib/constants";
import { getSurvey } from "@/lib/survey/service";
import { getTranslate } from "@/lingodotdev/server";
import { SurveyContextWrapper } from "./context/survey-context";

interface SurveyLayoutProps {
  params: Promise<{ surveyId: string; environmentId: string }>;
  children: React.ReactNode;
}

const SurveyLayout = async ({ params, children }: SurveyLayoutProps) => {
  const resolvedParams = await params;

  const survey = await getSurvey(resolvedParams.surveyId);
  const initialResponses = await getResponses((await params).surveyId, RESPONSES_PER_PAGE, 0);
  const t = await getTranslate();

  if (!survey) {
    throw new ResourceNotFoundError(t("common.survey"), resolvedParams.surveyId);
  }

  return (
    <SurveyContextWrapper responses={initialResponses} survey={survey}>
      {children}
    </SurveyContextWrapper>
  );
};

export default SurveyLayout;
