import { config } from "dotenv";
config();

import app from "./app";
import { startConsumer } from "./lib/consumer";
import { startAccountModerationPublisher } from "./lib/accountModerationPublisher";

const PORT = 3001;

app.listen(PORT, () => {
    console.log(`Auth service running on port ${PORT}`);
    startConsumer().catch(console.error);
    startAccountModerationPublisher();
})
