"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.initWebSocketServer = initWebSocketServer;
const ws_1 = require("ws");
const wsEvents_1 = require("./wsEvents");
const matchmakingQueue_1 = require("../matchmaking/matchmakingQueue");
const matchmakingService_1 = require("../matchmaking/matchmakingService");
const matchFactory_1 = require("../matchmaking/matchFactory");
const connectedPlayersStore_1 = require("../matchmaking/connectedPlayersStore");
const privateMatchService_1 = require("../matchmaking/privateMatchService");
function initWebSocketServer(server) {
    const wss = new ws_1.WebSocketServer({ server });
    wss.on("connection", (socket) => {
        console.log("Client connected");
        let currentPlayerId = null;
        socket.on("message", (message) => {
            const data = JSON.parse(message.toString());
            switch (data.event) {
                // ─── Register player the moment they connect ───────────
                case wsEvents_1.WS_EVENTS.IDENTIFY:
                    currentPlayerId = data.playerId;
                    connectedPlayersStore_1.connectedPlayersStore.add({
                        playerId: data.playerId,
                        username: data.username,
                        walletInfo: data.walletInfo,
                        socket,
                    });
                    socket.send(JSON.stringify({
                        success: true,
                        event: wsEvents_1.WS_EVENTS.IDENTIFY,
                        message: `${data.username} is connected`,
                    }));
                    break;
                case wsEvents_1.WS_EVENTS.JOIN_QUEUE:
                    currentPlayerId = data.playerId;
                    matchmakingQueue_1.matchmakingQueue.addPlayer({ ...data, socket });
                    socket.send(JSON.stringify({
                        success: true,
                        event: wsEvents_1.WS_EVENTS.PLAYER_JOINED,
                        reason: `${data.username} has joined`,
                    }));
                    (0, matchmakingService_1.attemptMatchmaking)();
                    break;
                case wsEvents_1.WS_EVENTS.SOLO_PLAY:
                    currentPlayerId = data.playerId;
                    const soloData = { ...data, socket };
                    (0, matchFactory_1.createSoloMatch)(soloData);
                    break;
                case wsEvents_1.WS_EVENTS.PRIVATE_MATCH_REQUEST:
                    (0, privateMatchService_1.handlePrivateMatchRequest)(data, socket);
                    break;
                case wsEvents_1.WS_EVENTS.PRIVATE_MATCH_ACCEPTED:
                    (0, privateMatchService_1.handlePrivateMatchAccept)(data);
                    break;
                case wsEvents_1.WS_EVENTS.PRIVATE_MATCH_DECLINED:
                    (0, privateMatchService_1.handlePrivateMatchDecline)(data);
                    break;
                case wsEvents_1.WS_EVENTS.PRIVATE_MATCH_CANCEL:
                    (0, privateMatchService_1.handleCancelPrivateMatch)(data);
                    break;
                case wsEvents_1.WS_EVENTS.ACCEPT_MATCH:
                    currentPlayerId = data.playerId;
                    (0, matchFactory_1.handleAccept)(data.matchId, data.playerId, data.username, socket);
                    break;
                case wsEvents_1.WS_EVENTS.DECLINE_MATCH:
                    currentPlayerId = data.playerId;
                    (0, matchFactory_1.handleDecline)(data.matchId, data.playerId, data.username);
                    break;
            }
        });
        socket.on("close", () => {
            if (!currentPlayerId)
                return;
            const playerId = currentPlayerId;
            console.log(`${playerId} disconnected`);
            // Remove immediately
            connectedPlayersStore_1.connectedPlayersStore.remove(playerId);
            (0, privateMatchService_1.handlePrivateMatchDisconnect)(playerId);
            // This now clears any pending timeout immediately
            const wasInPendingMatch = (0, matchFactory_1.handlePlayerDisconnect)(playerId);
            const survivingTeammates = (0, matchmakingService_1.handleTeamPlayerDisconnect)(playerId);
            matchmakingQueue_1.matchmakingQueue.removePlayer(playerId);
            console.log(`Player ${playerId} fully disconnected`);
            if (wasInPendingMatch || survivingTeammates.length > 0) {
                setImmediate(() => {
                    (0, matchmakingService_1.attemptMatchmaking)();
                });
            }
        });
    });
    return wss;
}
//# sourceMappingURL=wsServer.js.map