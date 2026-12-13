import mongoose from "mongoose";
import { env } from "../src/config/env.js";
import { Business } from "../src/models/Business.js";
import { Cart } from "../src/models/Cart.js";
import { Customer } from "../src/models/Customer.js";
import { Payment } from "../src/models/Payment.js";
import { Rental } from "../src/models/Rental.js";
import { User } from "../src/models/User.js";

if (!env.demoMode || env.authEnabled) {
  throw new Error("Demo sample data can only be seeded when DEMO_MODE=true and AUTH_ENABLED=false.");
}

const created = {
  users: [],
  carts: [],
  customers: [],
  rentals: [],
  payments: [],
};

const daysAgo = (days) => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(12, 0, 0, 0);
  return date;
};

async function rollbackCreatedRecords() {
  const removals = [
    [Payment, created.payments],
    [Rental, created.rentals],
    [Customer, created.customers],
    [Cart, created.carts],
    [User, created.users],
  ];
  for (const [model, documents] of removals) {
    if (documents.length) {
      await model.deleteMany({ _id: { $in: documents.map((document) => document._id) } });
    }
  }
}

await mongoose.connect(env.mongoUri);
try {
  const owner = await User.findOne({ email: "demo-owner@vandiren.local", role: "owner" }).populate("business");
  if (!owner?.business || !await Business.exists({ _id: owner.business._id, owner: owner._id })) {
    throw new Error("The demo owner and business must be initialized before seeding sample records.");
  }

  const business = owner.business._id;
  const [cartCount, customerCount, rentalCount, paymentCount, collectorCount] = await Promise.all([
    Cart.countDocuments({ business }),
    Customer.countDocuments({ business }),
    Rental.countDocuments({ business }),
    Payment.countDocuments({ business }),
    User.countDocuments({ business, role: "collector" }),
  ]);
  if (cartCount + customerCount + rentalCount + paymentCount + collectorCount > 0) {
    console.log("Demo business already contains records; sample seeding skipped to avoid duplicates.");
  } else {
    try {
      const collectors = await User.create([
        {
          name: "Demo Collector East",
          role: "collector",
          business,
          permissions: [],
          active: true,
        },
        {
          name: "Demo Collector West",
          role: "collector",
          business,
          permissions: [],
          active: true,
        },
      ]);
      created.users.push(...collectors);

      const carts = await Cart.create([
        {
          name: "Green Street Chai Cart",
          type: "normal",
          description: "Compact cart for tea and quick snacks",
          dailyRate: 350,
          advance: 1000,
          status: "rented",
          business,
        },
        {
          name: "Glass Top Snacks Cart",
          type: "normal-with-glass",
          description: "Display cart for packaged snacks",
          dailyRate: 450,
          advance: 1500,
          status: "rented",
          business,
        },
        {
          name: "Evening Tiffin Cart",
          type: "normal-with-glass",
          description: "Room for a stove and evening service",
          dailyRate: 500,
          advance: 1800,
          status: "available",
          business,
        },
        {
          name: "Market Corner Cart",
          type: "normal-with-glass",
          description: "Extra storage for a market stall",
          dailyRate: 300,
          advance: 800,
          status: "available",
          business,
        },
        {
          name: "Festival Demo Cart",
          type: "normal",
          description: "Temporarily unavailable for a routine check",
          dailyRate: 400,
          advance: 1200,
          status: "maintenance",
          business,
        },
      ]);
      created.carts.push(...carts);

      const customers = await Customer.create([
        {
          name: "Malar Foods",
          phone: "0000000001",
          address: "East Market, demo address",
          language: "ta",
          assignedCollector: collectors[0]._id,
          business,
        },
        {
          name: "Kannan Snacks",
          phone: "0000000002",
          address: "Green Street, demo address",
          language: "en",
          assignedCollector: collectors[0]._id,
          business,
        },
        {
          name: "Meena Tiffin Corner",
          phone: "0000000003",
          address: "Bus Stand Road, demo address",
          language: "ta",
          assignedCollector: collectors[1]._id,
          business,
        },
        {
          name: "Selvam Traders",
          phone: "0000000004",
          address: "Market Lane, demo address",
          language: "en",
          assignedCollector: collectors[1]._id,
          business,
        },
        {
          name: "Anbu Refreshments",
          phone: "0000000005",
          address: "West Park, demo address",
          language: "ta",
          business,
        },
      ]);
      created.customers.push(...customers);

      const rentals = await Rental.create([
        {
          cart: carts[0]._id,
          customer: customers[0]._id,
          dailyRate: carts[0].dailyRate,
          advancePaid: 0,
          startDate: daysAgo(8),
          status: "active",
          business,
        },
        {
          cart: carts[1]._id,
          customer: customers[2]._id,
          dailyRate: carts[1].dailyRate,
          advancePaid: 0,
          startDate: daysAgo(4),
          status: "active",
          business,
        },
        {
          cart: carts[2]._id,
          customer: customers[1]._id,
          dailyRate: 500,
          advancePaid: 0,
          startDate: daysAgo(45),
          status: "closed",
          business,
        },
      ]);
      created.rentals.push(...rentals);

      const payments = await Payment.create([
        {
          rental: rentals[0]._id,
          amount: 700,
          method: "cash",
          receivedBy: owner._id,
          paidAt: daysAgo(5),
          business,
        },
        {
          rental: rentals[0]._id,
          amount: 700,
          method: "upi",
          receivedBy: owner._id,
          paidAt: daysAgo(1),
          business,
        },
        {
          rental: rentals[1]._id,
          amount: 900,
          method: "cash",
          receivedBy: collectors[1]._id,
          paidAt: daysAgo(1),
          business,
        },
        {
          rental: rentals[2]._id,
          amount: 13800,
          method: "bank",
          receivedBy: owner._id,
          paidAt: daysAgo(20),
          business,
        },
      ]);
      created.payments.push(...payments);

      console.log("Demo sample data seeded: 5 carts, 5 customers, 2 collectors, 3 rentals, and 4 payments.");
    } catch (error) {
      try {
        await rollbackCreatedRecords();
      } catch (rollbackError) {
        console.error("Failed to fully clean up partial demo seed data:", rollbackError);
      }
      throw error;
    }
  }
} finally {
  await mongoose.disconnect();
}
