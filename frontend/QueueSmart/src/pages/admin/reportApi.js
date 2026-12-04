const API = "http://localhost:3000/api/reports";

//convert an object to a query string for the API request
function toQuery({ serviceId, from, to }) {
    //URLSearchParams is a built-in JavaScript interface designed for constructing and manipulating URL query parameters.
    const params = new URLSearchParams();
    // conditionally add parameters to the query string if they are provided
    if (serviceId) params.set("serviceId", serviceId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    //convert parameters to a string and return it
    return params.toString();
}

export async function fetchReport(filters) {
  const response = await fetch(`${API}?${toQuery(filters)}`, { credentials: "include" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Could not load the report");
    error.fields = data.fields; // per-field messages for 400s
    throw error;
  }
  return data.report;
}

export function csvUrl(filters) {
  return `${API}/export.csv?${toQuery(filters)}`;
}