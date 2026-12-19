import api from "../../utils/axios";

export const logOut = async () => {
  await api.post("/auth/logout");
};