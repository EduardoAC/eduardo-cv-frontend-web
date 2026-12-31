interface ContactEmailProps {
  name: string;
  email: string;
  message: string;
  ticketId: string;
  senderCount: number;
}

export function ContactEmail({ name, email, message, ticketId, senderCount }: ContactEmailProps) {
  return (
    <div>
      <h2>New Contact Form Submission</h2>
      <p><strong>Reference:</strong> {ticketId}</p>
      {senderCount > 1 && (
        <p><strong>Messages from this sender in the last 7 days:</strong> {senderCount}</p>
      )}
      <p><strong>Name:</strong> {name}</p>
      <p><strong>Email:</strong> {email}</p>
      <p><strong>Message:</strong></p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{message}</p>
      <hr />
      <p><small>Sent from your website contact form</small></p>
    </div>
  );
}
