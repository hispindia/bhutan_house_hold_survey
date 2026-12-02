import { generateUid } from "@/utils";
import { useEffect, useState } from "react";
import { Button, Card, Modal } from "react-bootstrap";
import BootstrapTable from "react-bootstrap-table-next";
import { useDispatch, useSelector } from "react-redux";
import { FAMILY_MEMBER_METADATA_CUSTOMUPDATE, FORM_ACTION_TYPES } from "../constants";

// Icon
import { faSearch, faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { dataApi } from "@/api";

/* SELECTOR */
import { updateCascade } from "@/redux/actions/data/tei/currentCascade";
import { houseHoldMemberFormMetaData } from "@/redux/actions/metadata";
import { isImmutableYear } from "@/utils/event";
import { convertAttributesToForm, modifiedFormAttributesDisabledEnabled } from "@/utils/formMetadeta";
import { LocalStorageMemberForm, LocalStorageSelecteRow } from "@/utils/localStorageManager";
import { CloseOutlined } from "@ant-design/icons";
import { Input, Modal as AntdModal, Spin, Switch, Table } from "antd";
import _ from "lodash";
import moment from "moment";
import { useTranslation } from "react-i18next";
import withDeleteConfirmation from "../../hocs/withDeleteConfirmation";
import { changeMember } from "../../redux/actions/data/tei";
import CaptureForm from "../CaptureForm";
import "../CustomStyles/css/bootstrap.min.css";
import "./CascadeTable.styles.css";
import { transformData, transformMetadataToColumns } from "./utils";
import useDisclosure from "@/hooks/useDisclosure";

const formModel = new LocalStorageMemberForm();
const rowModel = new LocalStorageSelecteRow();

const DeleteConfirmationButton = withDeleteConfirmation(Button);

const CascadeTable = (props) => {
  const {
    classes,
    className,
    currentEvent,
    changeEventDataValue,
    editRowCallback = null,
    callbackFunction = null,
    initFunction = null,
    externalComponents,
    components = <div>Working...</div>,
    locale,
    originMetadata,
    metadata,
    setMetadata,
    setData,
    data,
    handleSaveButton,
    ...other
  } = props;
  const { t } = useTranslation();
  const [dataValuesTranslate, setDataValuesTranslate] = useState(null);
  const { year } = useSelector((state) => state.data.tei.selectedYear);
  const { immutableYear } = useSelector((state) => state.metadata);
  const { currentCascade } = useSelector((state) => state.data.tei.data);
  const dialogControl = useDisclosure(false);

  const dispatch = useDispatch();
  const [columns, setColumns] = useState(transformMetadataToColumns(metadata, locale));
  const profile = useSelector((state) => state.data.tei.data.currentTei);
  const { programMetadataMember } = useSelector((state) => state.metadata);
  const formAttrMetaData = useSelector((state) => state.metadata?.formMetaData || []);
  const [showData, setShowData] = useState(transformData(metadata, props.data, dataValuesTranslate, locale));

  const [selectedData, setSelectedData] = useState({});
  const [selectedRowIndex, setSelectedRowIndex] = useState(null);

  const [formStatus, setFormStatus] = useState(FORM_ACTION_TYPES.NONE);
  const [editable, setEditable] = useState(false);

  // Member search popup states
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchHeaders, setSearchHeaders] = useState([]);

  const handleOpenSearchModal = () => {
    const defaultSearchVal = profile?.attributes?.["b4UUhQPwlRH"] || "";
    setSearchQuery(defaultSearchVal);
    setSearchResults([]);
    setSearchModalVisible(true);
    if (defaultSearchVal) {
      performSearch(defaultSearchVal);
    }
  };

  const performSearch = async (val) => {
    const trimmed = (val !== undefined ? val : searchQuery)?.trim();
    if (!trimmed) return;
    setSearching(true);
    try {
      const res = await dataApi.getHouseholdMembersByDwellingNo(trimmed);
      if (res && res.headers && res.rows) {
        setSearchHeaders(res.headers);
        const mappedRows = res.rows.map((row, rIdx) => {
          const rowObj = { _rawRow: row, key: row[0] || rIdx };
          res.headers.forEach((h, hIdx) => {
            rowObj[h.name] = row[hIdx];
          });
          return rowObj;
        });
        setSearchResults(mappedRows);
      } else {
        setSearchResults([]);
      }
    } catch (err) {
      console.error("Search member error:", err);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectMemberRow = async (record) => {
    const teiId = record.instance || record._rawRow?.[0];
    if (!teiId) return;

    // Check if member already exists in current data table
    const existingIndex = data.findIndex((d) => d.id === teiId);
    if (existingIndex > -1) {
      setSearchModalVisible(false);
      handleSelectRow(null, data[existingIndex], existingIndex);
      return;
    }

    try {
      // Fetch full details of the member from API
      const detail = await dataApi.getTrackedEntityInstanceDetail(teiId, "xvzrp56zKvI");
      const memberRow = { id: teiId };

      if (detail?.attributes && Array.isArray(detail.attributes)) {
        detail.attributes.forEach((attr) => {
          memberRow[attr.attribute] = attr.value;
        });
      }

      const enr = detail?.enrollments?.[0];
      const events = enr?.events || [];
      events.forEach((ev) => {
        const evDate = ev.occurredAt || ev.eventDate;
        const evYear = evDate ? moment(evDate).year() : null;
        if (!year || evYear === Number(year)) {
          ev.dataValues?.forEach((dv) => {
            memberRow[dv.dataElement] = dv.value;
          });
        }
      });

      // Close search modal and open Family Member Details (CaptureForm modal)
      setSearchModalVisible(false);
      setFormStatus(FORM_ACTION_TYPES.EDIT);
      formModel.set(FORM_ACTION_TYPES.EDIT);
      dialogControl.open();
      rowModel.set(memberRow);
      setSelectedData(memberRow);
      setSelectedRowIndex(data.length);
      setEditable(true);
    } catch (err) {
      console.error("Fetch member detail error:", err);
      // Fallback: construct from table record
      const memberRow = { ...record, id: teiId };
      setSearchModalVisible(false);
      setFormStatus(FORM_ACTION_TYPES.EDIT);
      formModel.set(FORM_ACTION_TYPES.EDIT);
      dialogControl.open();
      rowModel.set(memberRow);
      setSelectedData(memberRow);
      setSelectedRowIndex(data.length);
      setEditable(true);
    }
  };

  const rowEvents = {
    onClick: (e, row, rowIndex) => {
      if (isImmutableYear(year, immutableYear)) return;
      if (e.currentTarget && e.currentTarget.contains(e.target)) {
        handleSelectRow(e, data[rowIndex], rowIndex);
      }
    },
  };

  const clearForm = () => {
    setSelectedData({});
    rowModel.set({});
    setMetadata(originMetadata);
    setSelectedRowIndex(null);
    setFormStatus(FORM_ACTION_TYPES.NONE);
    formModel.set(FORM_ACTION_TYPES.NONE);
    dialogControl.close();

    setEditable(false);
  };

  const handleEditRow = (e, row, rowIndex) => {
    // Update data
    let rows = _.clone(data);
    if (!row.gNWKJIW6Uas) {
      row.gNWKJIW6Uas = "Yes";
    }
    rows[rowIndex] = { ...row };

    let dataRows = {
      rows,
    };
    callbackFunction && callbackFunction(metadata, dataRows, rowIndex, "edit");

    changeEventDataValue("oC9jreyd9SD", JSON.stringify({ dataVals: dataRows["rows"] }));

    setData([...dataRows["rows"]]);

    let updatedMetadata = updateMetadata(metadata, dataRows["rows"]);
    console.log("handleEditRow", { updatedMetadata, dataRows });

    // update new currentCascade
    const updatedCurrentCascade = {
      ...currentCascade,
      [year]: dataRows["rows"],
    };
    dispatch(updateCascade(updatedCurrentCascade));

    setMetadata([...updatedMetadata]);
    setFormStatus(FORM_ACTION_TYPES.NONE);
  };

  const handleBeforeAddNewRow = () => {
    // Before add new data
    setFormStatus(FORM_ACTION_TYPES.ADD_NEW);
    formModel.set(FORM_ACTION_TYPES.ADD_NEW);
    dialogControl.open();

    const newMemberInitialData = {
      id: generateUid(),
      isNew: true,
      hDE1WNqTTwF: profile.attributes["b4UUhQPwlRH"],
      gNWKJIW6Uas: "Yes",
    };
    setSelectedData(newMemberInitialData);
    rowModel.set(newMemberInitialData);
    setSelectedRowIndex(null);
  };

  const handleAddNewRow = (e, row, continueAdd) => {
    // Add new data
    !continueAdd && setFormStatus(FORM_ACTION_TYPES.NONE);
    if (!row.gNWKJIW6Uas) {
      row.gNWKJIW6Uas = "Yes";
    }
    data.push(row);

    let dataRows = {
      rows: data,
    };

    callbackFunction && callbackFunction(metadata, dataRows, dataRows["rows"].length - 1, "add");

    changeEventDataValue("oC9jreyd9SD", JSON.stringify({ dataVals: dataRows["rows"] }));

    setData([...dataRows["rows"]]);
    let updatedMetadata = updateMetadata(metadata, dataRows["rows"]);

    // update new currentCascade
    const updatedCurrentCascade = {
      ...currentCascade,
      [year]: dataRows["rows"],
    };
    dispatch(updateCascade(updatedCurrentCascade));

    setMetadata([...updatedMetadata]);
  };

  const handleSelectRow = (e, row, rowIndex) => {
    console.log("selected", row);
    setFormStatus(FORM_ACTION_TYPES.EDIT);
    formModel.set(FORM_ACTION_TYPES.EDIT);
    dialogControl.open();
    rowModel.set(row);
    setSelectedData(row);
    setSelectedRowIndex(rowIndex);
    setEditable(true);
  };

  const handleDeleteRow = (e, row) => {
    e.stopPropagation();
    let dataRows = {
      rows: data.filter((d) => d.id != row.id),
    };

    callbackFunction && callbackFunction(metadata, dataRows, null, "delete_member");
    changeEventDataValue("oC9jreyd9SD", JSON.stringify({ dataVals: dataRows["rows"] }));
    setData([...dataRows["rows"]]);
    let updatedMetadata = updateMetadata(metadata, dataRows["rows"]);

    // update new currentCascade
    const updatedCurrentCascade = {
      ...currentCascade,
      [year]: dataRows["rows"],
    };
    dispatch(updateCascade(updatedCurrentCascade));

    setMetadata([...updatedMetadata]);
  };

  const updateMetadata = (metadata, data) => {
    metadata.forEach((md) => {
      // Options
      if (md.valueSet) {
        md.valueSet.forEach((item) => {
          // Compulsory
          if (md.existCompulsory) {
            if (data.length == 0) {
              if (item.compulsory && !_.some(data, { [md.code]: item.value })) {
                item.isDisabled = false;
              } else {
                item.isDisabled = true;
              }
            } else {
              item.isDisabled = false;
            }
          }

          // Unique
          if (item.unique) {
            if (_.some(data, { [md.code]: item.value })) {
              item.isDisabled = true;
            }
          }

          // Number column
          // if (item.orderNumber) {
          //   if (_.some(data.dataVals, { [md.code]: item.code })) {
          //     item.disabled = true;
          //   } else {
          //     item.disabled = false;
          //   }
          // }
        });
      }
    });
    return metadata;
  };

  useEffect(() => {
    let transformedData = transformData(metadata, props.data, dataValuesTranslate, locale);
    setShowData(transformedData);
    setData(props.data);
    let updatedMetadata = updateMetadata(metadata, props.data); // should not transformedData

    setMetadata([...updatedMetadata]);

    // REMOVE THIS - to fix bug losing calculated data
    // if (currentEvent._isDirty) {
    //   let dataRows = {
    //     rows: transformedData,
    //   };

    //   callbackFunction && callbackFunction(metadata, dataRows);
    // }
  }, [JSON.stringify(props.data)]);

  useEffect(() => {
    let transformedData = transformData(metadata, data, dataValuesTranslate, locale);
    setShowData(transformedData);
  }, [JSON.stringify(data)]);

  useEffect(() => {
    let tempDataValuesTranslate = metadata
      .filter((e) => e.valueSet && e.valueSet.length > 0)
      .reduce((obj, e) => {
        obj[e.code] = e.valueSet.reduce((ob, op) => {
          ob[op.value] = op.label;
          if (op.translations) {
            ob[op.value] = { ...op.translations, en: op.label };
          }
          return ob;
        }, {});
        return obj;
      }, {});

    setColumns(transformMetadataToColumns(metadata, locale, tempDataValuesTranslate));
    setDataValuesTranslate(tempDataValuesTranslate);

    // handle reloading
    const row = rowModel.get();
    setFormStatus(formModel.get());
    setSelectedData(row);
    setEditable(row["isNew"] ? false : true);

    return () => {
      console.log("Cascade table unmounted");
      clearForm();
    };
  }, []);

  useEffect(() => {
    let rows = _.clone(data);
    let dataRows = {
      rows,
    };

    let cloneMetadata = _.clone(metadata).reduce((obj, md) => {
      obj[md.code] = md;
      return obj;
    }, {});

    initFunction && initFunction(cloneMetadata, dataRows);
    setMetadata([...Object.values(cloneMetadata)]);
  }, [JSON.stringify(metadata)]);

  useEffect(() => {
    let modifiedForms = convertAttributesToForm(programMetadataMember);
    if (formStatus === FORM_ACTION_TYPES.EDIT) {
      modifiedForms = modifiedFormAttributesDisabledEnabled(modifiedForms, true);
    }

    const includedObj = { ...selectedData };

    if (selectedData[FAMILY_MEMBER_METADATA_CUSTOMUPDATE.MEMBERSHIP_STATUS]) {
      editRowCallback(
        modifiedForms,
        {},
        selectedData,
        FAMILY_MEMBER_METADATA_CUSTOMUPDATE.MEMBERSHIP_STATUS,
        selectedData[FAMILY_MEMBER_METADATA_CUSTOMUPDATE.MEMBERSHIP_STATUS]
      );
      delete includedObj[FAMILY_MEMBER_METADATA_CUSTOMUPDATE.MEMBERSHIP_STATUS];
    }

    // handle fields for previous value
    Object.entries(includedObj).forEach(([key, value]) => {
      editRowCallback(modifiedForms, {}, selectedData, key, value);
    });

    return () => {
      dispatch(houseHoldMemberFormMetaData({}));
    };
  }, [selectedData]);

  const columnsC = [
    {
      dataField: "no.",
      text: "No.",
      align: "center",
      formatter: (cellContent, row, rowIndex, extraData) => {
        return rowIndex + 1;
      },
    },
    ...columns,
    // TODO
    {
      dataField: "actions",
      text: "Actions",
      align: "center",
      formatter: (cellContent, row, rowIndex, extraData) => {
        return (
          <DeleteConfirmationButton
            variant="outline-danger"
            size="sm"
            disabled={extraData !== FORM_ACTION_TYPES.NONE || isImmutableYear(year, immutableYear)}
            title={t("delete")}
            onDelete={(e) => {
              handleDeleteRow(e, row);
            }}
            messageText={t("deleteDialogContent")}
            cancelText={t("cancel")}
            deleteText={t("delete")}
            onClick={(e) => {
              e.stopPropagation();
              dispatch(changeMember({ ...row, isDelete: true }));
            }}
            onCancel={(e) => {
              callbackFunction(metadata, row, rowIndex, "clean");
            }}
          >
            <FontAwesomeIcon icon={faTrash} size="xs" />
          </DeleteConfirmationButton>
        );
      },
      formatExtraData: formStatus,
    },
  ];

  const handleAllowEditable = (eValue) => {
    setEditable(eValue);

    if (!data["isNew"]) {
      const modifiedEle = modifiedFormAttributesDisabledEnabled(formAttrMetaData, eValue);
      console.log("modifiedEle", modifiedEle);
      dispatch(houseHoldMemberFormMetaData(modifiedEle));
    }
  };
  return (
    <div className="bootstrap-iso">
      <div className="container-fluid">
        <div className="row">
          <Modal backdrop="static" size="xl" keyboard={false} show={dialogControl.isOpen}>
            <Modal.Body>
              <Card>
                <Card.Body>
                  <Card.Title className="d-flex justify-content-between">
                    {t("familyMemberDetails")}
                    <div className="gap-5 text-right">
                      {formStatus == FORM_ACTION_TYPES.EDIT ? (
                        <Switch
                          checked={!editable}
                          onChange={() => handleAllowEditable(!editable)}
                          checkedChildren="Editable"
                          unCheckedChildren="Enable For edit"
                        />
                      ) : (
                        ""
                      )}
                      <Button type="text" className="btn btn-light" onClick={clearForm}>
                        <CloseOutlined />
                      </Button>
                    </div>
                  </Card.Title>
                  <Card.Subtitle className="mb-2 text-muted">
                    {formStatus !== FORM_ACTION_TYPES.ADD_NEW && "No." + (selectedRowIndex + 1)}
                  </Card.Subtitle>
                  <CaptureForm
                    locale={locale}
                    rowIndex={selectedRowIndex}
                    data={_.cloneDeep(selectedData)}
                    formStatus={formStatus}
                    setFormStatus={setFormStatus}
                    dialogControl={dialogControl}
                    handleEditRow={handleEditRow}
                    handleAddNewRow={handleAddNewRow}
                    editRowCallback={editRowCallback}
                    allowFormEditable={editable}
                    maxDate={moment(new Date()).format("YYYY-MM-DD")}
                    minDate={new Date(`1900-12-31`)}
                    handleSaveButton={handleSaveButton}
                    onCloseModal={clearForm}
                  />
                </Card.Body>
              </Card>
            </Modal.Body>
          </Modal>
        </div>

        <div className="row">
          <div className="mb-4 mr-auto mr-sm-0 d-flex gap-2 align-items-center">
            <Button
              type="button"
              size="sm"
              style={{ minWidth: 160 }}
              className="btn btn-success"
              onClick={() => handleBeforeAddNewRow()}
              aria-controls="collapseExample"
              aria-expanded={formStatus === FORM_ACTION_TYPES.ADD_NEW}
            >
              {t("addNewMember")}
            </Button>
            {/* <Button
              type="button"
              size="sm"
              className="btn btn-primary ml-2 d-flex align-items-center"
              style={{ gap: 6 }}
              title="Search Member"
              onClick={handleOpenSearchModal}
            >
              <FontAwesomeIcon icon={faSearch} />
              <span>{t("search") || "Search"}</span>
            </Button> */}
          </div>
        </div>

        {/* Member Search & Details Modal */}
        <AntdModal
          title={
            <span>
              <FontAwesomeIcon icon={faSearch} className="mr-2" style={{ marginRight: 8 }} />
              {t("searchMember") || "Search Member"}
            </span>
          }
          open={searchModalVisible}
          onCancel={() => {
            setSearchModalVisible(false);
            setSelectedMemberDetail(null);
          }}
          footer={null}
          width={900}
          destroyOnClose
        >
          <div style={{ marginBottom: 16 }}>
            <Input.Search
              placeholder="Search by Unique Dwelling No. (b4UUhQPwlRH)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onSearch={(val) => performSearch(val)}
              enterButton="Search"
              loading={searching}
              allowClear
            />
          </div>

          <Spin spinning={searching}>
            <div style={{ marginBottom: 16 }}>
              <h6 style={{ fontWeight: 600 }}>
                {t("searchResults") || "Search Results"}{" "}
                {searchResults.length > 0 && `(${searchResults.length})`}
              </h6>
              <p style={{ fontSize: 13, color: "#666", marginBottom: 8 }}>
                Click on any member row below to open and view/edit all details in the Family Member Details form.
              </p>
              <Table
                size="small"
                bordered
                dataSource={searchResults}
                pagination={{ pageSize: 5 }}
                scroll={{ x: "max-content" }}
                columns={
                  searchHeaders.length > 0
                    ? searchHeaders
                        .filter((h) => !h.hidden)
                        .slice(0, 7)
                        .map((h) => ({
                          title: h.column || h.name,
                          dataIndex: h.name,
                          key: h.name,
                          render: (text) => text || "-",
                        }))
                    : [
                        { title: "Instance", dataIndex: "instance", key: "instance" },
                        {
                          title: "Unique Dwelling No.",
                          dataIndex: "b4UUhQPwlRH",
                          key: "b4UUhQPwlRH",
                        },
                        {
                          title: "Organisation Unit",
                          dataIndex: "ouname",
                          key: "ouname",
                        },
                      ]
                }
                onRow={(record) => ({
                  onClick: () => handleSelectMemberRow(record),
                  style: { cursor: "pointer" },
                })}
                locale={{
                  emptyText: searching ? "Searching..." : "No members found",
                }}
              />
            </div>
          </Spin>
        </AntdModal>
        <div className="row">
          <div className="col-md-12 order-md-12 mb-12 table-sm overflow-auto table-responsive pl-0">
            <BootstrapTable
              keyField="id"
              data={showData}
              columns={columnsC}
              rowEvents={rowEvents}
              striped
              hover
              condensed
            />
          </div>
        </div>
      </div>
    </div>
  );
};

CascadeTable.propTypes = {};

export default CascadeTable;
