import { WebSocketServer } from "ws";
import { Server } from "http";
import { WS_EVENTS } from "./wsEvents";
import { matchmakingQueue } from "../matchmaking/matchmakingQueue";
import {
  attemptMatchmaking,
  handleTeamPlayerDisconnect,
} from "../matchmaking/matchmakingService";
import {
  createSoloMatch,
  handleAccept,
  handleDecline,
  handlePlayerDisconnect,
} from "../matchmaking/matchFactory";
import { connectedPlayersStore } from "../matchmaking/connectedPlayersStore";
import {
  handleCancelPrivateMatch,
  handlePrivateMatchAccept,
  handlePrivateMatchDecline,
  handlePrivateMatchDisconnect,
  handlePrivateMatchRequest,
} from "../matchmaking/privateMatchService";

export function initWebSocketServer(server: Server) {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (socket) => {
    console.log("Client connected");
    let currentPlayerId: string | null = null;

    socket.on("message", (message) => {
      const data = JSON.parse(message.toString());

      switch (data.event) {
        // ─── Register player the moment they connect ───────────
        case WS_EVENTS.IDENTIFY:
          currentPlayerId = data.playerId;

          connectedPlayersStore.add({
            playerId: data.playerId,
            username: data.username,
            walletInfo: data.walletInfo,
            socket,
          });

          socket.send(
            JSON.stringify({
              success: true,
              event: WS_EVENTS.IDENTIFY,
              message: `${data.username} is connected`,
            }),
          );

          break;

        case WS_EVENTS.JOIN_QUEUE:
          currentPlayerId = data.playerId;
          matchmakingQueue.addPlayer({ ...data, socket });
          socket.send(
            JSON.stringify({
              success: true,
              event: WS_EVENTS.PLAYER_JOINED,
              reason: `${data.username} has joined`,
            }),
          );
          attemptMatchmaking();
          break;

        case WS_EVENTS.SOLO_PLAY:
          currentPlayerId = data.playerId;

          const soloData = { ...data, socket };

          createSoloMatch(soloData);
          break;

        case WS_EVENTS.PRIVATE_MATCH_REQUEST:
          handlePrivateMatchRequest(data, socket);
          break;

        case WS_EVENTS.PRIVATE_MATCH_ACCEPTED:
          handlePrivateMatchAccept(data);
          break;

        case WS_EVENTS.PRIVATE_MATCH_DECLINED:
          handlePrivateMatchDecline(data);
          break;

        case WS_EVENTS.PRIVATE_MATCH_CANCEL:
          handleCancelPrivateMatch(data);
          break;

        case WS_EVENTS.ACCEPT_MATCH:
          currentPlayerId = data.playerId;

          handleAccept(data.matchId, data.playerId, data.username, socket);
          break;

        case WS_EVENTS.DECLINE_MATCH:
          currentPlayerId = data.playerId;

          handleDecline(data.matchId, data.playerId, data.username);
          break;
      }
    });

    socket.on("close", () => {
      if (!currentPlayerId) return;

      const playerId = currentPlayerId;

      console.log(`${playerId} disconnected`);

      // Remove immediately
      connectedPlayersStore.remove(playerId);

      handlePrivateMatchDisconnect(playerId);

      // This now clears any pending timeout immediately
      const wasInPendingMatch = handlePlayerDisconnect(playerId);

      const survivingTeammates = handleTeamPlayerDisconnect(playerId);

      matchmakingQueue.removePlayer(playerId);

      console.log(`Player ${playerId} fully disconnected`);

      if (wasInPendingMatch || survivingTeammates.length > 0) {
        setImmediate(() => {
          attemptMatchmaking();
        });
      }
    });
  });

  return wss;
}
