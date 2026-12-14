import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.PROD
    ? "/api/v1"
    : import.meta.env.VITE_API_URL || "/api/v1",
  timeout: 15_000,
  withCredentials: true,
});

export const getData = (promise) => promise.then((response) => response.data.data);
