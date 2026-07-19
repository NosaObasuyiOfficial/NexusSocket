"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.matchmakingQueue = void 0;
class MatchmakingQueue {
    soloQueue = [];
    teamQueue = [];
    addPlayer(player) {
        const exists = this.soloQueue.some((p) => p.playerId === player.playerId);
        if (!exists) {
            this.soloQueue.push(player);
        }
    }
    // ─── Remove player from ALL queues ───────────────────────────
    removePlayer(playerId) {
        // Remove from solo queue
        this.soloQueue = this.soloQueue.filter((p) => p.playerId !== playerId);
        // Remove from team queue — removes the entire team if player was in one
        this.teamQueue = this.teamQueue.filter((team) => !team.players.some((p) => p.playerId === playerId));
    }
    // ─── Get surviving teammates of a disconnected player ────────
    // Returns the teammates so they can be re-queued by the caller
    extractTeammatesOf(disconnectedPlayerId) {
        const team = this.teamQueue.find((t) => t.players.some((p) => p.playerId === disconnectedPlayerId));
        if (!team)
            return [];
        // Return all players except the disconnected one
        return team.players.filter((p) => p.playerId !== disconnectedPlayerId);
    }
    getSoloQueue() {
        return this.soloQueue;
    }
    getTeamQueue() {
        return this.teamQueue;
    }
    addTeam(team) {
        this.teamQueue.push(team);
    }
    removeTeam(teamId) {
        this.teamQueue = this.teamQueue.filter((t) => t.teamId !== teamId);
    }
    removeSoloByIndexes(indexes) {
        const sorted = [...indexes].sort((a, b) => b - a);
        sorted.forEach((i) => this.soloQueue.splice(i, 1));
    }
    removeTeamsByIds(teamId1, teamId2) {
        this.teamQueue = this.teamQueue.filter((t) => t.teamId !== teamId1 && t.teamId !== teamId2);
    }
}
exports.matchmakingQueue = new MatchmakingQueue();
//# sourceMappingURL=matchmakingQueue.js.map