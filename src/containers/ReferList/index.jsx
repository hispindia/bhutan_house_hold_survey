import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useHistory } from "react-router-dom";
import { Table, Card, Button, Modal, Input, Spin, message } from "antd";
import { useTranslation } from "react-i18next";
import { SwapOutlined, SearchOutlined } from "@ant-design/icons";
import { dataApi } from "@/api";
import withOrgUnitRequired from "@/hocs/withOrgUnitRequired";
import OrgUnitRequired from "@/skeletons/OrgUnitRequired";

const ReferListContainer = () => {
  const { t } = useTranslation();
  const history = useHistory();
  const { selectedOrgUnit } = useSelector((state) => state.metadata);

  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState([]);

  // Transfer popup modal states
  const [transferModalVisible, setTransferModalVisible] = useState(false);
  const [selectedMemberForTransfer, setSelectedMemberForTransfer] = useState(null);
  const [targetDwellingNo, setTargetDwellingNo] = useState("");
  const [searchingHouseholds, setSearchingHouseholds] = useState(false);
  const [householdResults, setHouseholdResults] = useState([]);
  const [selectedTargetHousehold, setSelectedTargetHousehold] = useState(null);
  const [transferring, setTransferring] = useState(false);

  const fetchMembers = async () => {
    setLoading(true);
    try {
      // Query referred members in ACCESSIBLE mode so all referred members across OUs appear
      const res = await dataApi.getReferredMembers(null);
      console.log('refer',res)
      if (res && res.headers && res.rows) {
        const mapped = res.rows.map((row, idx) => {
          const rowObj = { key: row[0] || idx, teiId: row[0] };
          res.headers.forEach((h, hIdx) => {
            rowObj[h.name] = row[hIdx];
          });
          return rowObj;
        });
        setMembers(mapped);
      } else {
        setMembers([]);
      }
    } catch (err) {
      console.error("Failed to load referred members:", err);
      setMembers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, [selectedOrgUnit]);

  const handleOpenTransferModal = (record, e) => {
    e.stopPropagation();
    setSelectedMemberForTransfer(record);
    const initialDwelling = record.hDE1WNqTTwF || record.b4UUhQPwlRH || "";
    setTargetDwellingNo(initialDwelling);
    setHouseholdResults([]);
    setSelectedTargetHousehold(null);
    setTransferModalVisible(true);
    if (initialDwelling) {
      searchHouseholdByDwelling(initialDwelling);
    }
  };

  const searchHouseholdByDwelling = async (val) => {
    const trimmed = (val !== undefined ? val : targetDwellingNo)?.trim();
    if (!trimmed) return;
    setSearchingHouseholds(true);
    try {
      const res = await dataApi.queryTrackedEntityInstances(
        "L0EgY4EomHv",
        `b4UUhQPwlRH:EQ:${encodeURIComponent(trimmed)}`
      );
      if (res && res.rows && res.headers) {
        const mapped = res.rows.map((row, rIdx) => {
          const obj = { key: row[0] || rIdx, teiId: row[0] };
          res.headers.forEach((h, hIdx) => {
            obj[h.name] = row[hIdx];
          });
          return obj;
        });
        setHouseholdResults(mapped);
        if (mapped.length === 1) {
          setSelectedTargetHousehold(mapped[0]);
        }
      } else {
        setHouseholdResults([]);
      }
    } catch (err) {
      console.error("Search household error:", err);
      setHouseholdResults([]);
    } finally {
      setSearchingHouseholds(false);
    }
  };

  const handleExecuteTransfer = async () => {
    if (!selectedMemberForTransfer || !selectedTargetHousehold) return;
    setTransferring(true);
    try {
      const memberTeiId = selectedMemberForTransfer.teiId || selectedMemberForTransfer.instance;
      const targetHouseholdTeiId =
        selectedTargetHousehold.teiId ||
        selectedTargetHousehold.instance ||
        selectedTargetHousehold.trackedEntity;
      const targetDwellingVal =
        selectedTargetHousehold.b4UUhQPwlRH ||
        targetDwellingNo ||
        selectedMemberForTransfer.hDE1WNqTTwF;
      const targetOuId = selectedTargetHousehold.ou || selectedOrgUnit?.id;

      // 1. If target household belongs to an OU, ensure member program ownership transfer if needed
      if (targetOuId && memberTeiId) {
        try {
          await dataApi.getTransfer(targetOuId, "xvzrp56zKvI", memberTeiId);
        } catch (tErr) {
          console.warn("Ownership transfer notice:", tErr);
        }
      }

      // 2. Update member attributes:
      // - gv9xX5w4kKt -> new household TEI ID
      // - hDE1WNqTTwF -> new household dwelling ID
      // - gNWKJIW6Uas -> "false" (clear Refer status so member is removed from Refer list)
      const attributes = [
        {
          attribute: "gv9xX5w4kKt",
          value: targetHouseholdTeiId,
        },
        {
          attribute: "gNWKJIW6Uas",
          value: "false",
        },
      ];
      if (targetDwellingVal) {
        attributes.push({
          attribute: "hDE1WNqTTwF",
          value: targetDwellingVal,
        });
      }

      const teiPayload = {
        trackedEntity: memberTeiId,
        orgUnit: targetOuId,
        trackedEntityType: "Y2TBztNgJpH",
        attributes,
      };

      await dataApi.postTrackedEntityInstances({
        trackedEntities: [teiPayload],
      });

      // Remove transferred member from local list immediately
      setMembers((prev) => prev.filter((m) => m.teiId !== memberTeiId && m.instance !== memberTeiId));

      message.success(t("transferSuccess") || "Member transferred successfully to household");
      setTransferModalVisible(false);

      // 3. Navigate directly to that household form and show that member
      history.push({
        pathname: "/form",
        search: `?tei=${targetHouseholdTeiId}`,
      });
    } catch (err) {
      console.error("Transfer failed:", err);
      message.error("Failed to transfer member to household");
    } finally {
      setTransferring(false);
    }
  };

  const columns = [
    {
      title: "No.",
      key: "no",
      width: 60,
      align: "center",
      render: (text, record, index) => index + 1,
    },
    {
      title: "Name",
      dataIndex: "s7f3ayF0MEG",
      key: "s7f3ayF0MEG",
      render: (val) => val || "-",
    },
    {
      title: "ID Type",
      dataIndex: "CADfVSQEVVi",
      key: "CADfVSQEVVi",
      render: (val) => val || "-",
    },
    {
      title: "ID Number",
      dataIndex: "rOA2ACbkXug",
      key: "rOA2ACbkXug",
      render: (val) => val || "-",
    },
    {
      title: "Sex",
      dataIndex: "MYaNKVVYIQT",
      key: "MYaNKVVYIQT",
      render: (val) => val || "-",
    },
    {
      title: "Date of Birth",
      dataIndex: "rB3psCPmxwE",
      key: "rB3psCPmxwE",
      render: (val) => val || "-",
    },
    {
      title: "Age (in years)",
      dataIndex: "BaiVwt8jVfg",
      key: "BaiVwt8jVfg",
      render: (val) => val || "-",
    },
    {
      title: "Unique Dwelling ID",
      dataIndex: "hDE1WNqTTwF",
      key: "hDE1WNqTTwF",
      render: (val) => val || "-",
    },
    {
      title: "Organisation Unit",
      dataIndex: "ouname",
      key: "ouname",
      render: (val) => val || "-",
    },
    {
      title: "Refer",
      dataIndex: "gNWKJIW6Uas",
      key: "gNWKJIW6Uas",
      align: "center",
      render: () => (
        <span
          style={{
            backgroundColor: "#52c41a",
            color: "#fff",
            padding: "3px 10px",
            borderRadius: 4,
            fontWeight: 500,
            fontSize: 12,
          }}
        >
          Yes
        </span>
      ),
    },
    
  ];

  const onRowClick = (record) => {
    const familyTei = record.gv9xX5w4kKt;
    if (familyTei) {
      history.push({
        pathname: "/form",
        search: `?tei=${familyTei}`,
      });
    }
  };

  return (
    <div style={{ padding: 16 }}>
      <Card
        size="small"
        title={
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 16, fontWeight: 600 }}>
              {t("referList") || "Refer list"}
            </span>
            <span style={{ fontSize: 13, color: "#888", fontWeight: 400 }}>
              {members.length} {members.length === 1 ? "member" : "members"}
            </span>
          </div>
        }
      >
        <Table
          loading={loading}
          columns={columns}
          dataSource={members}
          scroll={{ x: 1050 }}
          bordered={true}
          pagination={{
            position: ["bottomCenter"],
            showSizeChanger: true,
            pageSize: 10,
          }}
          onRow={(record) => ({
            onClick: () => onRowClick(record),
            style: { cursor: "pointer" },
          })}
          locale={{
            emptyText: loading ? "Loading..." : "No referred members found for selected Organisation Unit",
          }}
        />
      </Card>

      {/* Transfer to Household Modal */}
      <Modal
        title={
          <span>
            <SwapOutlined style={{ marginRight: 8, color: "#1890ff" }} />
            {t("transferToHousehold") || "Transfer to Household"}
          </span>
        }
        open={transferModalVisible}
        onCancel={() => {
          setTransferModalVisible(false);
          setSelectedMemberForTransfer(null);
          setSelectedTargetHousehold(null);
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setTransferModalVisible(false);
              setSelectedMemberForTransfer(null);
              setSelectedTargetHousehold(null);
            }}
          >
            {t("cancel") || "Cancel"}
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={transferring}
            disabled={!selectedTargetHousehold}
            onClick={handleExecuteTransfer}
          >
            {t("transfer") || "Transfer to Household"}
          </Button>,
        ]}
        width={750}
        destroyOnClose
      >
        <div style={{ marginBottom: 16 }}>
          <p style={{ marginBottom: 8, fontSize: 14 }}>
            <strong>Selected Member:</strong>{" "}
            {selectedMemberForTransfer?.s7f3ayF0MEG || selectedMemberForTransfer?.name || selectedMemberForTransfer?.teiId} (
            CID: {selectedMemberForTransfer?.rOA2ACbkXug || "-"})
          </p>
          <p style={{ color: "#666", fontSize: 13, marginBottom: 12 }}>
            Search the target household by Unique Dwelling Number (<code>b4UUhQPwlRH</code>) to transfer this member and open the household form.
          </p>

          <Input.Search
            placeholder="Search household by Unique Dwelling No. (b4UUhQPwlRH)"
            value={targetDwellingNo}
            onChange={(e) => setTargetDwellingNo(e.target.value)}
            onSearch={(val) => searchHouseholdByDwelling(val)}
            enterButton="Search Household"
            loading={searchingHouseholds}
            allowClear
          />
        </div>

        <Spin spinning={searchingHouseholds}>
          <div style={{ marginTop: 12 }}>
            <h6 style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>
              {t("households") || "Matching Households"} {householdResults.length > 0 && `(${householdResults.length})`}
            </h6>
            <Table
              size="small"
              bordered
              dataSource={householdResults}
              pagination={false}
              rowClassName={(record) =>
                selectedTargetHousehold && selectedTargetHousehold.teiId === record.teiId
                  ? "selected-row-highlight"
                  : ""
              }
              onRow={(record) => ({
                onClick: () => setSelectedTargetHousehold(record),
                style: { cursor: "pointer" },
              })}
              columns={[
                {
                  title: "Household TEI",
                  dataIndex: "teiId",
                  key: "teiId",
                  render: (val) => val || "-",
                },
                {
                  title: "Unique Dwelling No.",
                  dataIndex: "b4UUhQPwlRH",
                  key: "b4UUhQPwlRH",
                  render: (val) => val || targetDwellingNo || "-",
                },
                {
                  title: "Org Unit",
                  dataIndex: "ouname",
                  key: "ouname",
                  render: (val) => val || "-",
                },
                {
                  title: "Selected",
                  key: "select",
                  align: "center",
                  width: 90,
                  render: (text, record) =>
                    selectedTargetHousehold && selectedTargetHousehold.teiId === record.teiId ? (
                      <span style={{ color: "#1890ff", fontWeight: 600 }}>✓ Selected</span>
                    ) : (
                      <span style={{ color: "#999" }}>Click to select</span>
                    ),
                },
              ]}
              locale={{
                emptyText: searchingHouseholds ? "Searching..." : "No matching household found. Enter a valid dwelling number.",
              }}
            />
          </div>
        </Spin>
      </Modal>
    </div>
  );
};

export default withOrgUnitRequired(OrgUnitRequired)(ReferListContainer);
