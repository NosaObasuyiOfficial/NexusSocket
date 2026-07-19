import WebSocket from "ws";
export type TeamSize = number;
export type QueuePlayer = {
    playerId: string;
    username: string;
    gameId: string;
    stake: number;
    currency: string;
    teamSize: TeamSize;
    teamId?: string;
    walletId: string;
    walletInfo?: any[];
    socket: any;
};
export type Team = {
    teamId: string;
    players: QueuePlayer[];
    gameId: string;
    stake: number;
    currency: string;
    teamSize: TeamSize;
};
export type PendingMatch = {
    matchId: string;
    team1: Team;
    team2: Team;
    agreedStake: number;
    acceptedIds: string[];
    timeoutHandle: NodeJS.Timeout;
};
export type MatchStatus = "PENDING" | "STARTING" | "STARTED" | "DECLINED" | "TIMED_OUT" | "CANCELLED";
export interface PrivateMatchPlayer {
    playerId: string;
    username: string;
    socket: WebSocket;
    gameId: string;
    currency: string;
    stake: number;
    team: 1 | 2;
}
export type Match = {
    matchId: string;
    playerA: QueuePlayer;
    playerB: QueuePlayer;
};
export type MatchPayload = {
    event: string;
    matchId: string;
    players: {
        id: string;
        username: string;
    }[];
};
export interface PrivateMatchRequest {
    requestId: string;
    gameId: string;
    stake: number;
    currency: string;
    teamSize: TeamSize;
    challengerTeam: QueuePlayer[];
    opponentTeam: QueuePlayer[];
    challengerTeamAccepted: Set<string>;
    opponentTeamAccepted: Set<string>;
    acceptedCount: number;
    playerTeamIndex: Map<string, "challenger" | "opponent">;
    playerIndex: Map<string, QueuePlayer>;
    timeoutHandle: NodeJS.Timeout;
}
//# sourceMappingURL=matchmaking.types.d.ts.map