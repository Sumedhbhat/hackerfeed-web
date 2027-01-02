import { hideInLogs, input, setOutput } from "./github.ts";
import { unseal } from "./seal.ts";

const token = unseal(input("SEALED_TOKEN"), input("PREVIEW_TOKEN_KEY"));
hideInLogs(token);
setOutput("token", token);
