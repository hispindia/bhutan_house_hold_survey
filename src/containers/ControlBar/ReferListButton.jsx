import { useTranslation } from "react-i18next";
import { useHistory } from "react-router-dom";
import ReportButton from "../../components/ControlBar/ReportButton";
import withOrgUnitRequired from "../../hocs/withOrgUnitRequired";

const ReferListButtonContainer = () => {
  const { t } = useTranslation();
  const history = useHistory();

  return (
    <ReportButton
      variant="contained"
      color="primary"
      onClick={() => {
        history.replace(`/refer-list`);
      }}
    >
      {t("referList") || "Refer list"}
    </ReportButton>
  );
};

export default withOrgUnitRequired()(ReferListButtonContainer);
