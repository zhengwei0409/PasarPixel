import { config } from "dotenv";
config();

import app from "./app";
import { startWhenConnected } from "../../../shared/utils/startConsumers";
import { getRabbitChannel } from "./lib/rabbitmq";
import { startConsumer } from './consumers';

const PORT = process.env.PORT || 3002;

app.listen(PORT, () => {
    console.log(`Main API runnning on port ${PORT}`);
    startWhenConnected(getRabbitChannel, startConsumer).catch(console.error);
});
