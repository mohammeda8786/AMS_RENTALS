import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import { ARGON_OPTIONS } from "../../common/utils/password.util.js";
import { getMenuAccess } from "../../common/utils/menu-access.js";

const GENERIC_LOGIN_ERROR = "Email or password is incorrect.";
const DUMMY_PASSWORD_HASH = await argon2.hash("not-a-real-account-password", ARGON_OPTIONS);
const normalizeEmail = (email) => email.trim().toLowerCase();
const authError = (message, status = 401) => Object.assign(new Error(message), { status });
const userId = (user) => String(user._id ?? user.id);
const publicUser = (user) => ({
  id: userId(user),
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  businessId: user.business?._id?.toString?.() || user.business?.toString?.() || null,
  permissions: user.permissions || [],
  menuAccess: getMenuAccess(user),
});

export class AuthService {
  constructor({
    userRepository,
    attemptRepository,
    recoveryService,
    jwtSecret,
    jwtExpiresIn = "1h",
    jwtExpiresMs = 3_600_000,
    maxAttempts = 5,
    lockoutMinutes = 15,
    hasher = argon2,
    clock = () => new Date(),
  }) {
    this.userRepository = userRepository;
    this.attemptRepository = attemptRepository;
    this.recoveryService = recoveryService;
    this.jwtSecret = jwtSecret;
    this.jwtExpiresIn = jwtExpiresIn;
    this.jwtExpiresMs = jwtExpiresMs;
    this.maxAttempts = maxAttempts;
    this.lockoutMs = lockoutMinutes * 60_000;
    this.hasher = hasher;
    this.clock = clock;
  }

  async issueSession(user) {
    const csrfToken = randomBytes(32).toString("hex");
    const token = jwt.sign(
      {
        sub: userId(user),
        tokenType: "session",
        ver: user.sessionVersion ?? 0,
        csrf: csrfToken,
      },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn }
    );
    return { token, csrfToken, user: publicUser(user) };
  }

  async isLocked(email) {
    const attempt = await this.attemptRepository.findByEmail(email);
    return Boolean(attempt?.lockedUntil && new Date(attempt.lockedUntil) > this.clock());
  }

  recordFailure(email) {
    return this.attemptRepository.recordFailure({
      email,
      now: this.clock(),
      maxAttempts: this.maxAttempts,
      lockoutMs: this.lockoutMs,
    });
  }

  async login(email, password) {
    email = normalizeEmail(email);
    const locked = await this.isLocked(email);
    const user = locked ? null : await this.userRepository.findByEmail(email);
    const matches = await this.hasher.verify(user?.passwordHash || DUMMY_PASSWORD_HASH, password);

    if (locked || !user || !user.active || !user.passwordHash || !matches) {
      if (!locked) await this.recordFailure(email);
      throw authError(GENERIC_LOGIN_ERROR);
    }

    await this.attemptRepository.clear(email);
    return this.issueSession(user);
  }

  async registerCustomer({ name, email, password }) {
    email = normalizeEmail(email);
    if (await this.userRepository.findByEmail(email)) {
      throw authError("An account already exists for this email address.", 409);
    }
    const passwordHash = await this.hasher.hash(password, ARGON_OPTIONS);
    const user = await this.userRepository.createAccount({
      name,
      email,
      passwordHash,
      role: "customer",
      business: null,
      customerId: null,
      active: true,
    });
    return this.issueSession(user);
  }

  async registerOwner({ setupCredential, email, name, businessName, password }) {
    email = normalizeEmail(email);
    if (await this.userRepository.countOwners()) {
      throw authError("Owner setup has already been completed.", 409);
    }
    if (await this.userRepository.findByEmail(email)) {
      throw authError("An account already exists for this email address.", 409);
    }
    const passwordHash = await this.hasher.hash(password, ARGON_OPTIONS);
    const setup = await this.recoveryService.consume({
      credential: setupCredential,
      types: ["email_owner_setup"],
    });
    if (!setup) throw authError("The owner setup credential is invalid, expired, or already used.");

    const user = await this.userRepository.createOwner({ email, name, businessName, passwordHash });
    return this.issueSession(user);
  }

  async activate({ credential, email, password }) {
    email = normalizeEmail(email);
    const candidate = await this.recoveryService.findValid({
      credential,
      types: ["email_activation", "email_migration"],
    });
    if (!candidate?.user || (candidate.email && normalizeEmail(candidate.email) !== email)) {
      throw authError("The activation credential is invalid, expired, or already used.");
    }

    const existing = await this.userRepository.findByEmail(email);
    if (existing && userId(existing) !== String(candidate.user)) {
      throw authError("An account already exists for this email address.", 409);
    }
    const reserved = await this.userRepository.reserveEmail({ userId: candidate.user, email });
    if (!reserved) throw authError("This account cannot be activated with that credential.", 409);

    const passwordHash = await this.hasher.hash(password, ARGON_OPTIONS);
    const record = await this.recoveryService.consume({
      credential,
      types: ["email_activation", "email_migration"],
    });
    if (!record?.user || String(record.user) !== String(candidate.user)) {
      throw authError("The activation credential is invalid, expired, or already used.");
    }

    const updated = await this.userRepository.setPassword({
      userId: candidate.user,
      email,
      passwordHash,
    });
    if (!updated) throw authError("This account has already been activated.", 409);
    const user = await this.userRepository.findById(candidate.user);
    return this.issueSession(user);
  }

  async changePassword({ user, currentPassword, password }) {
    const email = normalizeEmail(user.email);
    if (await this.isLocked(email)) throw authError(GENERIC_LOGIN_ERROR);
    const account = await this.userRepository.findById(userId(user));
    const matches = account?.passwordHash
      ? await this.hasher.verify(account.passwordHash, currentPassword)
      : false;
    if (!matches) {
      await this.recordFailure(email);
      throw authError(GENERIC_LOGIN_ERROR);
    }
    const passwordHash = await this.hasher.hash(password, ARGON_OPTIONS);
    const changed = await this.userRepository.changePassword({
      userId: userId(user),
      passwordHash,
      expectedPasswordHash: account.passwordHash,
    });
    if (!changed) throw authError("The account could not be updated.", 409);
    await this.attemptRepository.clear(email);
  }

  async resetPassword({ credential, password }) {
    const candidate = await this.recoveryService.findValid({
      credential,
      types: ["email_reset", "email_owner_recovery"],
    });
    if (!candidate?.user) throw authError("The reset credential is invalid, expired, or already used.");
    const user = await this.userRepository.findById(candidate.user);
    if (!user || !user.passwordHash
      || (candidate.type === "email_owner_recovery" && user.role !== "owner")
      || (candidate.type === "email_reset" && user.role === "owner")) {
      throw authError("The reset credential is not valid for this account.");
    }
    const passwordHash = await this.hasher.hash(password, ARGON_OPTIONS);
    const record = await this.recoveryService.consume({
      credential,
      types: ["email_reset", "email_owner_recovery"],
    });
    if (!record?.user) throw authError("The reset credential is invalid, expired, or already used.");

    const changed = await this.userRepository.changePassword({
      userId: userId(user),
      passwordHash,
      expectedPasswordHash: user.passwordHash,
    });
    if (!changed) throw authError("The account could not be updated.", 409);
    await this.attemptRepository.clear(user.email);
  }

  async issueCredential({ owner, input }) {
    if (input.action === "activate") {
      let target;
      let email = normalizeEmail(input.email);
      const emailAccount = await this.userRepository.findByEmail(email);

      if (input.role === "customer") {
        const customer = await this.userRepository.findCustomer(input.customerId, owner.business);
        if (!customer) throw authError("Customer not found in this business.", 404);
        const linkedAccount = await this.userRepository.findByCustomer(customer._id, owner.business);
        if (linkedAccount) {
          if (emailAccount && userId(emailAccount) !== userId(linkedAccount)) {
            throw authError("This email is already linked to another account.", 409);
          }
          if (linkedAccount.passwordHash) throw authError("This account already has email access.", 409);
          if (linkedAccount.email && linkedAccount.email !== email) {
            throw authError("This customer already has a different email address.", 409);
          }
          target = linkedAccount;
        } else if (emailAccount) {
          if (emailAccount.role !== "customer" || emailAccount.business || emailAccount.customerId) {
            throw authError("This email is already linked to another account.", 409);
          }
          const linked = await this.userRepository.linkCustomerAccount({
            userId: userId(emailAccount),
            customerId: customer._id,
            businessId: owner.business,
          });
          if (!linked) throw authError("This customer account could not be linked.", 409);
          return { linked: true };
        } else {
          target = await this.userRepository.createAccount({
            name: customer.name,
            email,
            phone: customer.phone,
            role: "customer",
            business: owner.business,
            customerId: customer._id,
            active: true,
          });
        }
      } else {
        if (emailAccount) {
          if (emailAccount.role !== "collector"
            || String(emailAccount.business?._id ?? emailAccount.business) !== String(owner.business?._id ?? owner.business)) {
            throw authError("An account already exists for this email address.", 409);
          }
          target = emailAccount;
        }
        if (input.phone) {
          const phoneAccount = await this.userRepository.findByPhone(input.phone);
          if (phoneAccount) {
            if (phoneAccount.role !== "collector"
              || String(phoneAccount.business?._id ?? phoneAccount.business) !== String(owner.business?._id ?? owner.business)) {
              throw authError("An account already exists for this mobile number.", 409);
            }
            if (phoneAccount.passwordHash) throw authError("This account already has email access.", 409);
            if (phoneAccount.email && phoneAccount.email !== email) {
              throw authError("This collector already has a different email address.", 409);
            }
            target = phoneAccount;
          }
        }
        if (!target) {
          target = await this.userRepository.createAccount({
            name: input.name,
            email,
            phone: input.phone,
            role: "collector",
            business: owner.business,
            active: true,
          });
        }
      }

      if (target?.passwordHash) throw authError("This account already has email access.", 409);
      if (target.email !== email) {
        const reserved = await this.userRepository.reserveEmail({ userId: userId(target), email });
        if (!reserved) throw authError("This account already has email access.", 409);
      }
      return this.recoveryService.issue({
        type: "email_activation",
        email,
        user: userId(target),
        issuedBy: userId(owner),
        expiresInMs: 72 * 60 * 60 * 1000,
      });
    }

    const target = await this.userRepository.findByEmail(normalizeEmail(input.email));
    if (!target || target.role === "owner"
      || String(target.business?._id ?? target.business) !== String(owner.business?._id ?? owner.business)) {
      throw authError("Account not found in this business.", 404);
    }
    if (!target.passwordHash) throw authError("This account needs an activation credential, not a reset.", 409);
    return this.recoveryService.issue({
      type: "email_reset",
      user: userId(target),
      issuedBy: userId(owner),
      expiresInMs: 24 * 60 * 60 * 1000,
    });
  }

  logout(userIdValue) {
    return this.userRepository.incrementSessionVersion(userIdValue);
  }
}
