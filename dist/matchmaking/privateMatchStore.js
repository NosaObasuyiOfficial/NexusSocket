"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.privateMatchStore = void 0;
class PrivateMatchStore {
    matches = new Map();
    // playerId -> requestId
    playerIndex = new Map();
    // challengerId -> requestId
    challengerIndex = new Map();
    add(match) {
        this.matches.set(match.requestId, match);
        for (const player of match.challengerTeam) {
            this.playerIndex.set(player.playerId, match.requestId);
            this.challengerIndex.set(player.playerId, match.requestId);
        }
        for (const player of match.opponentTeam) {
            this.playerIndex.set(player.playerId, match.requestId);
        }
    }
    get(requestId) {
        return this.matches.get(requestId);
    }
    hasPlayer(playerId) {
        return this.playerIndex.has(playerId);
    }
    getByPlayerId(playerId) {
        const requestId = this.playerIndex.get(playerId);
        if (!requestId)
            return undefined;
        return this.matches.get(requestId);
    }
    getByChallengerId(playerId) {
        const requestId = this.challengerIndex.get(playerId);
        if (!requestId)
            return undefined;
        return this.matches.get(requestId);
    }
    remove(requestId) {
        const match = this.matches.get(requestId);
        if (!match)
            return;
        clearTimeout(match.timeoutHandle);
        for (const player of match.challengerTeam) {
            this.playerIndex.delete(player.playerId);
            this.challengerIndex.delete(player.playerId);
        }
        for (const player of match.opponentTeam) {
            this.playerIndex.delete(player.playerId);
        }
        this.matches.delete(requestId);
    }
}
exports.privateMatchStore = new PrivateMatchStore();
//# sourceMappingURL=privateMatchStore.js.map