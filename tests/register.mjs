import { register } from "node:module";

process.env.AMPLIFY_BACKEND_URL ||= "http://localhost:3001";
process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ||= "hpk_v1.local";
process.env.AWS_REGION ||= "us-east-1";
if (!process.env.AWS_ACCESS_KEY_ID) {
  process.env.AWS_ACCESS_KEY_ID = "local";
  process.env.AWS_SECRET_ACCESS_KEY = "local";
}

register("./alias-loader.mjs", import.meta.url);
