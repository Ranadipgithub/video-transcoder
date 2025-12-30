import { ReceiveMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import dotenv from "dotenv";
dotenv.config();
const client = new SQSClient({
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    region: process.env.AWS_REGION,
});
async function init() {
    const command = new ReceiveMessageCommand({
        QueueUrl: "https://sqs.ap-south-1.amazonaws.com/372482646053/tempRawVideoQueue",
        MaxNumberOfMessages: 1,
        WaitTimeSeconds: 20,
    });
    while (true) {
        const { Messages } = await client.send(command);
        if (!Messages || Messages.length === 0) {
            console.log("No messages in the queue");
            continue;
        }
        for (const message of Messages) {
            const { MessageId, Body } = message;
            console.log(`Message ID: ${MessageId}, Body: ${Body}`);
            // validate the event
        }
    }
}
init();
//# sourceMappingURL=index.js.map