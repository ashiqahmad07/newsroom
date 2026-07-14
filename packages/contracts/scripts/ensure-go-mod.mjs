import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const goModPath = path.resolve(__dirname, "../gen/go/go.mod");

const GO_MOD = `module github.com/antigravity/newsroom/packages/contracts/gen/go

go 1.26.0

require google.golang.org/protobuf v1.36.6
`;

try {
  await access(goModPath);
} catch {
  await writeFile(goModPath, GO_MOD, "utf8");
  console.log("restored gen/go/go.mod (buf clean removes it)");
}
