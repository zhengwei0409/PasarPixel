import { config } from "dotenv";
config();

import app from "./app";
import { startConsumer } from "./consumers";
import { startAccountModerationPublisher } from "./services/moderationPublisher.service";

const PORT = 3001;

app.listen(PORT, () => {
    console.log(`Auth service running on port ${PORT}`);
    startConsumer().catch(console.error);
    startAccountModerationPublisher();
})
