import { useState, useEffect } from "react";
import NavigationBar from "../../components/NavigationBar";
import { fetchReport, csvUrl } from "./reportApi.js";
import "./AdminPages.css";

const API = "http://localhost:3000/api/services";

// Shows "—" for missing values, and adds a unit only when there is a number
function formatMinutes(value) {
  return value === null || value === undefined ? "—" : `${value.toFixed(2)} min`;
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—";
}

const STATUS_LABELS = { waiting: "Waiting", served: "Served", left: "Left", removed: "Removed" };

function Reports() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [filters, setFilters] = useState({ serviceId: "", from: "", to: "" });
  const [reportData, setReportData] = useState(null);

  useEffect(() => {
    fetch(API, { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load services.");
        setServices(data.services);
      })
      .catch((error) => setErrorMessage(error.message))
      .finally(() => setLoading(false));
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    setErrorMessage("");
    setGenerating(true);
    fetchReport(filters)
      .then((data) => setReportData(data))
      .catch((error) => {
        // 400 responses include per-field messages, e.g. { to: "must be ..." }
        const details = error.fields
          ? Object.entries(error.fields).map(([field, message]) => `${field} ${message}`).join("; ")
          : "";
        setErrorMessage(details ? `${error.message}: ${details}` : error.message);
      })
      .finally(() => setGenerating(false));
  }

  function serviceName(serviceId) {
    return services.find((service) => service.id === serviceId)?.name ?? serviceId;
  }

  function handleExport() {
    // Export the report that is on screen, even if the filters were changed afterwards
    window.open(csvUrl(reportData.filters), "_blank");
  }

  const summary = reportData?.summary;

  return (
    <>
      <NavigationBar userType="admin" />
      <main className="admin-page">
        <div className="admin-content">
          <header className="admin-topline">
            <div>
              <p className="admin-brand">QueueSmart / Administration</p>
              <h1>Reports</h1>
              <p className="admin-subtitle">Review queue participation, service activity and wait times.</p>
            </div>
            <button className="admin-button" type="button" onClick={handleExport} disabled={!reportData}>
              Export CSV
            </button>
          </header>

          <form className="report-filters" onSubmit={handleSubmit} aria-label="Report filters">
            <label>
              Service
              <select
                value={filters.serviceId}
                disabled={loading}
                onChange={(e) => setFilters({ ...filters, serviceId: e.target.value })}
              >
                <option value="">All services</option>
                {services.map((service) => (
                  <option key={service.id} value={service.id}>{service.name}</option>
                ))}
              </select>
            </label>
            <label>
              From
              <input type="date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} />
            </label>
            <label>
              To
              <input type="date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} />
            </label>
            <button className="admin-button" type="submit" disabled={loading || generating}>
              {generating ? "Generating…" : "Generate report"}
            </button>
          </form>

          {loading && <p role="status">Loading services…</p>}
          {errorMessage && <p className="save-message is-error" role="alert">{errorMessage}</p>}

          {reportData ? (
            <>
              <p className="report-meta">
                {reportData.filters.serviceId ? serviceName(reportData.filters.serviceId) : "All services"}
                {" · "}{reportData.filters.from || "Any date"} to {reportData.filters.to || "any date"}
                {" · "}Generated {formatDateTime(reportData.generatedAt)}
              </p>

              <section className="overview-strip report-summary" aria-label="Report summary">
                <p><strong>{summary.customerCount}</strong><span>customers</span></p>
                <p><strong>{summary.participationCount}</strong><span>queue entries</span></p>
                <p><strong>{summary.usersServed}</strong><span>served</span></p>
                <p><strong>{summary.waitingCount}</strong><span>still waiting</span></p>
                <p><strong>{formatMinutes(summary.averageWaitMinutes)}</strong><span>average wait</span></p>
              </section>

              <section className="report-section" aria-labelledby="activity-title">
                <div className="admin-section-heading">
                  <h2 id="activity-title">Service activity</h2>
                  <p>Average wait counts served entries only.</p>
                </div>
                <div className="table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Service</th>
                        <th scope="col">Participation</th>
                        <th scope="col">Waiting</th>
                        <th scope="col">Served</th>
                        <th scope="col">Left</th>
                        <th scope="col">Removed</th>
                        <th scope="col">Avg. wait</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.serviceActivity.map((activity) => (
                        <tr key={activity.serviceId}>
                          <td className="service-name-cell"><strong>{serviceName(activity.serviceId)}</strong></td>
                          <td>{activity.participationCount}</td>
                          <td>{activity.waitingCount}</td>
                          <td>{activity.servedCount}</td>
                          <td>{activity.leftCount}</td>
                          <td>{activity.removedCount}</td>
                          <td>{formatMinutes(activity.averageWaitMinutes)}</td>
                        </tr>
                      ))}
                      {reportData.serviceActivity.length === 0 && (
                        <tr><td className="table-empty" colSpan="3">No services match these filters.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="report-section" aria-labelledby="details-title">
                <div className="admin-section-heading">
                  <h2 id="details-title">Service details</h2>
                  <p>Current settings for the services in this report.</p>
                </div>
                <div className="table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Service</th>
                        <th scope="col">Duration</th>
                        <th scope="col">Priority</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.services.map((detail) => (
                        <tr key={detail.id}>
                          <td className="service-name-cell">
                            <strong>{detail.name}</strong>
                            <span>{detail.description}</span>
                          </td>
                          <td>{formatMinutes(detail.duration)}</td>
                          <td>{detail.priority}</td>
                        </tr>
                      ))}
                      {reportData.services.length === 0 && (
                        <tr><td className="table-empty" colSpan="3">No services match these filters.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="report-section" aria-labelledby="participation-title">
                <div className="admin-section-heading">
                  <h2 id="participation-title">Participation history</h2>
                  <p>Every queue entry in this report, newest first.</p>
                </div>
                <div className="table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Customer</th>
                        <th scope="col">Service</th>
                        <th scope="col">Joined at</th>
                        <th scope="col">Ended at</th>
                        <th scope="col">Wait</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.participation.map((detail) => (
                        <tr key={detail.entryId}>
                          <td className="service-name-cell">
                            <strong>{detail.fullName || detail.email}</strong>
                            {detail.fullName && <span>{detail.email}</span>}
                          </td>
                          <td>{detail.serviceName}</td>
                          <td className="report-time">{formatDateTime(detail.joinedAt)}</td>
                          <td className="report-time">{formatDateTime(detail.endedAt)}</td>
                          <td>{formatMinutes(detail.waitMinutes)}</td>
                          <td>
                            <span className={`report-status is-${detail.status}`}>
                              {STATUS_LABELS[detail.status] ?? detail.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {reportData.participation.length === 0 && (
                        <tr><td className="table-empty" colSpan="6">No queue entries match these filters.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : (
            !loading && (
              <p className="report-placeholder">Choose filters and select Generate report to see results.</p>
            )
          )}
        </div>
      </main>
    </>
  );
}

export default Reports;
