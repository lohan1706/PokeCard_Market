import nodemailer from 'nodemailer';

export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  const port = Number(process.env.SMTP_PORT ?? '587');
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number.isFinite(port) ? port : 587,
    secure: port === 465,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject: 'Réinitialisation du mot de passe PokéCard Market',
    text: `Pour choisir un nouveau mot de passe, ouvrez ce lien valable une heure : ${resetUrl}`,
  });
}
