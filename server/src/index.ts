import {
  ReceiveMessageCommand,
  SQSClient,
  DeleteMessageCommand,
} from "@aws-sdk/client-sqs";
import dotenv from "dotenv";
import type { S3Event } from "aws-lambda";
import { ECSClient, RunTaskCommand } from "@aws-sdk/client-ecs";

dotenv.config();

const client = new SQSClient({
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  region: process.env.AWS_REGION!,
});

const ecsClient = new ECSClient({
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
  region: process.env.AWS_REGION!,
});

async function init() {
  const command = new ReceiveMessageCommand({
    QueueUrl:
      "https://sqs.ap-south-1.amazonaws.com/372482646053/tempRawVideoQueue",
    MaxNumberOfMessages: 1,
    WaitTimeSeconds: 20,
  });

  while (true) {
    const { Messages } = await client.send(command);
    if (!Messages || Messages.length === 0) {
      console.log("No messages in the queue");
      continue;
    }

    try {
      for (const message of Messages) {
        const { MessageId, Body } = message;
        console.log(`Message ID: ${MessageId}, Body: ${Body}`);

        // validate and parse the event
        if (!Body) {
          console.log("Empty message body");
          continue;
        }
        const event = JSON.parse(Body!) as S3Event;
        if ("Service" in event && "Event" in event) {
          if (event.Event === "s3:TestEvent") {
            continue;
          }
        }

        for (const record of event.Records) {
          const { s3 } = record;
          const {
            bucket,
            object: { key },
          } = s3;

          // Spin the docker container
          const runTaskCommand = new RunTaskCommand({
            taskDefinition:
              "arn:aws:ecs:ap-south-1:372482646053:task-definition/video-transcoder",
            cluster: "arn:aws:ecs:ap-south-1:372482646053:cluster/dev1",
            launchType: "FARGATE",
            networkConfiguration: {
              awsvpcConfiguration: {
                subnets: [
                  "subnet-0ae97412f0bb243d2",
                  "subnet-0dc11c09a031142cd",
                  "subnet-04331ed64750622fb",
                ],
                securityGroups: ["sg-0467c2a302e650313"],
                assignPublicIp: "ENABLED",
              },
            },
            overrides: {
              containerOverrides: [
                {
                  name: "video-transcoder",
                  environment: [
                    {
                      name: "BUCKET_NAME",
                      value: bucket.name,
                    },
                    {
                      name: "OBJECT_KEY",
                      value: key,
                    },
                  ],
                  command: [key],
                },
              ],
            },
          });

          await ecsClient.send(runTaskCommand);

          // Delete the message from the queue
          const deleteCommand = new DeleteMessageCommand({
            QueueUrl:
              "https://sqs.ap-south-1.amazonaws.com/372482646053/tempRawVideoQueue",
            ReceiptHandle: message.ReceiptHandle,
          });
          await client.send(deleteCommand);
        }
      }
    } catch (error) {
        console.error("Error processing message:", error);
    }
  }
}

init();