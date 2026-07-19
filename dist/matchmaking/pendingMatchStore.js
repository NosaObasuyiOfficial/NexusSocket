"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pendingMatchStore = void 0;
class PendingMatchStore {
    matches = new Map();
    add(match) {
        this.matches.set(match.matchId, match);
    }
    get(matchId) {
        return this.matches.get(matchId);
    }
    // ─── Search across both teams for a player ──────────────────
    getByPlayerId(playerId) {
        for (const match of this.matches.values()) {
            const allPlayers = [...match.team1.players, ...match.team2.players];
            if (allPlayers.some((p) => p.playerId === playerId)) {
                return match;
            }
        }
        return undefined;
    }
    remove(matchId) {
        const match = this.matches.get(matchId);
        if (match) {
            clearTimeout(match.timeoutHandle);
            this.matches.delete(matchId);
        }
    }
}
exports.pendingMatchStore = new PendingMatchStore();
//# sourceMappingURL=pendingMatchStore.js.map