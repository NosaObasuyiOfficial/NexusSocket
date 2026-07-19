import crypto from "crypto";
import { QueuePlayer } from "../types/matchmaking.types";
import { WS_EVENTS } from "../socket/wsEvents";
import { pendingMatchStore } from "./pendingMatchStore";
import { matchmakingQueue } from "./matchmakingQueue";
import { Team } from "../types/matchmaking.types";
import { connectedPlayersStore } from "./connectedPlayersStore";
import { attemptMatchmaking } from "./matchmakingService";

const CONFIRM_TIMEOUT_MS = 60000;

// ─── Propose match to both teams ─────────────────────────────
export function proposeTeamMatch(
  team1: Team,
  team2: Team,
  agreedStake: number,
) {
  const matchId = crypto.randomUUID();

  const allPlayers = [...team1.players, ...team2.players];

  // Ensure everyone is still connected BEFORE proposing
  const disconnectedPlayer = allPlayers.find((player) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    return !connected || connected.socket.readyState !== connected.socket.OPEN;
  });

  if (disconnectedPlayer) {
    console.log(
      `Cannot propose match. ${disconnectedPlayer.username} disconnected.`,
    );

    handlePlayerDisconnect(disconnectedPlayer.playerId);
    return;
  }

  // Create timeout first
  const timeoutHandle = setTimeout(() => {
    handleTimeout(matchId);
  }, CONFIRM_TIMEOUT_MS);

  // IMPORTANT:
  // Store the pending match BEFORE sending proposals.
  pendingMatchStore.add({
    matchId,
    team1,
    team2,
    agreedStake,
    acceptedIds: [],
    timeoutHandle,
  });

  // Notify Team 1
  team1.players.forEach((player) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    connected.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_PROPOSAL,
        matchId,
        agreedStake,
        originalStake: player.stake,
        stakeDifference: player.stake - agreedStake,
        teamSize: team1.teamSize,
        myTeam: team1.players.map((p) => ({
          id: p.playerId,
          username: p.username,
        })),
        opponents: team2.players.map((p) => ({
          id: p.playerId,
          username: p.username,
        })),
        message:
          player.stake === agreedStake
            ? `Match found! ${team1.teamSize}v${team1.teamSize} — Stake: ${player.currency}${agreedStake}`
            : `Match found! ${team1.teamSize}v${team1.teamSize} — Agreed stake: ${player.currency}${agreedStake}`,
      }),
    );
  });

  // Notify Team 2
  team2.players.forEach((player) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    connected.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_PROPOSAL,
        matchId,
        agreedStake,
        originalStake: player.stake,
        stakeDifference: player.stake - agreedStake,
        teamSize: team2.teamSize,
        myTeam: team2.players.map((p) => ({
          id: p.playerId,
          username: p.username,
        })),
        opponents: team1.players.map((p) => ({
          id: p.playerId,
          username: p.username,
        })),
        message:
          player.stake === agreedStake
            ? `Match found! ${team2.teamSize}v${team2.teamSize} — Stake: ${player.currency}${agreedStake}`
            : `Match found! ${team2.teamSize}v${team2.teamSize} — Agreed stake: ${player.currency}${agreedStake}`,
      }),
    );
  });

  console.log(
    `Match proposed: ${matchId} — ${team1.teamSize}v${team1.teamSize} at ${team1.currency}${agreedStake}`,
  );
}





// ─── Create match when all players accepted ──────────────────
export function createMatch(pending: any) {
  const { matchId, team1, team2, agreedStake } = pending;

  const totalPlayers = team1.teamSize * 2;

  const allPlayers = [...team1.players, ...team2.players];

  // Final validation before starting the match
  const disconnectedPlayer = allPlayers.find((player) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    return !connected || connected.socket.readyState !== connected.socket.OPEN;
  });

  if (disconnectedPlayer) {
    console.log(
      `Aborting match ${matchId} — ${disconnectedPlayer.username} disconnected before match start`,
    );

    handlePlayerDisconnect(disconnectedPlayer.playerId);
    return;
  }

  // Remove immediately.
  // This clears timeout and prevents any further
  // timeout/decline/disconnect race on this pending match.
  pendingMatchStore.remove(matchId);

  const players = [
    ...team1.players.map((p: any) => ({
      id: p.playerId,
      username: p.username,
      team: 1,
      walletId: p.walletId,
    })),
    ...team2.players.map((p: any) => ({
      id: p.playerId,
      username: p.username,
      team: 2,
      walletId: p.walletId
    })),
  ];

  // Notify Team 1
  team1.players.forEach((player: any) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    connected.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_FOUND,
        matchId,
        stake: agreedStake,
        gameId: player.gameId,
        currency: player.currency,
        teamSize: team1.teamSize,
        me: {
          id: player.playerId,
          username: player.username,
          team: 1,
        },
        // opponent: {
        //   id: team2.players[0].playerId,
        //   username: team2.players[0].username,
        //   team: 2,
        // },
        myTeam: team1.players.map((p: any) => ({
          id: p.playerId,
          username: p.username,
        })),
        opponentTeam: team2.players.map((p: any) => ({
          id: p.playerId,
          username: p.username,
        })),
        players,
      }),
    );
  });

  // Notify Team 2
  team2.players.forEach((player: any) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    connected.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_FOUND,
        matchId,
        stake: agreedStake,
        gameId: player.gameId,
        currency: player.currency,
        teamSize: team2.teamSize,
        me: {
          id: player.playerId,
          username: player.username,
          team: 2,
        },
        // opponent: {
        //   id: team1.players[0].playerId,
        //   username: team1.players[0].username,
        //   team: 1,
        // },
        myTeam: team2.players.map((p: any) => ({
          id: p.playerId,
          username: p.username,
        })),
        opponentTeam: team1.players.map((p: any) => ({
          id: p.playerId,
          username: p.username,
        })),
        players,
      }),
    );
  });

  console.log(
    `Match started: ${matchId} — ${team1.teamSize}v${team1.teamSize} at ${team1.currency}${agreedStake} (${totalPlayers} players total)`,
  );
}



export function createSoloMatch(player: any) {
  const matchId = crypto.randomUUID();
  if (player.socket) {
    player.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_FOUND,
        matchId,
        stake: 0,
        gameId: player.gameId,
        currency: player.currency,
        teamSize: 0,
        me: { id: player.playerId, username: player.username },
      }),
    );
  }
}

// ─── Handle accept ───────────────────────────────────────────
export function handleAccept(
  matchId: string,
  playerId: string,
  username: string,
  socket: any,
) {
  const pending = pendingMatchStore.get(matchId);
  if (!pending) return;

  // ─── Guard: ignore if player already disconnected ────────────
  const connected = connectedPlayersStore.getById(playerId);

  if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
    console.log(`Ignoring accept from disconnected player ${playerId}`);
    return;
  }

  // ─── Guard: no duplicate accepts ─────────────────────────────
  if (pending.acceptedIds.includes(playerId)) return;

  pending.acceptedIds.push(playerId);

  const totalNeeded = pending.team1.teamSize * 2;
  const totalAccepted = pending.acceptedIds.length;

  console.log(`${username} accepted (${totalAccepted}/${totalNeeded})`);

  if (totalAccepted < totalNeeded) {
    socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.PROPOSAL_ACCEPTED,
        data: {
          matchId,
          playerId,
          accepted: totalAccepted,
          total: totalNeeded,
          message: `Waiting for ${totalNeeded - totalAccepted} more player(s) to accept...`,
        },
      }),
    );

    const allPlayers = [...pending.team1.players, ...pending.team2.players];
    allPlayers.forEach((player: any) => {
      const connected = connectedPlayersStore.getById(player.playerId);

      if (
        player.playerId === playerId ||
        !connected ||
        connected.socket.readyState !== connected.socket.OPEN
      ) {
        return;
      }

      connected.socket.send(
        JSON.stringify({
          success: true,
          event: WS_EVENTS.OPPONENT_ACCEPTED,
          data: {
            matchId,
            accepted: totalAccepted,
            total: totalNeeded,
            acceptedBy: { playerId, username },
            message: `${username} accepted. ${totalNeeded - totalAccepted} player(s) remaining...`,
          },
        }),
      );
    });
  }

  if (totalAccepted === totalNeeded) {
    createMatch(pending);
  }
}

export function handleDecline(
  matchId: string,
  playerId: string,
  username: string,
) {
  const pending = pendingMatchStore.get(matchId);

  if (!pending) return;

  const allPlayers = [...pending.team1.players, ...pending.team2.players];

  // Notify connected players
  allPlayers.forEach((player) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    connected.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_DECLINED,
        reason:
          player.playerId === playerId
            ? "You declined the match"
            : `${username} declined the match`,
      }),
    );
  });

  // Cancel timeout immediately
  pendingMatchStore.remove(matchId);

  // Requeue survivors
  allPlayers.forEach((player) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (
      player.playerId === playerId ||
      !connected ||
      connected.socket.readyState !== connected.socket.OPEN
    ) {
      return;
    }

    matchmakingQueue.addPlayer(player);
  });

  setImmediate(() => {
    attemptMatchmaking();
  });
}



function handleTimeout(matchId: string) {
  const pending = pendingMatchStore.get(matchId);

  if (!pending) return;

  const allPlayers = [...pending.team1.players, ...pending.team2.players];

  // Notify connected players
  allPlayers.forEach((player: QueuePlayer) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    const accepted = pending.acceptedIds.includes(player.playerId);

    connected.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_DECLINED,
        reason: accepted
          ? "Not all players responded in time. Finding a new match..."
          : "Match confirmation timed out. Finding a new match...",
      }),
    );
  });

  // Requeue connected players
  allPlayers.forEach((player: QueuePlayer) => {
    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    matchmakingQueue.addPlayer(player);
  });

  pendingMatchStore.remove(matchId);

  setImmediate(() => {
    attemptMatchmaking();
  });
}




export function handlePlayerDisconnect(disconnectedPlayerId: string): boolean {
  const pending = pendingMatchStore.getByPlayerId(disconnectedPlayerId);

  if (!pending) return false;

  const allPlayers = [...pending.team1.players, ...pending.team2.players];

  // Remove immediately.
  // This clears the timeout before anything else happens.
  pendingMatchStore.remove(pending.matchId);

  // Notify surviving players
  allPlayers.forEach((player: QueuePlayer) => {
    if (player.playerId === disconnectedPlayerId) return;

    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== WebSocket.OPEN) {
      return;
    }

    connected.socket.send(
      JSON.stringify({
        success: true,
        event: WS_EVENTS.MATCH_DECLINED,
        reason: "A player disconnected. Finding a new match...",
      }),
    );
  });

  // Requeue surviving players
  allPlayers.forEach((player: QueuePlayer) => {
    if (player.playerId === disconnectedPlayerId) return;

    const connected = connectedPlayersStore.getById(player.playerId);

    if (!connected || connected.socket.readyState !== connected.socket.OPEN) {
      return;
    }

    matchmakingQueue.addPlayer(player);

    console.log(`Re-queued ${player.username} after teammate disconnect`);
  });

  return true;
}



