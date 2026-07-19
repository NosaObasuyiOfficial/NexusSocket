"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const wsServer_1 = require("./socket/wsServer");
const serverConfig_1 = require("./config/serverConfig");
const app = (0, express_1.default)();
const server = app.listen(serverConfig_1.serverConfig.port, () => {
    console.log(`NexusWager Matchmaking server running on port ${serverConfig_1.serverConfig.port}`);
});
(0, wsServer_1.initWebSocketServer)(server);
//# sourceMappingURL=index.js.map