import api from "../../../lib/api/client.js";

export async function getOnlineSetting() {
  const response = await api.get("/owner/settings/online");

  // Bentuk: { online_percentage }
  return response.data.data;
}

export async function updateOnlineSetting(data) {
  const response = await api.put("/owner/settings/online", data);

  return response.data.data;
}
