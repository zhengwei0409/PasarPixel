import { config } from "dotenv";
config();

import app from "./app";
import { startConsumers } from "./consumers";

const PORT = 3003;

app.listen(PORT, async () => {
    console.log(`Notification service running on port ${PORT}`);
    try {
        await startConsumers();
    } catch (err) {
        console.error('Failed to start consumers:', err);
    }
});
