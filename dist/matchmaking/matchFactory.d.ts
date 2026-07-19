import { Team } from "../types/matchmaking.types";
export declare function proposeTeamMatch(team1: Team, team2: Team, agreedStake: number): void;
export declare function createMatch(pending: any): void;
export declare function createSoloMatch(player: any): void;
export declare function handleAccept(matchId: string, playerId: string, username: string, socket: any): void;
export declare function handleDecline(matchId: string, playerId: string, username: string): void;
export declare function handlePlayerDisconnect(disconnectedPlayerId: string): boolean;
//# sourceMappingURL=matchFactory.d.ts.map