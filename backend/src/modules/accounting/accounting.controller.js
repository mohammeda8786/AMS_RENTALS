import {
  createRentalAccountInput,
  recordCollectionPaymentInput,
  rentalAccountIdInput,
} from "./accounting.validation.js";
import {
  createRentalAccount,
  listRentalAccounts,
  markRentalReturned,
  recordCollectionPayment,
} from "./accounting.service.js";

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });
const businessId = (user) => {
  const business = user.business?._id ?? user.business;
  if (!business) throw Object.assign(new Error("Owner business is not configured"), { status: 403 });
  return business;
};

export async function getRentalAccounts(req, res) {
  const rentals = await listRentalAccounts(businessId(req.user), {
    includeSensitive: req.user.role === "owner" && req.query.includeSensitive === "true",
  });
  res.json({ success: true, data: rentals });
}

export async function postRentalAccount(req, res) {
  const parsed = createRentalAccountInput.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid rental details");
  const rental = await createRentalAccount(parsed.data, businessId(req.user));
  res.status(201).json({ success: true, data: rental });
}

export async function postCollectionPayment(req, res) {
  const id = rentalAccountIdInput.safeParse(req.params.id);
  if (!id.success) throw badRequest("Invalid rental ID");
  const parsed = recordCollectionPaymentInput.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Enter a valid payment amount");
  const rental = await recordCollectionPayment({
    rentalId: id.data,
    ...parsed.data,
    business: businessId(req.user),
    recordedBy: req.user._id,
  });
  res.status(201).json({ success: true, data: rental, message: "Payment recorded" });
}

export async function patchRentalReturned(req, res) {
  const id = rentalAccountIdInput.safeParse(req.params.id);
  if (!id.success) throw badRequest("Invalid rental ID");
  const rental = await markRentalReturned(id.data, businessId(req.user));
  res.json({ success: true, data: rental });
}
