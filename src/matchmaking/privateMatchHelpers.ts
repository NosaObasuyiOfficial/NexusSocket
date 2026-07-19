import WebSocket from "ws";

import { QueuePlayer } from "../types/matchmaking.types";
import { connectedPlayersStore } from "./connectedPlayersStore";

/**
 * Returns the connected player if their websocket is OPEN.
 */
export function getConnectedPlayer(playerId: string) {
  const player = connectedPlayersStore.getById(playerId);

  if (!player) {
    return undefined;
  }

  if (player.socket.readyState !== WebSocket.OPEN) {
    return undefined;
  }

  return player;
}

/**
 * Returns true if player is online.
 */
export function isPlayerConnected(playerId: string): boolean {
  return !!getConnectedPlayer(playerId);
}

/**
 * Safely send a websocket event.
 * Returns false if player is offline.
 */
export function sendToPlayer(
  playerId: string,
  payload: unknown,
): boolean {
  const player = getConnectedPlayer(playerId);

  if (!player) {
    return false;
  }

  player.socket.send(JSON.stringify(payload));

  return true;
}

/**
 * Send the same payload to many players.
 */
export function notifyPlayers(
  players: QueuePlayer[],
  payload: unknown,
): void {
  for (const player of players) {
    sendToPlayer(player.playerId, payload);
  }
}

/**
 * Returns every disconnected player.
 */
export function getDisconnectedPlayers(
  players: QueuePlayer[],
): QueuePlayer[] {
  return players.filter(
    (player) => !isPlayerConnected(player.playerId),
  );
}

/**
 * Returns true if everyone is online.
 */
export function areAllPlayersConnected(
  players: QueuePlayer[],
): boolean {
  return getDisconnectedPlayers(players).length === 0;
}

/**
 * Resolve usernames into QueuePlayers.
 */
export function resolvePlayers(usernames: string[]): {
  resolved: QueuePlayer[];
  offline: string[];
} {
  const resolved: QueuePlayer[] = [];
  const offline: string[] = [];

  for (const username of usernames) {
    const connected =
      connectedPlayersStore.getByUsername(username);

    if (!connected) {
      offline.push(username);
      continue;
    }

    if (connected.socket.readyState !== WebSocket.OPEN) {
      offline.push(username);
      continue;
    }
  
    resolved.push({
      playerId: connected.playerId,
      username: connected.username,
      socket: connected.socket,
      walletInfo: connected.walletInfo,
    } as QueuePlayer);
  }

  return {
    resolved,
    offline,
  };
}

/**
 * Returns players appearing on both teams.
 */
export function getDuplicatePlayers(
  team1: QueuePlayer[],
  team2: QueuePlayer[],
): QueuePlayer[] {

  const ids = new Set(
    team1.map((player) => player.playerId),
  );

  return team2.filter((player) =>
    ids.has(player.playerId),
  );
}

/**
 * Ensure every username appears only once.
 */
export function hasDuplicateUsernames(
  usernames: string[],
): boolean {

  return usernames.length !== new Set(usernames).size;
}

/**
 * Returns all players in both teams.
 */
export function flattenTeams(
  challengerTeam: QueuePlayer[],
  opponentTeam: QueuePlayer[],
): QueuePlayer[] {

  return [
    ...challengerTeam,
    ...opponentTeam,
  ];
}

