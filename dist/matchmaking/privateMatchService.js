"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.handlePrivateMatchRequest = handlePrivateMatchRequest;
exports.handlePrivateMatchAccept = handlePrivateMatchAccept;
exports.handlePrivateMatchDecline = handlePrivateMatchDecline;
exports.handlePrivateMatchTimeout = handlePrivateMatchTimeout;
exports.handleCancelPrivateMatch = handleCancelPrivateMatch;
exports.handlePrivateMatchDisconnect = handlePrivateMatchDisconnect;
const crypto_1 = __importDefault(require("crypto"));
const wsEvents_1 = require("../socket/wsEvents");
const privateMatchStore_1 = require("./privateMatchStore");
const privateMatchHelpers_1 = require("./privateMatchHelpers");
const PRIVATE_MATCH_TIMEOUT_MS = 120 * 1000;
function handlePrivateMatchRequest(data, senderSocket) {
    const { gameId, stake, currency, teamSize, challengerUsername, challengerTeam, opponentTeam, } = data;
    // ─────────────────────────────────────────────────────────────
    // Validate declared team sizes
    // ─────────────────────────────────────────────────────────────
    if (challengerTeam.length !== teamSize || opponentTeam.length !== teamSize) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: `Both teams must contain exactly ${teamSize} player(s).`,
        }));
        return;
    }
    // ─────────────────────────────────────────────────────────────
    // Prevent duplicate usernames within each team
    // ─────────────────────────────────────────────────────────────
    if ((0, privateMatchHelpers_1.hasDuplicateUsernames)(challengerTeam)) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: "Your team contains duplicate players.",
        }));
        return;
    }
    if ((0, privateMatchHelpers_1.hasDuplicateUsernames)(opponentTeam)) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: "Opponent team contains duplicate players.",
        }));
        return;
    }
    // ─────────────────────────────────────────────────────────────
    // Resolve usernames into connected QueuePlayers
    // ─────────────────────────────────────────────────────────────
    const { resolved: resolvedChallengers, offline: offlineChallengers } = (0, privateMatchHelpers_1.resolvePlayers)(challengerTeam);
    const { resolved: resolvedOpponents, offline: offlineOpponents } = (0, privateMatchHelpers_1.resolvePlayers)(opponentTeam);
    if (offlineChallengers.length > 0) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: `Your team ${offlineChallengers.length > 1 ? "members are" : "member is"} not online: ${offlineChallengers.join(", ")}`,
        }));
        return;
    }
    if (offlineOpponents.length > 0) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: `${offlineOpponents.length > 1 ? "These opponents are" : "This opponent is"} not online: ${offlineOpponents.join(", ")}`,
        }));
        return;
    }
    // ─────────────────────────────────────────────────────────────
    // Ensure nobody exists on both teams
    // ─────────────────────────────────────────────────────────────
    const duplicates = (0, privateMatchHelpers_1.getDuplicatePlayers)(resolvedChallengers, resolvedOpponents);
    if (duplicates.length > 0) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: `${duplicates
                .map((p) => p.username)
                .join(", ")} cannot appear on both teams.`,
        }));
        return;
    }
    // ─────────────────────────────────────────────────────────────
    // Verify everyone is still connected
    // (protects against disconnects during resolvePlayers())
    // ─────────────────────────────────────────────────────────────
    const allPlayers = (0, privateMatchHelpers_1.flattenTeams)(resolvedChallengers, resolvedOpponents);
    const disconnectedPlayers = (0, privateMatchHelpers_1.getDisconnectedPlayers)(allPlayers);
    if (disconnectedPlayers.length > 0) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: `Player(s) disconnected: ${disconnectedPlayers
                .map((p) => p.username)
                .join(", ")}`,
        }));
        return;
    }
    // ─────────────────────────────────────────────────────────────
    // Prevent players already involved in another private request
    // ─────────────────────────────────────────────────────────────
    const busyPlayers = allPlayers.filter((player) => privateMatchStore_1.privateMatchStore.hasPlayer(player.playerId));
    if (busyPlayers.length > 0) {
        senderSocket.send(JSON.stringify({
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_NOT_FOUND,
            message: `Player(s) already have a pending private challenge: ${busyPlayers
                .map((p) => p.username)
                .join(", ")}`,
        }));
        return;
    }
    // ─────────────────────────────────────────────────────────────
    // Build lookup indexes (used throughout the request lifecycle)
    // ─────────────────────────────────────────────────────────────
    const playerTeamIndex = new Map();
    const playerIndex = new Map();
    for (const player of resolvedChallengers) {
        playerTeamIndex.set(player.playerId, "challenger");
        playerIndex.set(player.playerId, player);
    }
    for (const player of resolvedOpponents) {
        playerTeamIndex.set(player.playerId, "opponent");
        playerIndex.set(player.playerId, player);
    }
    // ─────────────────────────────────────────────────────────────
    // Create request
    // ─────────────────────────────────────────────────────────────
    const requestId = crypto_1.default.randomUUID();
    const timeoutHandle = setTimeout(() => {
        handlePrivateMatchTimeout(requestId);
    }, PRIVATE_MATCH_TIMEOUT_MS);
    // Store BEFORE sending notifications.
    // This prevents ACCEPT arriving before persistence.
    privateMatchStore_1.privateMatchStore.add({
        requestId,
        gameId,
        stake,
        currency,
        teamSize,
        challengerTeam: resolvedChallengers,
        opponentTeam: resolvedOpponents,
        challengerTeamAccepted: new Set(resolvedChallengers
            .filter((p) => p.username === challengerUsername)
            .map((p) => p.playerId)),
        opponentTeamAccepted: new Set(),
        acceptedCount: 1,
        playerTeamIndex,
        playerIndex,
        timeoutHandle,
    });
    // ============================================================
    // PART 2 — Notify both teams
    // ============================================================
    const challengerTeamInfo = resolvedChallengers.map((player) => ({
        id: player.playerId,
        username: player.username,
    }));
    const opponentTeamInfo = resolvedOpponents.map((player) => ({
        id: player.playerId,
        username: player.username,
    }));
    const gameInitiator = {
        success: true,
        event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_SENT,
        requestId,
        gameId,
        stake,
        currency,
        teamSize,
        challengerTeam: challengerTeamInfo,
        opponentTeam: opponentTeamInfo,
        expiresIn: PRIVATE_MATCH_TIMEOUT_MS / 1000,
        message: teamSize === 1
            ? `Challenge sent to ${resolvedOpponents[0]?.username}. Waiting for response...`
            : `Challenge sent! Waiting for all players to accept (${teamSize}v${teamSize}).`,
    };
    const challengerPayload = {
        success: true,
        event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_INCOMING,
        requestId,
        gameId,
        stake,
        currency,
        teamSize,
        challengerTeam: challengerTeamInfo,
        opponentTeam: opponentTeamInfo,
        expiresIn: PRIVATE_MATCH_TIMEOUT_MS / 1000,
        message: teamSize === 1
            ? `Challenge sent to ${resolvedOpponents[0]?.username}. Waiting for response...`
            : `Challenge sent! Waiting for opponent team to accept (${teamSize}v${teamSize}).`,
    };
    const opponentPayload = {
        success: true,
        event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_INCOMING,
        requestId,
        gameId,
        stake,
        currency,
        teamSize,
        challengerTeam: challengerTeamInfo,
        opponentTeam: opponentTeamInfo,
        expiresIn: PRIVATE_MATCH_TIMEOUT_MS / 1000,
        message: teamSize === 1
            ? `${challengerUsername} challenged you to a 1v1! Stake: ${currency}${stake}`
            : `${challengerUsername}'s team challenged your team to a ${teamSize}v${teamSize}! Stake: ${currency}${stake}`,
    };
    // ============================================================
    // Notify challenger team
    // ============================================================
    const challengerInitiator = resolvedChallengers.filter((p) => p.username.toLowerCase() === challengerUsername.toLowerCase());
    const otherChallengers = resolvedChallengers.filter((p) => p.username.toLowerCase() !== challengerUsername.toLocaleLowerCase());
    (0, privateMatchHelpers_1.notifyPlayers)(otherChallengers, challengerPayload);
    // ============================================================
    // Notify opponent team
    // ============================================================
    (0, privateMatchHelpers_1.notifyPlayers)(resolvedOpponents, opponentPayload);
    (0, privateMatchHelpers_1.notifyPlayers)(challengerInitiator, gameInitiator);
    // ============================================================
    // Verify request wasn't invalidated during notification.
    // (Very rare race condition protection.)
    // ============================================================
    const storedRequest = privateMatchStore_1.privateMatchStore.get(requestId);
    if (!storedRequest) {
        return;
    }
    // If anyone disconnected while notifications were being sent,
    // immediately cancel the request.
    const disconnectedAfterCreate = (0, privateMatchHelpers_1.getDisconnectedPlayers)((0, privateMatchHelpers_1.flattenTeams)(resolvedChallengers, resolvedOpponents));
    if (disconnectedAfterCreate.length > 0) {
        console.log(`Private match ${requestId} cancelled during creation because ${disconnectedAfterCreate
            .map((p) => p.username)
            .join(", ")} disconnected.`);
        privateMatchStore_1.privateMatchStore.remove(requestId);
        (0, privateMatchHelpers_1.notifyPlayers)((0, privateMatchHelpers_1.flattenTeams)(resolvedChallengers, resolvedOpponents), {
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_CANCEL,
            requestId,
            message: "A player disconnected before the challenge could be delivered.",
        });
        return;
    }
    // ============================================================
    // Success
    // ============================================================
    console.log(`Private match created (${teamSize}v${teamSize})`);
    console.log(`[${resolvedChallengers
        .map((p) => p.username)
        .join(", ")}]  VS  [${resolvedOpponents
        .map((p) => p.username)
        .join(", ")}]`);
    console.log(`Request ID: ${requestId}`);
}
function createPrivateMatch(match) {
    const { requestId, gameId, stake, currency, teamSize, challengerTeam, opponentTeam, } = match;
    // ------------------------------------------------------------
    // Final safety check
    // Someone could disconnect between the last ACCEPT
    // and this function executing.
    // ------------------------------------------------------------
    const everyone = (0, privateMatchHelpers_1.flattenTeams)(challengerTeam, opponentTeam);
    const disconnected = (0, privateMatchHelpers_1.getDisconnectedPlayers)(everyone);
    if (disconnected.length > 0) {
        console.log(`Aborting private match ${requestId}. ${disconnected
            .map((p) => p.username)
            .join(", ")} disconnected before match creation.`);
        handlePrivateMatchDisconnect(disconnected[0].playerId);
        return;
    }
    const matchId = crypto_1.default.randomUUID();
    // ------------------------------------------------------------
    // Build payload once
    // ------------------------------------------------------------
    const challengerTeamInfo = challengerTeam.map((player) => ({
        id: player.playerId,
        username: player.username,
    }));
    const opponentTeamInfo = opponentTeam.map((player) => ({
        id: player.playerId,
        username: player.username,
    }));
    const players = [
        ...challengerTeam.map((player) => ({
            id: player.playerId,
            username: player.username,
            walletId: player.walletInfo?.find((wallet) => wallet.wallet_currency.toUpperCase() === currency.toUpperCase())?.walletId,
            team: 1,
        })),
        ...opponentTeam.map((player) => ({
            id: player.playerId,
            username: player.username,
            walletId: player.walletInfo?.find((wallet) => wallet.wallet_currency.toUpperCase() === currency.toUpperCase())?.walletId,
            team: 2,
        })),
    ];
    // ------------------------------------------------------------
    // Notify everyone
    // ------------------------------------------------------------
    for (const player of challengerTeam) {
        (0, privateMatchHelpers_1.sendToPlayer)(player.playerId, {
            success: true,
            event: wsEvents_1.WS_EVENTS.MATCH_FOUND,
            matchId,
            stake,
            currency,
            gameId,
            teamSize,
            me: {
                id: player.playerId,
                username: player.username,
                team: 1,
            },
            myTeam: challengerTeamInfo,
            opponentTeam: opponentTeamInfo,
            players,
        });
    }
    for (const player of opponentTeam) {
        (0, privateMatchHelpers_1.sendToPlayer)(player.playerId, {
            success: true,
            event: wsEvents_1.WS_EVENTS.MATCH_FOUND,
            matchId,
            stake,
            currency,
            gameId,
            teamSize,
            me: {
                id: player.playerId,
                username: player.username,
                team: 2,
            },
            myTeam: opponentTeamInfo,
            opponentTeam: challengerTeamInfo,
            players,
        });
    }
    // ------------------------------------------------------------
    // Cleanup
    // ------------------------------------------------------------
    privateMatchStore_1.privateMatchStore.remove(requestId);
    console.log(`Private match started: ${matchId}`);
    console.log(`[${challengerTeam.map((p) => p.username).join(", ")}] VS [${opponentTeam
        .map((p) => p.username)
        .join(", ")}]`);
    console.log(`${teamSize}v${teamSize} • ${currency}${stake}`);
}
function handlePrivateMatchAccept(data) {
    const { requestId, playerId, username } = data;
    const match = privateMatchStore_1.privateMatchStore.get(requestId);
    if (!match)
        return;
    // ────────────────────────────────────────────────────────────
    // Ignore accepts from disconnected players
    // ────────────────────────────────────────────────────────────
    if (!(0, privateMatchHelpers_1.isPlayerConnected)(playerId)) {
        console.log(`Ignoring accept from disconnected player ${playerId}`);
        return;
    }
    // ────────────────────────────────────────────────────────────
    // Determine which team this player belongs to
    // O(1)
    // ────────────────────────────────────────────────────────────
    const side = match.playerTeamIndex.get(playerId);
    if (!side) {
        console.log(`Player ${playerId} is not part of request ${requestId}`);
        return;
    }
    // ────────────────────────────────────────────────────────────
    // Prevent duplicate accepts
    // O(1)
    // ────────────────────────────────────────────────────────────
    const acceptedSet = side === "challenger"
        ? match.challengerTeamAccepted
        : match.opponentTeamAccepted;
    if (acceptedSet.has(playerId)) {
        return;
    }
    acceptedSet.add(playerId);
    match.acceptedCount++;
    const totalNeeded = match.teamSize * 2;
    const remaining = totalNeeded - match.acceptedCount;
    console.log(`${username} accepted private match ${requestId} (${match.acceptedCount}/${totalNeeded})`);
    // ────────────────────────────────────────────────────────────
    // Tell accepting player
    // ────────────────────────────────────────────────────────────
    (0, privateMatchHelpers_1.sendToPlayer)(playerId, {
        success: true,
        event: wsEvents_1.WS_EVENTS.PROPOSAL_ACCEPTED,
        data: {
            requestId,
            accepted: match.acceptedCount,
            total: totalNeeded,
            remaining,
            message: remaining === 0
                ? "All players accepted! Starting match..."
                : `Waiting for ${remaining} more player(s) to accept...`,
        },
    });
    // ────────────────────────────────────────────────────────────
    // Notify everyone else
    // ────────────────────────────────────────────────────────────
    const everyone = (0, privateMatchHelpers_1.flattenTeams)(match.challengerTeam, match.opponentTeam);
    (0, privateMatchHelpers_1.notifyPlayers)(everyone.filter((player) => player.playerId !== playerId), {
        success: true,
        event: wsEvents_1.WS_EVENTS.OPPONENT_ACCEPTED,
        data: {
            requestId,
            accepted: match.acceptedCount,
            total: totalNeeded,
            remaining,
            acceptedBy: {
                playerId,
                username,
            },
            challengerAccepted: Array.from(match.challengerTeamAccepted),
            opponentAccepted: Array.from(match.opponentTeamAccepted),
            message: remaining === 0
                ? "Everyone accepted. Starting match..."
                : `${username} accepted. Waiting for ${remaining} more player(s).`,
        },
    });
    // ────────────────────────────────────────────────────────────
    // Final safety check
    // Someone may have disconnected while accepting.
    // ────────────────────────────────────────────────────────────
    const disconnected = (0, privateMatchHelpers_1.getDisconnectedPlayers)(everyone);
    if (disconnected.length > 0) {
        console.log(`Private match ${requestId} cancelled because ${disconnected
            .map((p) => p.username)
            .join(", ")} disconnected during acceptance.`);
        handlePrivateMatchDisconnect(disconnected[0].playerId);
        return;
    }
    // ────────────────────────────────────────────────────────────
    // Everyone accepted
    // ────────────────────────────────────────────────────────────
    if (match.acceptedCount === totalNeeded) {
        createPrivateMatch(match);
    }
}
function handlePrivateMatchDecline(data) {
    const { requestId, playerId, username } = data;
    const match = privateMatchStore_1.privateMatchStore.get(requestId);
    if (!match) {
        return;
    }
    // ────────────────────────────────────────────────────────────
    // Remove first.
    // This clears the timeout immediately and prevents any race
    // with handlePrivateMatchTimeout().
    // ────────────────────────────────────────────────────────────
    privateMatchStore_1.privateMatchStore.remove(requestId);
    const everyone = (0, privateMatchHelpers_1.flattenTeams)(match.challengerTeam, match.opponentTeam);
    console.log(`${username} declined private match ${requestId}`);
    // ────────────────────────────────────────────────────────────
    // Notify connected players only
    // ────────────────────────────────────────────────────────────
    for (const player of everyone) {
        (0, privateMatchHelpers_1.sendToPlayer)(player.playerId, {
            success: true,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_DECLINED,
            requestId,
            declinedBy: {
                playerId,
                username,
            },
            message: player.playerId === playerId
                ? "You declined the private match."
                : `${username} declined the private match.`,
        });
    }
    console.log(`Private match ${requestId} cancelled.`);
}
function handlePrivateMatchTimeout(requestId) {
    const match = privateMatchStore_1.privateMatchStore.get(requestId);
    if (!match) {
        return;
    }
    // ────────────────────────────────────────────────────────────
    // Remove immediately.
    // This clears the timeout and prevents any race with
    // decline/disconnect handlers.
    // ────────────────────────────────────────────────────────────
    privateMatchStore_1.privateMatchStore.remove(requestId);
    const everyone = (0, privateMatchHelpers_1.flattenTeams)(match.challengerTeam, match.opponentTeam);
    const challengerAccepted = match.challengerTeamAccepted;
    const opponentAccepted = match.opponentTeamAccepted;
    console.log(`Private match ${requestId} timed out.`);
    // ────────────────────────────────────────────────────────────
    // Notify connected players only
    // ────────────────────────────────────────────────────────────
    for (const player of everyone) {
        if (!(0, privateMatchHelpers_1.isPlayerConnected)(player.playerId)) {
            continue;
        }
        const accepted = challengerAccepted.has(player.playerId) ||
            opponentAccepted.has(player.playerId);
        (0, privateMatchHelpers_1.sendToPlayer)(player.playerId, {
            success: true,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_TIMEOUT,
            requestId,
            accepted,
            acceptedPlayers: {
                challenger: challengerAccepted,
                opponent: opponentAccepted,
            },
            message: accepted
                ? "Not all players accepted before the timeout. The challenge has expired."
                : "Private match request expired before everyone accepted.",
        });
    }
    console.log(`Private match ${requestId} removed from store.`);
}
function handleCancelPrivateMatch(data) {
    const { requestId, playerId, username } = data;
    const match = privateMatchStore_1.privateMatchStore.get(requestId);
    if (!match) {
        return;
    }
    // ------------------------------------------------------------
    // Only challenger team can cancel
    // ------------------------------------------------------------
    const side = match.playerTeamIndex.get(playerId);
    if (side !== "challenger") {
        console.log("HERE");
        (0, privateMatchHelpers_1.sendToPlayer)(playerId, {
            success: false,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_CANCEL,
            requestId,
            message: "Only the challenger can cancel this private match.",
        });
        return;
    }
    // ------------------------------------------------------------
    // Remove immediately.
    // Clears timeout and prevents timeout race.
    // ------------------------------------------------------------
    privateMatchStore_1.privateMatchStore.remove(requestId);
    const everyone = (0, privateMatchHelpers_1.flattenTeams)(match.challengerTeam, match.opponentTeam);
    console.log(`${username} cancelled private match ${requestId}`);
    // ------------------------------------------------------------
    // Notify everyone
    // ------------------------------------------------------------
    (0, privateMatchHelpers_1.notifyPlayers)(everyone, {
        success: true,
        event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_CANCEL,
        requestId,
        cancelledBy: {
            playerId,
            username,
        },
        message: `${username} cancelled the private match.`,
    });
    console.log(`Private match ${requestId} cancelled.`);
}
function handlePrivateMatchDisconnect(playerId) {
    const match = privateMatchStore_1.privateMatchStore.getByPlayerId(playerId);
    if (!match) {
        return false;
    }
    // ------------------------------------------------------------
    // Remove FIRST.
    // This clears the timeout immediately and prevents any race
    // with Accept / Decline / Timeout.
    // ------------------------------------------------------------
    privateMatchStore_1.privateMatchStore.remove(match.requestId);
    const everyone = (0, privateMatchHelpers_1.flattenTeams)(match.challengerTeam, match.opponentTeam);
    const disconnectedPlayer = match.playerIndex.get(playerId);
    console.log(`Player ${disconnectedPlayer?.username ?? playerId} disconnected during private match ${match.requestId}`);
    // ------------------------------------------------------------
    // Notify surviving connected players only.
    // ------------------------------------------------------------
    for (const player of everyone) {
        if (player.playerId === playerId) {
            continue;
        }
        (0, privateMatchHelpers_1.sendToPlayer)(player.playerId, {
            success: true,
            event: wsEvents_1.WS_EVENTS.PRIVATE_MATCH_CANCEL,
            requestId: match.requestId,
            disconnectedPlayer: {
                playerId,
                username: disconnectedPlayer?.username,
            },
            message: disconnectedPlayer?.username
                ? `${disconnectedPlayer.username} disconnected. Private match cancelled.`
                : "A player disconnected. Private match cancelled.",
        });
    }
    console.log(`Private match ${match.requestId} cancelled because of disconnect.`);
    return true;
}
//# sourceMappingURL=privateMatchService.js.map