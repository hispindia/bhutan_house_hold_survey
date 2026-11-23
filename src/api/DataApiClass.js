import { pull, push, put } from "./Fetch";
import BaseApiClass from "./BaseApiClass";
import moment from "moment";

export default class DataApiClass extends BaseApiClass {
  constructor(...agrs) {
    super(...agrs);
    this.this = this;
  }

  getTrackedEntityInstanceList = (orgUnit, program, pageSize, page, filter) =>
    pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/trackedEntities.json`,
      {
        paging: true,
        pageSize: pageSize,
        totalPages: true,
        page: page,
        filter: filter,
      },
      [
        `orgUnit=${orgUnit}`,
        `ouMode=SELECTED`,
        `order=created:desc`,
        `program=${program}`,
      ]
    );

  getTrackedEntityInstanceListByQuery = (
    orgUnit,
    program,
    pageSize,
    page,
    filter,
    order
  ) =>
    pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/trackedEntities.json`,
      {
        paging: true,
        pageSize: pageSize,
        totalPages: true,
        page: page,
        filter: filter,
        order: order,
      },
      [`orgUnit=${orgUnit}`, `ouMode=SELECTED`, `program=${program}`]
    );

  getAllTrackedEntityInstancesByIDs = (program, teiList) =>
    pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/trackedEntities.json`,
      {
        paging: false,
      },
      [`fields=*`, `trackedEntity=${teiList.join(";")}`, `program=${program}`]
    );

  getAllTrackedEntityInstanceList = (orgUnit, program) =>
    pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/trackedEntityInstances/query`,
      {
        paging: false,
      },
      [`orgUnit=${orgUnit}`, `ouMode=SELECTED`, `program=${program}`]
    );

  getEventsByTEI = (program, trackedEntityInstance, startDate, endDate) => {
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/events`,
      {
        paging: false,
      },
      [
        `fields=:all`,
        `program=${program}`,
        `trackedEntityInstance=${trackedEntityInstance}`,
        `startDate=${startDate}&endDate=${endDate}`,
      ]
    );
  };

  getEventsByQuery = (programStage, orgUnit, filters, startDate, endDate) => {
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/events/query`,
      {
        paging: false,
      },
      [
        filters.join("&"),
        `includeAllDataElements`,
        `orgUnit=${orgUnit}`,
        `programStage=${programStage}`,
        `startDate=${startDate}&endDate=${endDate}`,
      ]
    );
  };

  getAllTrackedEntityFiltersList = (program) =>
    pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/trackedEntityInstanceFilters`,
      {
        paging: false,
      },
      [`fields=:all`, `program=${program}`]
    );

  findTei = (orgUnit, program, attributes) => {
    let filters = "";
    attributes.forEach((attr) => {
      filters += `&filter=${attr.attribute}:EQ:${attr.value}`;
    });
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/trackedEntities.json`,
      {
        paging: false,
        filter: filters,
      },
      [`orgUnit=${orgUnit}`, `ouMode=SELECTED`, `program=${program}`]
    );
  };

  search = (ouId, ouMode, queryUrl, program, attribute, pager, paging) => {
    var url = this.getSearchUrl(
      ouId,
      ouMode,
      queryUrl,
      program,
      attribute,
      pager,
      paging
    );
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/trackedEntityInstances/query`,
      {},
      [url]
    );
  };

  getSearchUrl = (
    ouId,
    ouMode,
    queryUrl,
    program,
    attribute,
    pager,
    paging
  ) => {
    var url = "";
    url += "orgUnit=" + ouId + "&ouMode=" + ouMode;

    if (queryUrl) {
      url = url + "&" + queryUrl;
    }
    if (program) {
      url = url + "&program=" + program;
    }
    if (attribute) {
      url = url + "&" + attribute;
    }
    if (paging) {
      var pgSize = (pager && pager.pageSize) || 50;
      var pg = (pager && pager.page) || 1;
      pgSize = pgSize > 1 ? pgSize : 1;
      pg = pg > 1 ? pg : 1;
      url = url + "&pageSize=" + pgSize + "&page=" + pg;
      if (pager && pager.skipTotalPages) {
        url += "&totalPages=false";
      } else {
        url += "&totalPages=true";
      }
    } else {
      url = url + "&paging=false";
    }
    return url;
  };

  getPeriodDate = (days) => moment().add(days, "days").format("YYYY-MM-DD");

  getEventUrl = (eventFilter) => {
    var eventUrl = "";
    if (eventFilter) {
      if (eventFilter.eventStatus)
        eventUrl = "eventStatus=" + eventFilter.eventStatus;
      if (eventFilter.eventCreatedPeriod) {
        if (eventUrl) eventUrl += "&";
        eventUrl +=
          "eventStartDate=" +
          this.getPeriodDate(eventFilter.eventCreatedPeriod.periodFrom);
        eventUrl +=
          "&eventEndDate=" +
          this.getPeriodDate(eventFilter.eventCreatedPeriod.periodTo);
      }
      if (eventFilter.programStage) {
        if (eventUrl) eventUrl += "&";
        eventUrl += "programStage=" + eventFilter.programStage;
      }
      if (eventFilter.assignedUserMode) {
        if (eventUrl) eventUrl += "&";
        eventUrl += "assignedUserMode=" + eventFilter.assignedUserMode;
      }
      if (
        !eventFilter.assignedUserMode ||
        (eventFilter.assignedUserMode == "PROVIDED" &&
          eventFilter.assignedUsers &&
          eventFilter.assignedUsers.length > 0)
      ) {
        if (eventUrl) eventUrl += "&";
        eventUrl += "assignedUser=";
        for (var i = 0; i < eventFilter.assignedUsers.length; i++) {
          if (i > 0) eventUrl += ";";
          eventUrl += eventFilter.assignedUsers[i];
        }
      }
    }
    return eventUrl;
  };

  getTrackedEntityInstanceById = (id, program) => {
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/trackedEntities/${id}.json`,
      { paging: false },
      [`fields=*`, `program=${program}`]
    );
  };

  getTrackedEntityInstanceDetail = (id, program = "xvzrp56zKvI") => {
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/trackedEntityInstances/${id}.json`,
      { paging: false },
      [`fields=*`, `program=${program}`]
    );
  };

  getParentsByOuId = (id) => {
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/organisationUnits/${id}.json`,
      { paging: false },
      [
        "fields=id,displayName,attributeValues[attribute[id,displayName],value],parent[name,attributeValues[attribute[id,displayName],value],parent[id,name,attributeValues[attribute[id,displayName],value],parent[id,name,attributeValues[attribute[id,displayName],value]]]]",
      ]
    );
  };

  getTrackedEntityInstanceByQuery = (ou, filters, attributes) => {
    console.log("getTrackedEntityInstanceByQuery");
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/trackedEntityInstances/query.json`,
      {},
      [
        `orgUnit=${ou}`,
        filters.join("&"),
        attributes.map((e) => "attribute=" + e).join("&"),
      ]
    );
  };

  queryTrackedEntityInstances = (program, attributeFilter, ouMode = "ACCESSIBLE", extraParams = []) => {
    const params = [
      `ouMode=${ouMode}`,
      `program=${program}`,
      `attribute=${attributeFilter}`,
      ...extraParams,
    ];
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/trackedEntityInstances/query.json`,
      { paging: false },
      params
    );
  };

  getHouseholdMembersByDwellingNo = async (dwellingNo) => {
    const encodedNo = encodeURIComponent(dwellingNo);
    // 1. Search household in program L0EgY4EomHv by b4UUhQPwlRH
    const householdRes = await this.queryTrackedEntityInstances(
      "L0EgY4EomHv",
      `b4UUhQPwlRH:EQ:${encodedNo}`
    );

    let memberRows = [];
    let memberHeaders = [];

    const householdTei = householdRes?.rows?.[0]?.[0];
    if (householdTei) {
      // 2. Query members linked to this household by gv9xX5w4kKt
      const membersByFamilyRes = await this.queryTrackedEntityInstances(
        "xvzrp56zKvI",
        `gv9xX5w4kKt:EQ:${householdTei}`
      );
      if (membersByFamilyRes?.rows?.length > 0) {
        memberRows = membersByFamilyRes.rows;
        memberHeaders = membersByFamilyRes.headers;
      }
    }

    // 3. Fallback: query members directly by dwelling attribute hDE1WNqTTwF if no rows
    if (memberRows.length === 0) {
      const directRes = await this.queryTrackedEntityInstances(
        "xvzrp56zKvI",
        `hDE1WNqTTwF:EQ:${encodedNo}`
      );
      if (directRes?.rows?.length > 0) {
        memberRows = directRes.rows;
        memberHeaders = directRes.headers;
      }
    }

    return {
      householdRes,
      headers: memberHeaders,
      rows: memberRows,
    };
  };

  getReferredMembers = (ouId) => {
    // Check both boolean true and textual Yes representations, and allow accessible OU mode
    const params = [
      ouId ? "ouMode=DESCENDANTS" : "ouMode=ACCESSIBLE",
      "program=xvzrp56zKvI",
      "attribute=gNWKJIW6Uas:IN:true;Yes;YES;True;1",
    ];
    if (ouId) {
      params.push(`ou=${ouId}`);
    }
    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/trackedEntityInstances/query.json`,
      { paging: false },
      params
    );
  };


  getTrackedEntityInstances = (ou, filters, attributes, program) => {
    console.log("trackedEntities");
    const queryParams = [
      `orgUnit=${ou}`,
      `ouMode=SELECTED`,
      `program=${program}`,
    ];

    if (filters && filters.length > 0) {
      queryParams.push(filters.join("&"));
    }

    if (attributes && attributes.length > 0) {
      queryParams.push(attributes.map((e) => "attribute=" + e).join("&"));
    }

    return pull(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/trackedEntities.json`,
      {},
      queryParams
    );
  };

  getWorkingListDataWithMultipleEventFilters = (
    workingList,
    ou,
    program,
    pager,
    sortColumn
  ) =>
    new Promise((resolve) => {
      var promises = [];
      workingList.eventFilters.forEach((eventFilter) => {
        var eventUrl = this.getEventUrl(eventFilter);
        var tempPager = {
          pageSize: 1000,
          page: 1,
        };
        promises.push(
          this.search(
            ou,
            "SELECTED",
            eventUrl, //queryUrl
            program,
            null, //attribute
            tempPager,
            true // paging
          )
        );
      });

      Promise.all(promises).then((response) => {
        var data = { height: 0, width: 0, rows: [] };
        var existingTeis = {};
        var allRows = [];

        response.forEach((responseData) => {
          data.headers =
            data.headers && data.headers.length > responseData.headers.length
              ? data.headers
              : responseData.headers;
          data.width =
            data.width > responseData.width ? data.width : responseData.width;
          allRows = allRows.concat(responseData.rows);
        });

        //Getting distinct list
        var existing = {};
        data.rows = allRows.filter(function (d) {
          if (existing[d[0]]) return false;
          existing[d[0]] = true;
          return true;
        });

        resolve(data);
      });
    });

  pushTrackedEntityInstance = (tei, program) =>
    push(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker?async=false&program=${program}`,
      tei
    );

  postTrackedEntityInstance = async (tei) => {
    const result = await push(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker?async=false`,
      tei,
      "POST"
    );
  };

  postTrackedEntityInstances = async (teis) => {
    return await push(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker?async=false`,
      teis,
      "POST"
    );
  };
  getTransfer = (ou, program, tei) => {
    return put(
      this.baseUrl,
      this.username,
      this.password,

      `/api/tracker/ownership/transfer?trackedEntityInstance=${tei}&program=${program}&ou=${ou}`,
      {}

    )
  }

  putTrackedEntityInstance = async (tei, program) => {
    const result = await push(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker/${tei.trackedEntity}?program=${program}`,
      tei,
      "PUT"
    );
  };

  pushEnrollment = (enrollment, program) =>
    push(
      this.baseUrl,
      this.username,
      this.password,
      [`/api/tracker?async=false`, program ? `&program=${program}` : null]
        .filter((e) => Boolean(e))
        .join(""),
      enrollment
    );

  pushEvents = (events) =>
    push(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker?async=false`,
      events
    );

  deleteEvent = async (event) => {
    const result = await push(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker?importStrategy=DELETE&async=false`,
      event
    );
    return result.status == "OK";
  };

  deleteTei = async (tei) => {
    const result = await push(
      this.baseUrl,
      this.username,
      this.password,
      `/api/tracker?importStrategy=DELETE`,
      tei
    );
    return result.status == "OK";
  };
}
