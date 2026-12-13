import { Router } from "express";
import { requireAuth, allowRoles, requireMenuAccess } from "../../common/middleware/auth.middleware.js";
import {
  getRentalAccounts,
  patchRentalReturned,
  postCollectionPayment,
  postRentalAccount,
} from "./accounting.controller.js";

const router = Router();

router.use(requireAuth);
router.get("/rentals", allowRoles("owner", "collector"), requireMenuAccess("rent-collector"), getRentalAccounts);
router.post("/rentals", allowRoles("owner"), postRentalAccount);
router.post("/rentals/:id/payments", allowRoles("owner", "collector"), requireMenuAccess("rent-collector"), postCollectionPayment);
router.patch("/rentals/:id/return", allowRoles("owner"), patchRentalReturned);

export default router;
