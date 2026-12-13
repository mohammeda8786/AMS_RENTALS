import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { allowRoles, requireAuth, requireMenuAccess } from "../common/middleware/auth.middleware.js";
import { getMenuAccess, MENU_ACCESS_BY_ROLE } from "../common/utils/menu-access.js";
import { Cart } from "../models/Cart.js";
import { Customer } from "../models/Customer.js";
import { Payment } from "../models/Payment.js";
import { Rental } from "../models/Rental.js";
import { User } from "../models/User.js";
import { getRentDue } from "../common/utils/rent.util.js";
import authRouter from "../modules/auth/auth.routes.js";
import accountingRouter from "../modules/accounting/accounting.routes.js";

const router = Router();
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid record ID");
const cartInput = z.object({
  name: z.string().trim().min(2).max(100),
  type: z.enum(["normal", "normal-with-glass"]),
  description: z.string().trim().max(500).optional(),
  dailyRate: z.coerce.number().min(0),
  advance: z.coerce.number().min(0),
  status: z.enum(["available", "rented", "maintenance"]).optional(),
});
const customerInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).or(z.literal("")).optional(),
  phone: z.string().trim().min(8).max(20),
  address: z.string().trim().max(300).optional(),
  language: z.enum(["en", "ta"]).optional(),
  assignedCollector: z.union([objectId, z.literal("")]).optional(),
});
const collectorInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).or(z.literal("")).optional(),
  phone: z.string().trim().min(8).max(20).or(z.literal("")).optional(),
});

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });
const isAssigned = (customer, userId) => String(customer?.assignedCollector ?? "") === String(userId);
const businessScope = (user) => user.business ? { business: user.business } : {};
const requireCollectorMenu = (req, res, next) => (
  req.user.role === "collector"
    ? requireMenuAccess("rent-collector")(req, res, next)
    : next()
);

router.get("/public/settings", (_req, res) => {
  res.json({
    success: true,
    data: { contactEmail: env.contactEmail, contactPhone: env.contactPhone },
  });
});

if (env.authEnabled) router.use("/auth", authRouter);
router.use("/accounting", accountingRouter);

router.get("/carts", requireAuth, allowRoles("owner"), async (req, res) => {
  const query = req.user.business ? businessScope(req.user) : { _id: null };
  const carts = await Cart.find(query).sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: carts });
});

router.get("/users", requireAuth, allowRoles("owner"), async (req, res) => {
  const role = req.query.role;
  if (role && !["owner", "collector", "customer"].includes(role)) throw badRequest("Invalid user role");
  const users = await User.find({
    ...(role ? { role } : { role: { $in: ["owner", "collector", "customer"] } }),
    ...businessScope(req.user),
  })
    .select("+passwordHash name email phone role active customerId menuAccess")
    .sort({ name: 1 })
    .lean();
  res.json({
    success: true,
    data: users.map(({ passwordHash, ...user }) => ({
      ...user,
      hasPassword: Boolean(passwordHash),
      menuAccess: getMenuAccess(user),
    })),
  });
});

router.patch("/users/:id/menu-access", requireAuth, allowRoles("owner"), async (req, res) => {
  if (!objectId.safeParse(req.params.id).success) throw badRequest("Invalid user ID");
  const parsed = z.object({
    menus: z.array(z.enum(["rent-collector", "catalogue"]))
      .max(2)
      .refine((menus) => new Set(menus).size === menus.length, "A menu can only be assigned once"),
  }).safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid menu assignment");

  const businessId = req.user.business?._id ?? req.user.business;
  if (!businessId) {
    throw Object.assign(new Error("Owner account is not associated with a business"), { status: 403 });
  }
  const user = await User.findOne({
    _id: req.params.id,
    role: { $in: ["collector", "customer"] },
    business: businessId,
  }).select("role");
  if (!user) return res.status(404).json({ success: false, message: "Business account not found" });
  if (parsed.data.menus.some((menu) => !MENU_ACCESS_BY_ROLE[user.role].includes(menu))) {
    throw badRequest(`That menu cannot be assigned to a ${user.role} account`);
  }

  const updatedUser = await User.findOneAndUpdate(
    { _id: req.params.id, role: user.role, business: businessId },
    { $set: { menuAccess: parsed.data.menus }, $inc: { sessionVersion: 1 } },
    { returnDocument: "after", runValidators: true }
  )
    .select("name email phone role active customerId menuAccess")
    .lean();
  if (!updatedUser) return res.status(404).json({ success: false, message: "Business account not found" });
  res.json({ success: true, data: updatedUser, message: "Menu access updated; the account must sign in again." });
});

router.patch("/users/:id/status", requireAuth, allowRoles("owner"), async (req, res) => {
  if (!objectId.safeParse(req.params.id).success) throw badRequest("Invalid user ID");
  const parsed = z.object({ active: z.boolean() }).safeParse(req.body);
  if (!parsed.success) throw badRequest("Account status must be enabled or disabled");
  const businessId = req.user.business?._id ?? req.user.business;
  if (!businessId) {
    throw Object.assign(new Error("Owner account is not associated with a business"), { status: 403 });
  }

  const user = await User.findOneAndUpdate(
    {
      _id: req.params.id,
      role: { $in: ["collector", "customer"] },
      business: businessId,
    },
    { $set: { active: parsed.data.active }, $inc: { sessionVersion: 1 } },
    { returnDocument: "after", runValidators: true }
  )
    .select("name email phone role active customerId")
    .lean();
  if (!user) return res.status(404).json({ success: false, message: "Business account not found" });
  res.json({ success: true, data: user });
});

if (env.demoMode) {
  router.post("/users", requireAuth, allowRoles("owner"), async (req, res) => {
    const parsed = collectorInput.safeParse(req.body);
    if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid collector details");
    const values = { ...parsed.data };
    if (!values.email) delete values.email;
    if (!values.phone) delete values.phone;
    const duplicateFields = ["email", "phone"]
      .filter((field) => values[field])
      .map((field) => ({ [field]: values[field] }));
    if (duplicateFields.length && await User.exists({ $or: duplicateFields })) {
      throw Object.assign(new Error("A user already has these contact details"), { status: 409 });
    }

    const collector = await User.create({
      ...values,
      role: "collector",
      business: req.user.business,
      permissions: [],
      active: true,
    });
    res.status(201).json({
      success: true,
      data: {
        _id: collector._id,
        name: collector.name,
        email: collector.email,
        phone: collector.phone,
        role: collector.role,
        active: collector.active,
      },
    });
  });
}

router.post("/carts", requireAuth, allowRoles("owner"), async (req, res) => {
  const parsed = cartInput.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid cart details");
  if (parsed.data.status === "rented") throw badRequest("Carts can only be marked as rented by starting a rental");
  const cart = await Cart.create({ ...parsed.data, business: req.user.business || null });
  res.status(201).json({ success: true, data: cart });
});

router.patch("/carts/:id", requireAuth, allowRoles("owner"), async (req, res) => {
  if (!objectId.safeParse(req.params.id).success) throw badRequest("Invalid cart ID");
  const parsed = cartInput.partial().safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid cart details");
  const existing = await Cart.findOne({ _id: req.params.id, ...businessScope(req.user) });
  if (!existing) return res.status(404).json({ success: false, message: "Cart not found" });
  const activeRental = await Rental.exists({ cart: req.params.id, status: "active" });
  if (activeRental && parsed.data.status && parsed.data.status !== "rented") {
    throw Object.assign(new Error("Close the active rental before changing cart availability"), { status: 409 });
  }
  if (!activeRental && parsed.data.status === "rented") throw badRequest("Carts can only be marked as rented by starting a rental");
  const cart = await Cart.findOneAndUpdate(
    { _id: req.params.id, ...businessScope(req.user) },
    parsed.data,
    { returnDocument: "after", runValidators: true }
  );
  if (!cart) return res.status(404).json({ success: false, message: "Cart not found" });
  res.json({ success: true, data: cart });
});

router.delete("/carts/:id", requireAuth, allowRoles("owner"), async (req, res) => {
  if (!objectId.safeParse(req.params.id).success) throw badRequest("Invalid cart ID");
  if (await Rental.exists({ cart: req.params.id, ...businessScope(req.user) })) {
    throw Object.assign(new Error("Carts with rental history can't be removed"), { status: 409 });
  }
  const cart = await Cart.findOneAndDelete({ _id: req.params.id, ...businessScope(req.user) });
  if (!cart) return res.status(404).json({ success: false, message: "Cart not found" });
  res.json({ success: true, message: "Cart removed" });
});

router.get("/customers", requireAuth, requireCollectorMenu, async (req, res) => {
  const query = req.user.role === "collector"
    ? { assignedCollector: req.user._id, ...businessScope(req.user) }
    : req.user.role === "customer"
      ? { _id: req.user.customerId, ...businessScope(req.user) }
      : businessScope(req.user);
  const customers = await Customer.find(query).populate("assignedCollector", "name phone").sort({ name: 1 }).lean();
  res.json({ success: true, data: customers });
});

router.post("/customers", requireAuth, allowRoles("owner"), async (req, res) => {
  const parsed = customerInput.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid customer details");
  const values = { ...parsed.data };
  if (!values.assignedCollector) delete values.assignedCollector;
  if (values.assignedCollector && !(await User.exists({
    _id: values.assignedCollector,
    role: "collector",
    active: true,
    business: req.user.business,
  }))) {
    throw badRequest("Choose an active collector");
  }
  const customer = await Customer.create({ ...values, business: req.user.business || null });
  res.status(201).json({ success: true, data: customer });
});

router.patch("/customers/:id", requireAuth, allowRoles("owner"), async (req, res) => {
  if (!objectId.safeParse(req.params.id).success) throw badRequest("Invalid customer ID");
  const parsed = customerInput.partial().safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid customer details");
  const values = { ...parsed.data };
  if (values.assignedCollector === "") values.assignedCollector = null;
  const account = await User.findOne({
    customerId: req.params.id,
    role: "customer",
    ...businessScope(req.user),
  });
  if (account && values.phone && values.phone !== account.phone) {
    throw Object.assign(new Error("A customer with portal access can't change their phone number here"), { status: 409 });
  }
  if (values.assignedCollector && !(await User.exists({
    _id: values.assignedCollector,
    role: "collector",
    active: true,
    business: req.user.business,
  }))) {
    throw badRequest("Choose an active collector");
  }
  const customer = await Customer.findOneAndUpdate(
    { _id: req.params.id, ...businessScope(req.user) },
    values,
    { returnDocument: "after", runValidators: true }
  );
  if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });
  res.json({ success: true, data: customer });
});

router.delete("/customers/:id", requireAuth, allowRoles("owner"), async (req, res) => {
  if (!objectId.safeParse(req.params.id).success) throw badRequest("Invalid customer ID");
  if (await Rental.exists({ customer: req.params.id, ...businessScope(req.user) })) {
    throw Object.assign(new Error("Customers with rental history can't be removed"), { status: 409 });
  }
  const customer = await Customer.findOneAndDelete({ _id: req.params.id, ...businessScope(req.user) });
  if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });
  await User.deleteMany({ customerId: customer._id, ...businessScope(req.user) });
  res.json({ success: true, message: "Customer removed" });
});

router.get("/rentals", requireAuth, requireCollectorMenu, async (req, res) => {
  let query = businessScope(req.user);
  if (req.user.role === "customer") query.customer = req.user.customerId;
  if (req.user.role === "collector") {
    const assigned = await Customer.find({ assignedCollector: req.user._id, ...businessScope(req.user) }).distinct("_id");
    query.customer = { $in: assigned };
  }
  const rentals = await Rental.find(query).populate("cart").populate("customer").sort({ createdAt: -1 }).lean();
  const rentalIds = rentals.map((rental) => rental._id);
  const payments = await Payment.aggregate([
    { $match: { rental: { $in: rentalIds } } },
    { $group: { _id: "$rental", total: { $sum: "$amount" } } },
  ]);
  const paidByRental = new Map(payments.map((payment) => [String(payment._id), payment.total]));
  res.json({
    success: true,
    data: rentals.map((rental) => ({
      ...rental,
      paid: paidByRental.get(String(rental._id)) ?? 0,
      outstanding: rental.status === "active" ? getRentDue(rental, paidByRental.get(String(rental._id)) ?? 0) : 0,
    })),
  });
});

router.post("/rentals", requireAuth, allowRoles("owner"), async (req, res) => {
  const parsed = z.object({
    cart: objectId,
    customer: objectId,
    advancePaid: z.coerce.number().min(0).optional(),
  }).safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Invalid rental details");
  const customer = await Customer.findOne({ _id: parsed.data.customer, ...businessScope(req.user) });
  if (!customer) throw Object.assign(new Error("Select an existing customer"), { status: 404 });
  const cart = await Cart.findOneAndUpdate(
    { _id: parsed.data.cart, status: "available", ...businessScope(req.user) },
    { status: "rented" },
    { returnDocument: "after" }
  );
  if (!cart) throw Object.assign(new Error("This cart is no longer available"), { status: 409 });
  let rental;
  try {
    rental = await Rental.create({
      cart: cart._id,
      customer: customer._id,
      dailyRate: cart.dailyRate,
      advancePaid: parsed.data.advancePaid ?? cart.advance,
      business: req.user.business || null,
    });
  } catch (error) {
    await Cart.findOneAndUpdate({ _id: cart._id, status: "rented" }, { status: "available" });
    throw error;
  }
  await rental.populate(["cart", "customer"]);
  res.status(201).json({ success: true, data: rental });
});

router.patch("/rentals/:id/close", requireAuth, allowRoles("owner"), async (req, res) => {
  if (!objectId.safeParse(req.params.id).success) throw badRequest("Invalid rental ID");
  const rental = await Rental.findOne({ _id: req.params.id, status: "active", ...businessScope(req.user) });
  if (!rental) return res.status(404).json({ success: false, message: "Active rental not found" });
  const [{ total = 0 } = {}] = await Payment.aggregate([
    { $match: { rental: rental._id } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  if (getRentDue(rental, total) > 0) {
    throw Object.assign(new Error("Collect the outstanding rent before closing this rental"), { status: 409 });
  }
  rental.status = "closed";
  await rental.save();
  await Cart.findOneAndUpdate(
    { _id: rental.cart, ...businessScope(req.user) },
    { status: "available" }
  );
  res.json({ success: true, data: rental });
});

router.get("/payments", requireAuth, requireCollectorMenu, async (req, res) => {
  let rentalQuery = businessScope(req.user);
  if (req.user.role === "customer") rentalQuery.customer = req.user.customerId;
  if (req.user.role === "collector") {
    const assigned = await Customer.find({ assignedCollector: req.user._id, ...businessScope(req.user) }).distinct("_id");
    rentalQuery.customer = { $in: assigned };
  }
  const rentals = await Rental.find(rentalQuery).distinct("_id");
  const payments = await Payment.find({ rental: { $in: rentals } })
    .populate({ path: "rental", populate: [{ path: "cart" }, { path: "customer" }] })
    .populate("receivedBy", "name")
    .sort({ paidAt: -1 })
    .limit(50)
    .lean();
  res.json({ success: true, data: payments });
});

router.post("/payments", requireAuth, allowRoles("owner", "collector"), requireCollectorMenu, async (req, res) => {
  const parsed = z.object({
    rental: objectId,
    amount: z.coerce.number().positive(),
    method: z.enum(["cash", "upi", "bank"]).default("cash"),
  }).safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? "Enter a valid payment amount");
  const rental = await Rental.findOne({
    _id: parsed.data.rental,
    status: "active",
    ...businessScope(req.user),
  }).populate("customer");
  if (!rental) throw Object.assign(new Error("Active rental not found"), { status: 404 });
  if (req.user.role === "collector" && !isAssigned(rental.customer, req.user._id)) {
    return res.status(403).json({ success: false, message: "This customer isn't assigned to you" });
  }
  const [{ total = 0 } = {}] = await Payment.aggregate([
    { $match: { rental: rental._id } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const outstanding = getRentDue(rental, total);
  if (parsed.data.amount > outstanding) {
    throw badRequest(`Payment exceeds the outstanding rent of ₹${outstanding}`);
  }
  const payment = await Payment.create({
    ...parsed.data,
    receivedBy: req.user._id,
    business: req.user.business || null,
  });
  res.status(201).json({ success: true, data: payment, message: "Payment recorded" });
});

router.get("/dashboard/summary", requireAuth, allowRoles("owner"), async (req, res) => {
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const [carts, rentals, recentPayments, revenueRows] = await Promise.all([
    Cart.find(businessScope(req.user)).lean(),
    Rental.find({ status: "active", ...businessScope(req.user) }).populate("customer", "name phone").populate("cart", "name").lean(),
    Payment.find(businessScope(req.user)).populate({ path: "rental", populate: [{ path: "customer", select: "name" }, { path: "cart", select: "name" }] })
      .populate("receivedBy", "name").sort({ paidAt: -1 }).limit(6).lean(),
    Payment.aggregate([
      { $match: { paidAt: { $gte: sixMonthsAgo }, ...businessScope(req.user) } },
      { $group: { _id: { year: { $year: "$paidAt" }, month: { $month: "$paidAt" } }, amount: { $sum: "$amount" } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]),
  ]);
  const rentalTotals = await Payment.aggregate([
    { $match: businessScope(req.user) },
    { $group: { _id: "$rental", paid: { $sum: "$amount" } } },
  ]);
  const paidByRental = new Map(rentalTotals.map((row) => [String(row._id), row.paid]));
  const outstandingRent = rentals.reduce(
    (total, rental) => total + getRentDue(rental, paidByRental.get(String(rental._id)) ?? 0, now),
    0
  );
  const currentMonthTotal = await Payment.aggregate([
    { $match: { paidAt: { $gte: new Date(now.getFullYear(), now.getMonth(), 1) }, ...businessScope(req.user) } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  const revenueByMonth = Array.from({ length: 6 }, (_value, index) => {
    const monthDate = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    const row = revenueRows.find((item) => item._id.year === monthDate.getFullYear() && item._id.month === monthDate.getMonth() + 1);
    return { month: monthDate.toLocaleString("en-IN", { month: "short" }), revenue: row?.amount ?? 0 };
  });
  res.json({
    success: true,
    data: {
      totalCarts: carts.length,
      availableCarts: carts.filter((cart) => cart.status === "available").length,
      activeRentals: rentals.length,
      monthlyRevenue: currentMonthTotal[0]?.total ?? 0,
      outstandingRent,
      inventory: ["available", "rented", "maintenance"].map((status) => ({
        status,
        count: carts.filter((cart) => cart.status === status).length,
      })),
      revenueByMonth,
      recentPayments,
      upcomingCollections: rentals
        .map((rental) => ({
          id: rental._id,
          customer: rental.customer?.name ?? "Customer",
          cart: rental.cart?.name ?? "Cart",
          outstanding: getRentDue(rental, paidByRental.get(String(rental._id)) ?? 0, now),
        }))
        .filter((rental) => rental.outstanding > 0)
        .slice(0, 5),
    },
  });
});

export default router;
