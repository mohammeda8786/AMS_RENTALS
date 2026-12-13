import { api, getData } from "./client.js";

export const getUsers = () => getData(api.get("/users"));
export const issueCollectorCredential = (values) => getData(
  api.post("/auth/credentials", { action: "activate", role: "collector", ...values })
);
export const updateUserStatus = (id, active) => getData(
  api.patch(`/users/${id}/status`, { active })
);
export const updateUserMenuAccess = (id, menus) => getData(
  api.patch(`/users/${id}/menu-access`, { menus })
);
