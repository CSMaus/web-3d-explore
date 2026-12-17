// loads the project's one env file (math/web-math-fr/.env) into process.env; the key is read
// from process.env at the call site and is never printed

import { existsSync } from "node:fs";

const ENV_FILE = `${import.meta.dirname}/../../../.env`;

export function loadEnv(): void {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
}
