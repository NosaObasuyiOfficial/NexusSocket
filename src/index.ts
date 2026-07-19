import express from "express";
import { initWebSocketServer } from "./socket/wsServer";
import { serverConfig } from "./config/serverConfig";

const app = express();

const server = app.listen(serverConfig.port, () => {
  console.log(`NexusWager Matchmaking server running on port ${serverConfig.port}`);
});

initWebSocketServer(server);
