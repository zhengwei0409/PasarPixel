import { config } from "dotenv";
config();

import app from "./app";
import { startWhenConnected } from "../../../shared/utils/startConsumers";
import { getRabbitChannel } from "./lib/rabbitmq";
import { startConsumers } from "./consumers";

const PORT = 3003;

app.listen(PORT, async () => {
    console.log(`Notification service running on port ${PORT}`);
    try {
        await startWhenConnected(getRabbitChannel, startConsumers);
    } catch (err) {
        console.error('Failed to start consumers:', err);
    }
});
