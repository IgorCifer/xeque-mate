export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

const DEFAULT_FROM = "Xeque-Mate <onboarding@resend.dev>";

async function deliverEmail(message: EmailMessage): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY não configurada.");
    }
    console.info(`\n[e-mail] para: ${message.to}\nassunto: ${message.subject}\n${message.text}\n`);
    return;
  }

  const from = process.env.EMAIL_FROM || DEFAULT_FROM;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Falha ao enviar e-mail via Resend (${response.status}): ${detail}`);
  }
}

export const emailService = {
  send: deliverEmail,
};

export function sendEmail(message: EmailMessage): Promise<void> {
  return emailService.send(message);
}
