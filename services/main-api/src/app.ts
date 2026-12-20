import { health, buyerTest, sellerTest, adminTest } from "./controllers/system.controller";
import express from 'express';
import { fulfillBlockchainPurchase } from './controllers/blockchainCheckout.controller';
import { handleWebhook } from './controllers/checkout.controller';
import { authenticate, requireRole } from './middleware/auth.middleware';
import { validateFulfillBlockchainPurchase } from "./middleware/blockchainCheckout.validation";
import { validateHandleWebhook } from "./middleware/checkout.validation";
import { previewUrls } from "./middleware/previewUrls";
import { handleServiceError } from "./middleware/serviceError";
import assetRoutes from './routes/asset.routes';
import cartRoutes from './routes/cart.routes';
import checkoutRoutes from './routes/checkout.routes';
import dashboardRoutes from './routes/dashboard.routes';
import exchangeRateRoutes from './routes/exchangeRate.routes';
import logRoutes from './routes/log.routes';
import ordersRoutes from './routes/orders.routes';
import profileRoutes from './routes/profile.routes';
import reportRoutes from './routes/report.routes';
import sellerRoutes from './routes/seller.routes';
import sellerApplicationRoutes from './routes/sellerApplication.routes';
import storeRoutes from './routes/store.routes';
import userRoutes from './routes/user.routes';

const app = express();
app.set("json replacer", (_key: string, value: unknown) => typeof value === "bigint" ? value.toString() : value);

// Stripe webhook needs the raw body for signature verification, so it must be
// registered BEFORE express.json() (which would otherwise parse the body away).
app.post("/checkout/webhook", express.raw({ type: "application/json" }), validateHandleWebhook, handleWebhook);

app.use(express.json());
app.post("/internal/blockchain/fulfill/:reference", validateFulfillBlockchainPurchase, fulfillBlockchainPurchase);

app.get("/health", health);

app.use("/profile", profileRoutes);
app.use("/seller-applications", sellerApplicationRoutes);
app.use("/assets", previewUrls, assetRoutes);
app.use("/cart", previewUrls, cartRoutes);
app.use("/exchange-rate", exchangeRateRoutes);
app.use("/checkout", checkoutRoutes);
app.use("/orders", previewUrls, ordersRoutes);
app.use("/seller", sellerRoutes);
app.use("/logs", logRoutes);
app.use("/users", userRoutes);
app.use("/stores", previewUrls, storeRoutes);
app.use("/admin", dashboardRoutes);
app.use("/reports", reportRoutes);

app.get("/test/buyer", authenticate, requireRole("BUYER"), buyerTest);

app.get("/test/seller", authenticate, requireRole("SELLER"), sellerTest);

app.get("/test/admin", authenticate, requireRole("ADMIN"), adminTest);

app.use(handleServiceError);

export default app;
