import { Router } from "express";
import passport from "../config/passport";
import {
    changePassword,
    forgotPassword,
    getAdminAccount,
    googleCallback,
    internalAccount,
    listAdminAccounts,
    login,
    logout,
    me,
    passwordStatus,
    refreshToken,
    register,
    resetPassword,
    updateAccountSuspension,
    verifyLogin,
} from "../controllers/auth.controller";
import {
    disableTwoFactor,
    enableTwoFactor,
    setupTwoFactor,
    twoFactorStatus,
} from "../controllers/twoFactor.controller";
import {
    validateChangePassword,
    validateForgotPassword,
    validateGetAdminAccount,
    validateInternalAccount,
    validateLogin,
    validateLogout,
    validateMe,
    validateRefreshToken,
    validateRegister,
    validateResetPassword,
    validateUpdateAccountSuspension,
    validateVerifyLogin,
} from "../middleware/auth.validation";
import { requireAdmin, requireAuth } from "../middleware/requireAuth";
import { validateEnableTwoFactor } from "../middleware/twoFactor.validation";

// Router is a mini Express app — define routes here, then attach to main app in index.ts
const router = Router();
router.get("/internal/accounts/:id", validateInternalAccount, internalAccount);

router.post("/register", validateRegister, register);
router.post("/login", validateLogin, login);
router.post("/2fa/verify-login", validateVerifyLogin, verifyLogin);
router.post("/refresh", validateRefreshToken, refreshToken);
router.post("/logout", validateLogout, logout);
router.post("/forgot-password", validateForgotPassword, forgotPassword);
router.post("/reset-password", validateResetPassword, resetPassword);
router.get("/me", validateMe, me);
router.get("/admin/accounts", requireAuth, requireAdmin, listAdminAccounts);
router.get("/admin/accounts/:userId", requireAuth, requireAdmin, validateGetAdminAccount, getAdminAccount);
router.patch("/admin/accounts/:userId/suspension", requireAuth, requireAdmin, validateUpdateAccountSuspension, updateAccountSuspension);
router.get("/password/status", requireAuth, passwordStatus);
router.post("/change-password", requireAuth, validateChangePassword, changePassword);

// 2FA management — all require a logged-in user (valid access token)
router.get("/2fa/status", requireAuth, twoFactorStatus);
router.post("/2fa/setup", requireAuth, setupTwoFactor);
router.post("/2fa/enable", requireAuth, validateEnableTwoFactor, enableTwoFactor);
router.post("/2fa/disable", requireAuth, disableTwoFactor);

router.get("/google", passport.authenticate("google", { scope: ["profile", "email"]}));

router.get("/google/callback", passport.authenticate("google", { failureRedirect: "/login", session: false }), googleCallback);

export default router;
