import { health } from "./controllers/system.controller";
import express from "express";
import passport from "./config/passport";
import { handleServiceError } from "./middleware/serviceError";
import router from "./routes/auth.routes";

const app = express();

app.use(express.json());

// Initialize Passport — must be registered before any routes that use it
app.use(passport.initialize());

// Mount auth routes under /auth prefix — e.g. /auth/google, /auth/google/callback
app.use("/auth", router);

app.get("/health", health);

app.use(handleServiceError);

export default app;
