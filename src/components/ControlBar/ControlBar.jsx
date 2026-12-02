import AddNewFamilyButtonContainer from "../../containers/ControlBar/AddNewFamilyButton";
import styles from "./ControlBar.module.css";

/* REDUX */
import { Button, Dropdown } from "antd";
import { connect } from "react-redux";
import { setSelectedOrgUnit } from "../../redux/actions/metadata";
import { MenuOutlined } from "@ant-design/icons";
import OrgUnitContainer from "../../containers/ControlBar/OrgUnit";
import ReportButtonContainer from "../../containers/ControlBar/ReportButton";
import RightSideButtonsContainer from "../../containers/ControlBar/RightSideButtonsContainer";
import OfflineModeButton from "@/containers/ControlBar/OfflineModeButton";
import PushToServerButton from "@/containers/ControlBar/PushToServerButton";
import ListButtonContainer from "@/containers/ControlBar/ListButton";
import ReferListButtonContainer from "@/containers/ControlBar/ReferListButton";
import manifest from "../../../manifest.webapp.json";
import { useDispatch, useSelector } from "react-redux";

const { controlBarContainer } = styles;

const items = [
  {
    key: "1",
    label: <AddNewFamilyButtonContainer />,
  },
  {
    key: "5",
    label: <ListButtonContainer />,
  },
  // {
  //   key: "7",
  //   label: <ReferListButtonContainer />,
  // },
  {
    key: "3",
    label: <OfflineModeButton />,
  },
  {
    key: "4",
    label: <PushToServerButton />,
  },
  {
    key: "2",
    label: <ReportButtonContainer />,
  },
  {
    key: "6",
    label: (
      <div className="d-flex align-items-center">
        <span className="text-muted font-medium">v{manifest.version}</span>
      </div>
    ),
  },
];

const ControlBar = () => {
  const HouseHold = useSelector((state) => state.teis?.teis?.total);
  const VerifiedHouseholds = useSelector((state) => state.teis?.teis?.instances?.filter((tei) => tei.attributes?.some(
    (attr) =>
      attr.attribute === "zDaMIJqsk1k" &&
      attr.value === "true"
  )
  ).length);
  console.log('HouseHold in control bar==', HouseHold)
  console.log('VerifiedHouseholds in control bar==', VerifiedHouseholds)
  return (
    <>
      <div className={controlBarContainer}>
        <div className="d-flex">
          <div className="mr-3">
            <OrgUnitContainer />
          </div>

          <div className="d-lg-none">
            <Dropdown
              menu={{
                items,
              }}
              trigger={["click"]}
            //   dropdownRender={(menu) => <div>{cloneElement(menu)}</div>}
            >
              <a onClick={(e) => e.preventDefault()}>
                {/* hamburger icon */}
                <Button>
                  <MenuOutlined />
                </Button>
              </a>
            </Dropdown>
          </div>

          <div className="mr-3 d-none d-lg-block">
            <AddNewFamilyButtonContainer />
          </div>
          {/* 
          <div className="mr-3 d-none d-lg-block">
            <ReportButtonContainer />
          </div> */}

          <div className="d-none d-lg-block mr-3">
            <ListButtonContainer />
          </div>

          {/* <div className="d-none d-lg-block">
            <ReferListButtonContainer />
          </div> */}
          {/* { HouseHold && ( */}
              <div className="mr-3 mt-2 font-weight-bold">Total Households:{HouseHold}</div>
           {/* )} */}
          {/* {VerifiedHouseholds && ( */}
            <div className="mr-3 mt-2 font-weight-bold">Verified Households:{VerifiedHouseholds}</div>
          {/* )} */}

        </div>

        <RightSideButtonsContainer />
      </div>
    </>
  );
};

const mapStateToProps = (state) => {
  return {
    metadata: state.metadata,
  };
};

const mapDispatchToProps = { setSelectedOrgUnit };

export default connect(mapStateToProps, mapDispatchToProps)(ControlBar);
