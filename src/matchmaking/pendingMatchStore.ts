import { PendingMatch } from "../types/matchmaking.types";

class PendingMatchStore {
  private matches = new Map<string, PendingMatch>();

  add(match: PendingMatch) {
    this.matches.set(match.matchId, match);
  }

  get(matchId: string): PendingMatch | undefined {
    return this.matches.get(matchId);
  }

  // ─── Search across both teams for a player ──────────────────
  getByPlayerId(playerId: string): PendingMatch | undefined {
    for (const match of this.matches.values()) {
      const allPlayers = [...match.team1.players, ...match.team2.players];

      if (allPlayers.some((p) => p.playerId === playerId)) {
        return match;
      }
    }
    return undefined;
  }

  remove(matchId: string) {
    const match = this.matches.get(matchId);
    if (match) {
      clearTimeout(match.timeoutHandle);
      this.matches.delete(matchId);
    }
  }
}

export const pendingMatchStore = new PendingMatchStore();
