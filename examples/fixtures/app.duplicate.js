// Synthetic frontend bundle fixture for JSLeak Hunter testing.
const API_BASE = "https://api.example.test/v1";

export async function fetchUserProfile(userId) {
  const response = await fetch(`${API_BASE}/users/${userId}/profile`);
  return response.json();
}

export function submitOrder(payload) {
  return axios.post("/api/v2/orders/checkout", payload);
}

export function legacyPing() {
  const xhr = new XMLHttpRequest();
  xhr.open("GET", "/internal/healthz");
  xhr.send();
}

//# sourceMappingURL=app.bundle.js.map
