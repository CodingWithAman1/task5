const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (transporter) {
    return transporter;
  }

  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    return transporter;
  }

  return null;
}

async function sendVerificationEmail(toEmail, userName, token, baseUrl) {
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
  const client = getTransporter();

  const mailOptions = {
    from: process.env.EMAIL_FROM || 'noreply@theapp.local',
    to: toEmail,
    subject: 'Confirm your email address',
    text: `Hello ${userName},\n\nPlease confirm your email by opening this link:\n${verifyUrl}\n`,
    html: `<p>Hello ${userName},</p><p>Please confirm your email by clicking the link below:</p><p><a href="${verifyUrl}">Confirm Email</a></p>`
  };

  if (!client) {
    console.log(`[Email preview] To: ${toEmail} | Verify URL: ${verifyUrl}`);
    return;
  }

  await client.sendMail(mailOptions);
}

module.exports = { sendVerificationEmail };
