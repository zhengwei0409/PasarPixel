import { config } from "dotenv";
config();

import app from "./app";
import { startWhenConnected } from "../../../shared/utils/startConsumers";
import { getRabbitChannel } from "./lib/rabbitmq";
import { startConsumer } from "./consumers";
import { startAccountModerationPublisher } from "./services/moderationPublisher.service";

const PORT = 3001;

app.listen(PORT, () => {
    console.log(`Auth service running on port ${PORT}`);
    startWhenConnected(getRabbitChannel, startConsumer).catch(console.error);
    startAccountModerationPublisher();
})
