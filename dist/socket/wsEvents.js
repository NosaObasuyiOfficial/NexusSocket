"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WS_EVENTS = void 0;
exports.WS_EVENTS = {
    // Client → Server
    JOIN_QUEUE: "join_queue",
    SOLO_PLAY: "solo_play",
    ACCEPT_MATCH: "accept_match",
    DECLINE_MATCH: "decline_match",
    IDENTIFY: "identify",
    // Server → Client
    MATCH_PROPOSAL: "match_proposal", // ← "do you accept this opponent?"
    MATCH_FOUND: "match_found", // ← both accepted, game starts
    MATCH_DECLINED: "match_declined", // ← someone declined, back to queue
    MATCH_ERROR: "match_error",
    PROPOSAL_ACCEPTED: "proposal_accepted",
    PLAYER_JOINED: "player_joined",
    OPPONENT_ACCEPTED: "opponent_accepted",
    TEAM_FORMING: "team_forming", // ← still looking for teammates
    TEAM_COMPLETE: "team_complete", // ← team is full, finding opponents
    TEAM_PLAYER_LEFT: "team_player_left",
    // ─── Private match (all sizes — one flow) ────────────────────
    PRIVATE_MATCH_REQUEST: "private_match_request",
    PRIVATE_MATCH_SENT: "private_match_sent",
    PRIVATE_MATCH_INCOMING: "private_match_incoming",
    PRIVATE_MATCH_ACCEPTED: "private_match_accepted",
    PRIVATE_MATCH_DECLINED: "private_match_declined",
    PRIVATE_MATCH_NOT_FOUND: "private_match_not_found",
    PRIVATE_MATCH_CANCEL: "private_match_cancel",
    PRIVATE_MATCH_TIMEOUT: "private_match_timeout",
};
//# sourceMappingURL=wsEvents.js.map