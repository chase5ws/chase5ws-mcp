export const SHUTDOWN_MS = () => Math.max(500, Number(process.env.EASY_MCP_SHUTDOWN_MS) || 8000);

export function createHealth() {
  let draining = false;
  return {
    drain: () => { draining = true; },
    check: () => (draining ? { status: 503, body: { ok: false, draining: true } } : { status: 200, body: { ok: true } }),
  };
}

export function installShutdown(server, { timeoutMs = SHUTDOWN_MS(), onDrain = () => {}, onClose = () => {}, exit = (c) => process.exit(c), signals = ["SIGTERM", "SIGINT"], log = (m) => console.error(m) } = {}) {
  let started = null;
  const run = (signal) => {
    if (started) return started;
    log(`[easy-mcp] 收到 ${signal}，停止收新連線，等進行中的請求（最多 ${Math.round(timeoutMs / 1000)} 秒）`);
    started = new Promise((resolve) => {
      let finished = false;
      const finish = (code) => {
        if (finished) return;
        finished = true;
        clearInterval(poll);
        clearTimeout(limit);
        try { onClose(); } catch (e) { log(`[easy-mcp] 關閉時出錯：${e?.message || e}`); }
        resolve(code);
        exit(code);
      };
      try { onDrain(); } catch {}
      server.close(() => finish(0));
      const poll = setInterval(() => server.closeIdleConnections?.(), 100);
      const limit = setTimeout(() => {
        log("[easy-mcp] 等待逾時，強制關閉剩下的連線");
        server.closeAllConnections?.();
        finish(0);
      }, timeoutMs);
      server.closeIdleConnections?.();
    });
    return started;
  };
  const handlers = signals.map((s) => { const h = () => { run(s); }; process.on(s, h); return [s, h]; });
  run.uninstall = () => { for (const [s, h] of handlers) process.off(s, h); };
  return run;
}
