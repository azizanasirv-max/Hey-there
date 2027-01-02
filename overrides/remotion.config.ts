import { Config } from "@remotion/cli/config";
// Use ANGLE's software backend in GitHub's headless Linux runner.
Config.setChromiumOpenGlRenderer("swangle");
Config.setVideoImageFormat("jpeg");
Config.setPublicDir("./assets");
