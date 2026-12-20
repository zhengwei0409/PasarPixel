import { health } from "./controllers/system.controller";
import express from "express";
import notificationRoutes from "./routes/notification.routes";

const app = express();

app.use(express.json());

app.get("/health", health);

app.use('/notifications', notificationRoutes);

export default app;
