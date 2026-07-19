// matchmaking/matchmakingQueue.ts
import { QueuePlayer, Team } from "../types/matchmaking.types";

class MatchmakingQueue {
  private soloQueue: QueuePlayer[] = [];
  private teamQueue: Team[] = [];

  addPlayer(player: QueuePlayer): boolean {
    const existingIndex = this.soloQueue.findIndex(
      (p) => p.playerId === player.playerId,
    );

    if (existingIndex !== -1) {
      this.soloQueue[existingIndex] = player;
      return false;
    }

    this.soloQueue.push(player);
    return true;
  }

  // ─── Remove player from ALL queues ───────────────────────────
  removePlayer(playerId: string) {
    // Remove from solo queue
    this.soloQueue = this.soloQueue.filter((p) => p.playerId !== playerId);

    // Remove from team queue — removes the entire team if player was in one
    this.teamQueue = this.teamQueue.filter(
      (team) => !team.players.some((p) => p.playerId === playerId),
    );
  }

  // ─── Get surviving teammates of a disconnected player ────────
  // Returns the teammates so they can be re-queued by the caller
  extractTeammatesOf(disconnectedPlayerId: string): QueuePlayer[] {
    const team = this.teamQueue.find((t) =>
      t.players.some((p) => p.playerId === disconnectedPlayerId),
    );

    if (!team) return [];

    // Return all players except the disconnected one
    return team.players.filter((p) => p.playerId !== disconnectedPlayerId);
  }

  getSoloQueue(): QueuePlayer[] {
    return this.soloQueue;
  }

  getTeamQueue(): Team[] {
    return this.teamQueue;
  }

  addTeam(team: Team) {
    this.teamQueue.push(team);
  }

  removeTeam(teamId: string) {
    this.teamQueue = this.teamQueue.filter((t) => t.teamId !== teamId);
  }

  removeSoloByIndexes(indexes: number[]) {
    const sorted = [...indexes].sort((a, b) => b - a);
    sorted.forEach((i) => this.soloQueue.splice(i, 1));
  }

  removeTeamsByIds(teamId1: string, teamId2: string) {
    this.teamQueue = this.teamQueue.filter(
      (t) => t.teamId !== teamId1 && t.teamId !== teamId2,
    );
  }
}

export const matchmakingQueue = new MatchmakingQueue();

// addPlayer(player: QueuePlayer) {
//   const exists = this.soloQueue.some((p) => p.playerId === player.playerId);

//   if (!exists) {
//     this.soloQueue.push(player);
//   }
// }
