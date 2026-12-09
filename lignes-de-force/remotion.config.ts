/**
 * Note: When using the Node.JS APIs, the config file
 * doesn't apply. Instead, pass options directly to the APIs.
 *
 * All configuration options: https://remotion.dev/docs/config
 */
import os from "node:os";
import path from "node:path";
import { Config } from "@remotion/cli/config";

Config.setRspack(true);
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
// Dossier public assemblé par scripts/calage.mjs (polices + voix off + photos utiles), hors Dropbox.
Config.setPublicDir(path.join(os.tmpdir(), "lignes-de-force", "public"));
