import { config } from "dotenv";
config();

import app from "./app";
import { startConsumer } from './lib/consumer';

const PORT = process.env.PORT || 3002;

app.listen(PORT, () => {
    console.log(`Main API runnning on port ${PORT}`);
    startConsumer().catch(console.error);
});
