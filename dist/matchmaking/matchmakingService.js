"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.attemptMatchmaking = attemptMatchmaking;
exports.handleTeamPlayerDisconnect = handleTeamPlayerDisconnect;
const matchmakingQueue_1 = require("./matchmakingQueue");
const matchFactory_1 = require("./matchFactory");
const crypto_1 = __importDefault(require("crypto"));
const wsEvents_1 = require("../socket/wsEvents");
const MAX_STAKE_DIFFERENCE = 200;
const TEAM_STAKE_TOLERANCE = 200;
function attemptMatchmaking() {
    // Step 1 — form teams from solo queue
    formTeamsFromSoloQueue();
    // Step 2 — match fully formed teams against each other
    matchTeams();
}
// ─── Step 1: Group solo players into teams ───────────────────
function formTeamsFromSoloQueue() {
    const soloQueue = matchmakingQueue_1.matchmakingQueue.getSoloQueue();
    const groups = new Map();
    soloQueue.forEach((player, index) => {
        // Pre-formed group — use their teamId as key directly
        if (player.teamId) {
            const key = player.teamId;
            if (!groups.has(key)) {
                groups.set(key, { players: [], indexes: [] });
            }
            groups.get(key).players.push(player);
            groups.get(key).indexes.push(index);
            return;
        }
        // Solo searching — find an existing group within stake tolerance
        let matchedKey = null;
        for (const [key, group] of groups.entries()) {
            const firstPlayer = group.players[0];
            const sameGame = firstPlayer.gameId === player.gameId;
            const sameTeamSize = firstPlayer.teamSize === player.teamSize;
            const stakeDiff = Math.abs(firstPlayer.stake - player.stake);
            const withinRange = stakeDiff <= TEAM_STAKE_TOLERANCE;
            const groupNotFull = group.players.length < player.teamSize;
            if (sameGame && sameTeamSize && withinRange && groupNotFull) {
                if (!firstPlayer.teamId || firstPlayer.teamId === "") {
                    matchedKey = key;
                    break;
                }
            }
        }
        if (matchedKey) {
            // Join existing group
            groups.get(matchedKey).players.push(player);
            groups.get(matchedKey).indexes.push(index);
        }
        else {
            // No compatible group found — create a new one
            const newKey = `${player.gameId}:${player.teamSize}:${player.playerId}`;
            groups.set(newKey, { players: [player], indexes: [index] });
        }
    });
    groups.forEach((group, key) => {
        const teamSize = group.players[0].teamSize;
        const currentCount = group.players.length;
        // ─── Alert existing players how many teammates found so far ─
        if (currentCount < teamSize) {
            group.players.forEach((player) => {
                if (player.socket) {
                    player.socket.send(JSON.stringify({
                        success: true,
                        event: wsEvents_1.WS_EVENTS.TEAM_FORMING,
                        data: {
                            found: currentCount,
                            needed: teamSize,
                            message: `Found ${currentCount} of ${teamSize} players for your team. Still looking for ${teamSize - currentCount} more...`,
                            players: group.players.map((p) => ({
                                id: p.playerId,
                                username: p.username,
                            })),
                        },
                    }));
                }
            });
            return; // not enough players yet — wait
        }
        // ─── Enough players found — alert the team ───────────────
        if (currentCount >= teamSize) {
            const teamPlayers = group.players.splice(0, teamSize);
            const teamIndexes = group.indexes.splice(0, teamSize);
            // Alert all team members their team is complete
            teamPlayers.forEach((player) => {
                if (player.socket) {
                    player.socket.send(JSON.stringify({
                        success: true,
                        event: wsEvents_1.WS_EVENTS.TEAM_COMPLETE,
                        data: {
                            message: `Your team is complete! Finding opponents now...`,
                            teammates: teamPlayers.map((p) => ({
                                id: p.playerId,
                                username: p.username,
                            })),
                        },
                    }));
                }
            });
            const team = {
                teamId: crypto_1.default.randomUUID(),
                players: teamPlayers,
                gameId: teamPlayers[0].gameId,
                stake: Math.min(...teamPlayers.map((p) => p.stake)),
                currency: teamPlayers[0].currency,
                teamSize: teamPlayers[0].teamSize,
            };
            matchmakingQueue_1.matchmakingQueue.removeSoloByIndexes(teamIndexes);
            matchmakingQueue_1.matchmakingQueue.addTeam(team);
            console.log(`Team formed: [${teamPlayers.map((p) => p.username).join(", ")}] — ${teamSize}v${teamSize}`);
        }
    });
}
// // ─── Step 2: Match two teams against each other ──────────────
function matchTeams() {
    const teamQueue = matchmakingQueue_1.matchmakingQueue.getTeamQueue();
    // ─── Pass 1: Exact stake match ──────────────────────────────
    for (let i = 0; i < teamQueue.length; i++) {
        for (let j = i + 1; j < teamQueue.length; j++) {
            const team1 = teamQueue[i];
            const team2 = teamQueue[j];
            const sameGame = team1.gameId === team2.gameId;
            const sameStake = team1.stake === team2.stake;
            const sameTeamSize = team1.teamSize === team2.teamSize;
            if (sameGame && sameStake && sameTeamSize) {
                console.log(`Exact team match: [${team1.players.map((p) => p.username).join(",")}] vs [${team2.players.map((p) => p.username).join(",")}] at ${team1.currency}${team1.stake}`);
                (0, matchFactory_1.proposeTeamMatch)(team1, team2, team1.stake);
                matchmakingQueue_1.matchmakingQueue.removeTeamsByIds(team1.teamId, team2.teamId);
                return;
            }
        }
    }
    // ─── Pass 2: Closest stake match ────────────────────────────
    let bestMatch = null;
    for (let i = 0; i < teamQueue.length; i++) {
        for (let j = i + 1; j < teamQueue.length; j++) {
            const team1 = teamQueue[i];
            const team2 = teamQueue[j];
            const sameGame = team1.gameId === team2.gameId;
            const sameTeamSize = team1.teamSize === team2.teamSize;
            const difference = Math.abs(team1.stake - team2.stake);
            if (sameGame && sameTeamSize && difference <= MAX_STAKE_DIFFERENCE) {
                if (!bestMatch || difference < bestMatch.difference) {
                    bestMatch = {
                        i,
                        j,
                        difference,
                        agreedStake: Math.min(team1.stake, team2.stake),
                    };
                }
            }
        }
    }
    if (bestMatch) {
        const team1 = teamQueue[bestMatch.i];
        const team2 = teamQueue[bestMatch.j];
        console.log(`Closest team match: [${team1.players.map((p) => p.username).join(",")}] vs [${team2.players.map((p) => p.username).join(",")}] → agreed ${team1.currency}${bestMatch.agreedStake}`);
        (0, matchFactory_1.proposeTeamMatch)(team1, team2, bestMatch.agreedStake);
        matchmakingQueue_1.matchmakingQueue.removeTeamsByIds(team1.teamId, team2.teamId);
    }
}
// Returns surviving teammates so wsServer can decide next steps
function handleTeamPlayerDisconnect(disconnectedPlayerId) {
    const soloQueue = matchmakingQueue_1.matchmakingQueue.getSoloQueue();
    const disconnectedPlayer = soloQueue.find((p) => p.playerId === disconnectedPlayerId);
    if (!disconnectedPlayer) {
        // Check team queue — player may have already formed a team
        const teammates = matchmakingQueue_1.matchmakingQueue.extractTeammatesOf(disconnectedPlayerId);
        if (teammates.length > 0) {
            // Notify teammates
            teammates.forEach((teammate) => {
                if (teammate.socket) {
                    teammate.socket.send(JSON.stringify({
                        success: true,
                        event: wsEvents_1.WS_EVENTS.TEAM_PLAYER_LEFT,
                        data: {
                            message: `A player left your team. Searching for a replacement...`,
                            remaining: teammates.map((p) => ({
                                id: p.playerId,
                                username: p.username,
                            })),
                        },
                    }));
                }
            });
            // Remove the broken team from teamQueue
            matchmakingQueue_1.matchmakingQueue.removePlayer(disconnectedPlayerId);
            // Re-add surviving teammates back to soloQueue
            teammates.forEach((teammate) => {
                matchmakingQueue_1.matchmakingQueue.addPlayer(teammate);
            });
            console.log(`Player left formed team. ${teammates.length} teammate(s) re-queued as solo.`);
            return teammates;
        }
        return [];
    }
    // ─── Player was still in soloQueue (team not yet formed) ─────
    const groupKey = disconnectedPlayer.teamId
        ? disconnectedPlayer.teamId
        : `${disconnectedPlayer.gameId}:${disconnectedPlayer.teamSize}:${disconnectedPlayer.stake}`;
    const teammates = soloQueue.filter((p) => {
        const theirKey = p.teamId
            ? p.teamId
            : `${p.gameId}:${p.teamSize}:${p.stake}`;
        return theirKey === groupKey && p.playerId !== disconnectedPlayerId;
    });
    // Notify remaining teammates
    teammates.forEach((teammate) => {
        if (teammate.socket) {
            teammate.socket.send(JSON.stringify({
                success: true,
                event: wsEvents_1.WS_EVENTS.TEAM_PLAYER_LEFT,
                data: {
                    message: `A player left your team. Still searching for ${disconnectedPlayer.teamSize - teammates.length} more player(s)...`,
                    remaining: teammates.map((p) => ({
                        id: p.playerId,
                        username: p.username,
                    })),
                },
            }));
        }
    });
    console.log(`${disconnectedPlayerId} left solo group. ${teammates.length} player(s) still searching.`);
    return teammates;
}
// console.log("TEAM QUEUE LENGTH:", teamQueue.length);
// console.log(
//   "TEAMS:",
//   teamQueue.map((t: any) => ({
//     id: t.teamId,
//     players: t.players.map((p: any) => p.username),
//   })),
// );
// ... res
//# sourceMappingURL=matchmakingService.js.map