import { Resend } from "resend";

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

interface DigestData {
  userName: string;
  email: string;
  subRoleName: string;
  weekNumber: number;
  totalWeeks: number;
  focusSkill: string;
  objectives: string[];
  activities: Array<{
    title: string;
    activityType: string;
    timeEstimate: number;
  }>;
  completedThisWeek: number;
  totalThisWeek: number;
  overallProgressPct: number;
}

export async function sendWeeklyDigest(data: DigestData) {
  const totalTime = data.activities.reduce((sum, a) => sum + a.timeEstimate, 0);
  const progressBar = buildProgressBar(data.overallProgressPct);
  const isBehind = data.completedThisWeek === 0 && data.weekNumber > 1;

  const activityList = data.activities
    .map(
      (a) =>
        `<li style="margin: 8px 0; color: #374151; font-size: 14px;">
          <strong>${a.activityType === "exercise" ? "✏️" : a.activityType === "watch" ? "▶️" : "📖"} ${a.title}</strong>
          <span style="color: #9CA3AF; margin-left: 8px;">${a.timeEstimate} min</span>
        </li>`
    )
    .join("");

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width">
      <title>Your PathPM Week ${data.weekNumber} Plan</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #F9FAFB; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
      <div style="max-width: 560px; margin: 0 auto; padding: 40px 20px;">
        <!-- Header -->
        <div style="margin-bottom: 32px;">
          <h1 style="font-size: 20px; font-weight: 700; color: #111827; margin: 0;">PathPM</h1>
          <p style="font-size: 14px; color: #6B7280; margin: 4px 0 0 0;">Your ${data.subRoleName} journey</p>
        </div>

        <!-- Week card -->
        <div style="background: white; border-radius: 16px; border: 1px solid #E5E7EB; padding: 24px; margin-bottom: 20px;">
          <p style="font-size: 12px; font-weight: 600; color: #6B7280; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 8px 0;">
            Week ${data.weekNumber} of ${data.totalWeeks}
          </p>
          <h2 style="font-size: 20px; font-weight: 700; color: #111827; margin: 0 0 4px 0;">
            This week: ${data.focusSkill.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())}
          </h2>
          <p style="font-size: 14px; color: #6B7280; margin: 0 0 16px 0;">${totalTime} minutes total</p>

          <!-- Objectives -->
          <div style="background: #F0F4FF; border-radius: 10px; padding: 12px 16px; margin-bottom: 20px;">
            <p style="font-size: 11px; font-weight: 600; color: #4F63D2; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 8px 0;">This week's goals</p>
            ${data.objectives.map((obj) => `<p style="font-size: 13px; color: #2D3A8C; margin: 4px 0;">· ${obj}</p>`).join("")}
          </div>

          <!-- Activities -->
          <p style="font-size: 12px; font-weight: 600; color: #6B7280; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 8px 0;">Your activities</p>
          <ul style="margin: 0; padding: 0 0 0 16px;">
            ${activityList}
          </ul>
        </div>

        <!-- Progress -->
        <div style="background: white; border-radius: 12px; border: 1px solid #E5E7EB; padding: 16px 20px; margin-bottom: 20px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 13px; color: #374151; font-weight: 500;">Overall progress</span>
            <span style="font-size: 13px; font-weight: 700; color: #4F63D2;">${data.overallProgressPct}%</span>
          </div>
          <div style="height: 6px; background: #E5E7EB; border-radius: 100px; overflow: hidden;">
            <div style="height: 100%; width: ${data.overallProgressPct}%; background: #4F63D2; border-radius: 100px;"></div>
          </div>
        </div>

        ${isBehind ? `
        <!-- Behind nudge -->
        <div style="background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 12px; padding: 16px 20px; margin-bottom: 20px;">
          <p style="font-size: 14px; color: #92400E; margin: 0;">
            <strong>Quick check-in:</strong> Looks like you haven't started this week's plan yet. Even 30 minutes makes a difference. What's one activity you can do today?
          </p>
        </div>
        ` : ""}

        <!-- CTA -->
        <div style="text-align: center; margin-bottom: 32px;">
          <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "https://pathpm.in"}/dashboard"
             style="display: inline-block; background: #4F63D2; color: white; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 10px; text-decoration: none;">
            Open PathPM →
          </a>
        </div>

        <!-- Footer -->
        <p style="font-size: 12px; color: #9CA3AF; text-align: center; margin: 0;">
          PathPM · PM Career Navigation Platform<br>
          <a href="${process.env.NEXT_PUBLIC_APP_URL ?? "https://pathpm.in"}/settings" style="color: #9CA3AF;">Unsubscribe from weekly emails</a>
        </p>
      </div>
    </body>
    </html>
  `;

  const subject = isBehind
    ? `Week ${data.weekNumber}: Let's get back on track — ${data.focusSkill.replace(/_/g, " ")} awaits`
    : `Week ${data.weekNumber}: ${data.focusSkill.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())} — ${totalTime}min this week`;

  const { error } = await getResend().emails.send({
    from: `PathPM <${process.env.RESEND_FROM_EMAIL ?? "hello@pathpm.in"}>`,
    to: data.email,
    subject,
    html,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }
}

function buildProgressBar(pct: number): string {
  const filled = Math.round(pct / 10);
  return "█".repeat(filled) + "░".repeat(10 - filled) + ` ${pct}%`;
}
