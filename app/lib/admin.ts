import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

export function adminClient() {
  return createClientFromEnv({
    awsCredentialsProvider: fromNodeProviderChain(),
  });
}
