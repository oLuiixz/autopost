export default {
  async scheduled(controller, env) {
    const jobs = {
      "0 * * * *": "/api/cron/daily-summary",
      "5 * * * *": "/api/cron/weekly-summary",
      "0 */2 * * *": "/api/cron/check-anomalies",
      "15 * * * *": "/api/cron/sync-platforms",
    };

    const path = jobs[controller.cron];
    if (!path) {
      throw new Error(`Unconfigured cron expression: ${controller.cron}`);
    }

    if (!env.AUTOPOST_BASE_URL || !env.CRON_SECRET) {
      throw new Error("Missing AUTOPOST_BASE_URL or CRON_SECRET Worker secret");
    }

    const baseUrl = env.AUTOPOST_BASE_URL.replace(/\/+$/, "");
    const response = await fetch(`${baseUrl}${path}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${env.CRON_SECRET}`,
        Accept: "application/json",
      },
      redirect: "manual",
    });

    const responseText = await response.text();
    if (!response.ok) {
      console.error("AutoPost scheduled endpoint failed", {
        cron: controller.cron,
        path,
        status: response.status,
        response: responseText.slice(0, 1000),
      });
      throw new Error(`AutoPost job ${path} failed with HTTP ${response.status}`);
    }

    console.log("AutoPost scheduled endpoint completed", {
      cron: controller.cron,
      path,
      status: response.status,
      response: responseText.slice(0, 1000),
    });
  },
};
