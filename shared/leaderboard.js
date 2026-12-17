window.GlobalLeaderboard = (() => {
  const SUPABASE_URL = "https://rbhylngiwceuczzikpeb.supabase.co";
  const SUPABASE_KEY = "sb_publishable_n9y0BgPU8aN5SQEwgUuXXA_v9r1ZOqH";

  const isConfigured = () =>
    SUPABASE_KEY && !SUPABASE_KEY.includes("PASTE_YOUR_");

  const headers = () => {
    const h = {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json"
    };
    // Only legacy JWT anon keys (eyJ...) belong in the Authorization header
    if (SUPABASE_KEY.startsWith("eyJ")) {
      h.Authorization = `Bearer ${SUPABASE_KEY}`;
    }
    return h;
  };

  async function getTop(gameId, { ascending = false, limit = 10 } = {}) {
    if (!isConfigured()) return null;
    try {
      const order = ascending ? "score.asc" : "score.desc";
      const url = `${SUPABASE_URL}/rest/v1/scores?game_id=eq.${encodeURIComponent(gameId)}&order=${order}&limit=${limit}`;
      const res = await fetch(url, { headers: headers() });
      if (!res.ok) {
        console.error("Leaderboard GET failed:", res.status, await res.text());
        return null;
      }
      return await res.json();
    } catch (err) {
      console.error("Leaderboard GET error:", err);
      return null;
    }
  }

  async function submit(gameId, playerName, score) {
    if (!isConfigured()) return false;
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/scores`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          game_id: gameId,
          player_name: (playerName || "Anonymous").trim().slice(0, 14) || "Anonymous",
          score
        })
      });
      if (!res.ok) {
        console.error("Leaderboard POST failed:", res.status, await res.text());
        return false;
      }
      return true;
    } catch (err) {
      console.error("Leaderboard POST error:", err);
      return false;
    }
  }

  return { getTop, submit, isConfigured };
})();