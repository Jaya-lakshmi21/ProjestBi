const BASE_URL = "http://ec2-13-200-9-175.ap-south-1.compute.amazonaws.com:8080";

export async function apiClient(path, options = {}) {
  const token = localStorage.getItem("token");

  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const config = {
    method: options.method || "GET",
    headers,
  };

  if (options.body) {
    config.body = JSON.stringify(options.body);
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, config);

    // If token is invalid or expired
    if (res.status === 401 || res.status === 403) {
      console.warn("Unauthorized / Token expired");
      // Optional: redirect to login
    }

    const data = await res.json();
    return data;
  } catch (err) {
    console.error("API Error:", err);
    throw err;
  }
}
