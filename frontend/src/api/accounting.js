import { api, getData } from "./client.js";

export const getRentalAccounts = ({ includeSensitive = false } = {}) => getData(api.get(
  "/accounting/rentals",
  { params: includeSensitive ? { includeSensitive: "true" } : undefined }
));
export const createRentalAccount = (values) => getData(api.post("/accounting/rentals", values));
export const returnRentalAccount = (id) => getData(api.patch(`/accounting/rentals/${id}/return`));
export const recordCollectionPayment = (id, values) => getData(api.post(`/accounting/rentals/${id}/payments`, values));
