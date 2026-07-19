import { QueuePlayer } from "../types/matchmaking.types";
/**
 * Returns the connected player if their websocket is OPEN.
 */
export declare function getConnectedPlayer(playerId: string): {
    playerId: string;
    username: string;
    walletInfo: any[];
    socket: any;
} | undefined;
/**
 * Returns true if player is online.
 */
export declare function isPlayerConnected(playerId: string): boolean;
/**
 * Safely send a websocket event.
 * Returns false if player is offline.
 */
export declare function sendToPlayer(playerId: string, payload: unknown): boolean;
/**
 * Send the same payload to many players.
 */
export declare function notifyPlayers(players: QueuePlayer[], payload: unknown): void;
/**
 * Returns every disconnected player.
 */
export declare function getDisconnectedPlayers(players: QueuePlayer[]): QueuePlayer[];
/**
 * Returns true if everyone is online.
 */
export declare function areAllPlayersConnected(players: QueuePlayer[]): boolean;
/**
 * Resolve usernames into QueuePlayers.
 */
export declare function resolvePlayers(usernames: string[]): {
    resolved: QueuePlayer[];
    offline: string[];
};
/**
 * Returns players appearing on both teams.
 */
export declare function getDuplicatePlayers(team1: QueuePlayer[], team2: QueuePlayer[]): QueuePlayer[];
/**
 * Ensure every username appears only once.
 */
export declare function hasDuplicateUsernames(usernames: string[]): boolean;
/**
 * Returns all players in both teams.
 */
export declare function flattenTeams(challengerTeam: QueuePlayer[], opponentTeam: QueuePlayer[]): QueuePlayer[];
//# sourceMappingURL=privateMatchHelpers.d.ts.map