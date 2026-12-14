import { User } from "../../models/User.js";
import { Business } from "../../models/Business.js";
import { Customer } from "../../models/Customer.js";
import { phoneVariants } from "../../common/utils/phone.util.js";

export class AuthRepository {
  constructor({ userModel = User, businessModel = Business, customerModel = Customer } = {}) {
    this.User = userModel;
    this.Business = businessModel;
    this.Customer = customerModel;
  }

  findByEmail(email) {
    return this.User.findOne({ email }).select("+passwordHash").populate("business");
  }

  async findByPhone(phone) {
    const users = await this.User.find({ phone: { $in: phoneVariants(phone) } })
      .limit(2)
      .select("+passwordHash")
      .populate("business");
    if (users.length > 1) {
      throw Object.assign(new Error("Multiple accounts use this mobile number; administrative review is required."), {
        status: 409,
        code: "AMBIGUOUS_PHONE",
      });
    }
    return users[0] || null;
  }

  findById(id) {
    return this.User.findById(id).select("+passwordHash").populate("business");
  }

  findByCustomer(customerId, businessId) {
    return this.User.findOne({ customerId, business: businessId, role: "customer" })
      .select("+passwordHash")
      .populate("business");
  }

  async linkCustomerAccount({ userId, customerId, businessId }) {
    const result = await this.User.updateOne(
      { _id: userId, role: "customer", business: null, customerId: null },
      { $set: { business: businessId, customerId }, $inc: { sessionVersion: 1 } }
    );
    return result.modifiedCount === 1;
  }

  countOwners() {
    return this.User.countDocuments({ role: "owner" });
  }

  createOwner({ email, name, businessName, passwordHash }) {
    return this.createWithBusiness({
      user: {
        name,
        email,
        passwordHash,
        role: "owner",
        permissions: [
          "manage:carts",
          "manage:customers",
          "manage:rentals",
          "manage:payments",
          "manage:collectors",
        ],
      },
      businessName,
    });
  }

  async createWithBusiness({ user: userValues, businessName }) {
    const user = await this.User.create(userValues);
    let business;
    try {
      business = await this.Business.create({ name: businessName, owner: user._id });
      user.business = business._id;
      await user.save();
      await user.populate("business");
      return user;
    } catch (error) {
      if (business) await this.Business.deleteOne({ _id: business._id });
      await this.User.deleteOne({ _id: user._id });
      throw error;
    }
  }

  async repairOwnerBusiness({ email, createBusinessName }) {
    const owner = await this.User.findOne({ email, role: "owner" });
    if (!owner) throw new Error("No matching owner account exists.");

    const currentBusinessId = owner.business?._id ?? owner.business;
    if (currentBusinessId) {
      const currentBusiness = await this.Business.findById(currentBusinessId);
      if (!currentBusiness || String(currentBusiness.owner) !== String(owner._id)) {
        throw new Error("The owner's business reference is invalid; refusing to replace it.");
      }
      return { linked: false, created: false };
    }

    const ownedBusinesses = await this.Business.find({ owner: owner._id }).limit(2).lean();
    if (ownedBusinesses.length > 1) {
      throw new Error("Multiple businesses belong to this owner; administrative review is required.");
    }

    let business = ownedBusinesses[0];
    let created = false;
    if (!business) {
      const name = String(createBusinessName || "").trim();
      if (name.length < 2 || name.length > 120) {
        throw new Error("No business owned by this account exists. Confirm the business name and rerun with --create.");
      }
      business = await this.Business.create({ name, owner: owner._id });
      created = true;
    }

    try {
      const result = await this.User.updateOne(
        { _id: owner._id, role: "owner", business: null },
        { $set: { business: business._id }, $inc: { sessionVersion: 1 } }
      );
      if (result.modifiedCount !== 1) {
        throw new Error("The owner account changed during repair; no association was applied.");
      }
    } catch (error) {
      if (created) {
        await this.Business.deleteOne({ _id: business._id, owner: owner._id });
      }
      throw error;
    }

    return { linked: true, created };
  }

  createAccount(values) {
    return this.User.create(values);
  }

  async reserveEmail({ userId, email }) {
    const result = await this.User.updateOne(
      {
        _id: userId,
        passwordHash: { $exists: false },
        $or: [{ email: { $exists: false } }, { email: null }, { email }],
      },
      { $set: { email } }
    );
    return result.matchedCount === 1;
  }

  async setPassword({ userId, email, passwordHash }) {
    const result = await this.User.updateOne(
      { _id: userId, email, passwordHash: { $exists: false } },
      { $set: { passwordHash, active: true }, $inc: { sessionVersion: 1 } }
    );
    return result.modifiedCount === 1;
  }

  async changePassword({ userId, passwordHash, expectedPasswordHash }) {
    const result = await this.User.updateOne(
      {
        _id: userId,
        active: { $ne: false },
        passwordHash: expectedPasswordHash,
      },
      { $set: { passwordHash }, $inc: { sessionVersion: 1 } }
    );
    return result.modifiedCount === 1;
  }

  findCustomer(customerId, businessId) {
    return this.Customer.findOne({ _id: customerId, business: businessId });
  }

  incrementSessionVersion(userId) {
    return this.User.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
  }
}
