// download the original video
// start the transcoder
// upload the transcoded video

const {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} = require("@aws-sdk/client-s3");
const dotenv = require("dotenv");
const fs = require("node:fs/promises");
const fsOld = require("node:fs");
const path = require("node:path");
const ffmpeg = require("fluent-ffmpeg");

const resolutions = [
  { name: "720p", width: 1280, height: 720 },
  { name: "480p", width: 854, height: 480 },
  { name: "360p", width: 640, height: 360 },
];

dotenv.config();

const s3Client = new S3Client({
  region: "ap-south-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.BUCKET_NAME;
const KEY = process.env.KEY;

async function init() {
  const command = new GetObjectCommand({
    Bucket: BUCKET,
    Key: KEY,
  });

  const result = await s3Client.send(command);
  const originalFilePath = "original-video.mp4";
  await fs.writeFile(originalFilePath, result.Body);
  console.log("Video downloaded successfully:", originalFilePath);

  const originalVideoPath = path.resolve(__dirname, originalFilePath);

  // start the transcoder

  const promises = resolutions.map((resolution) => {
    return new Promise((resolve, reject) => {
      const outputFilePath = path.resolve(
        __dirname,
        `video-${resolution.name}.mp4`
      );
      ffmpeg(originalVideoPath)
        .videoCodec("libx264")
        .size(`${resolution.width}x${resolution.height}`)
        .output(outputFilePath)
        .on("end", async () => {
          const putCommand = new PutObjectCommand({
            Bucket: "production.ranadip.dev",
            Key: outputFilePath,
            Body: fsOld.createReadStream(outputFilePath),
            
          });
          await s3Client.send(putCommand);
          console.log(`uploaded ${outputFilePath}`);
          resolve();
        })
        .on("error", (err) => {
          console.error(`Error transcoding video: ${err.message}`);
          reject(err);
        })
        .run();
    });
  });

  await Promise.all(promises);
}

init().finally(() => process.exit(0));