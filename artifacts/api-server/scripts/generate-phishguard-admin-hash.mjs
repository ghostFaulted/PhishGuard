import { randomBytes, scrypt as nodeScrypt } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(nodeScrypt);
const stdin = process.stdin;

if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
  process.stderr.write("Uruchom ten skrypt w interaktywnym terminalu.\n");
  process.exit(1);
}

let password = "";
process.stdout.write("Wpisz hasło administratora (min. 20 znaków): ");
stdin.setEncoding("utf8");
stdin.setRawMode(true);
stdin.resume();

stdin.on("data", async (input) => {
  for (const character of input) {
    if (character === "\u0003") {
      process.stdout.write("\nPrzerwano.\n");
      process.exit(1);
    }
    if (character === "\r" || character === "\n") {
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write("\n");

      if (password.length < 20 || password.length > 1024) {
        password = "";
        process.stderr.write("Hasło musi mieć od 20 do 1024 znaków.\n");
        process.exit(1);
      }

      const salt = randomBytes(24);
      const digest = await scrypt(password, salt, 64, {
        N: 32_768,
        r: 8,
        p: 1,
        maxmem: 64 * 1024 * 1024,
      });
      password = "";
      process.stdout.write(
        `PHISHGUARD_ADMIN_PASSWORD_HASH=scrypt$32768$8$1$${salt.toString("base64url")}$${digest.toString("base64url")}\n`,
      );
      process.exit(0);
    }
    if (character === "\u007f" || character === "\b") {
      password = password.slice(0, -1);
    } else if (character >= " " && password.length < 1024) {
      password += character;
    }
  }
});
