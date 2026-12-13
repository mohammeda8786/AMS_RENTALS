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
