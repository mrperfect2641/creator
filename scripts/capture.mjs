import { SMTPServer } from "smtp-server";
import { mkdirSync, writeFile } from "node:fs";
import { randomUUID } from "node:crypto";
if (
  process.env.NODE_ENV === "production" ||
  process.env.SMTP_HOST !== "127.0.0.1"
)
  throw Error("Local SMTP capture only");
const path = ".data/mail";
mkdirSync(path, { recursive: true });
const server = new SMTPServer({
  disabledCommands: ["AUTH", "STARTTLS"],
  authOptional: true,
  disableReverseLookup: true,
  size: 100000,
  onData(stream, session, done) {
    const chunks = [];
    stream.on("data", (chunk) => {
      if (!stream.sizeExceeded) chunks.push(chunk);
    });
    stream.on("end", () =>
      writeFile(
        path + "/" + randomUUID() + ".eml",
        Buffer.concat(chunks),
        { mode: 0o600 },
        done,
      ),
    );
  },
});
server.listen(Number(process.env.SMTP_PORT), "127.0.0.1", () =>
  console.log("Loopback SMTP capture ready at .data/mail"),
);
