"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConnectedPlayer = getConnectedPlayer;
exports.isPlayerConnected = isPlayerConnected;
exports.sendToPlayer = sendToPlayer;
exports.notifyPlayers = notifyPlayers;
exports.getDisconnectedPlayers = getDisconnectedPlayers;
exports.areAllPlayersConnected = areAllPlayersConnected;
exports.resolvePlayers = resolvePlayers;
exports.getDuplicatePlayers = getDuplicatePlayers;
exports.hasDuplicateUsernames = hasDuplicateUsernames;
exports.flattenTeams = flattenTeams;
const ws_1 = __importDefault(require("ws"));
const connectedPlayersStore_1 = require("./connectedPlayersStore");
/**
 * Returns the connected player if their websocket is OPEN.
 */
function getConnectedPlayer(playerId) {
    const player = connectedPlayersStore_1.connectedPlayersStore.getById(playerId);
    if (!player) {
        return undefined;
    }
    if (player.socket.readyState !== ws_1.default.OPEN) {
        return undefined;
    }
    return player;
}
/**
 * Returns true if player is online.
 */
function isPlayerConnected(playerId) {
    return !!getConnectedPlayer(playerId);
}
/**
 * Safely send a websocket event.
 * Returns false if player is offline.
 */
function sendToPlayer(playerId, payload) {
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
function notifyPlayers(players, payload) {
    for (const player of players) {
        sendToPlayer(player.playerId, payload);
    }
}
/**
 * Returns every disconnected player.
 */
function getDisconnectedPlayers(players) {
    return players.filter((player) => !isPlayerConnected(player.playerId));
}
/**
 * Returns true if everyone is online.
 */
function areAllPlayersConnected(players) {
    return getDisconnectedPlayers(players).length === 0;
}
/**
 * Resolve usernames into QueuePlayers.
 */
function resolvePlayers(usernames) {
    const resolved = [];
    const offline = [];
    for (const username of usernames) {
        const connected = connectedPlayersStore_1.connectedPlayersStore.getByUsername(username);
        if (!connected) {
            offline.push(username);
            continue;
        }
        if (connected.socket.readyState !== ws_1.default.OPEN) {
            offline.push(username);
            continue;
        }
        resolved.push({
            playerId: connected.playerId,
            username: connected.username,
            socket: connected.socket,
            walletInfo: connected.walletInfo,
        });
    }
    return {
        resolved,
        offline,
    };
}
/**
 * Returns players appearing on both teams.
 */
function getDuplicatePlayers(team1, team2) {
    const ids = new Set(team1.map((player) => player.playerId));
    return team2.filter((player) => ids.has(player.playerId));
}
/**
 * Ensure every username appears only once.
 */
function hasDuplicateUsernames(usernames) {
    return usernames.length !== new Set(usernames).size;
}
/**
 * Returns all players in both teams.
 */
function flattenTeams(challengerTeam, opponentTeam) {
    return [
        ...challengerTeam,
        ...opponentTeam,
    ];
}
//# sourceMappingURL=privateMatchHelpers.js.map