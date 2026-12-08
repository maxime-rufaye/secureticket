/* Seed data for the SecureTicket demo. Replace with a real API later. */
window.SEED = {
  events: [
    { id: 'spring-concert', name: 'Campus Spring Concert', category: 'Music', date: '2027-04-18', time: '20:00',
      venue: 'Memorial Auditorium', price: 25, rows: 6, cols: 10, limit: 4, soldPct: 0.45,
      rules: { transfers: true, cutoff24h: true, faceValue: true, studentsOnly: false },
      color: 'linear-gradient(135deg,#2457c5,#7b3fe4)' },
    { id: 'red-hawks-tcnj', name: 'Red Hawks vs. TCNJ', category: 'Sports', date: '2027-04-22', time: '16:00',
      venue: 'Sprague Field', price: 15, rows: 6, cols: 10, limit: 4, soldPct: 0.3,
      rules: { transfers: true, cutoff24h: true, faceValue: true, studentsOnly: false },
      color: 'linear-gradient(135deg,#c0392b,#e67e22)' },
    { id: 'jazz-night', name: 'Jazz Night', category: 'Music', date: '2027-05-02', time: '19:00',
      venue: 'Kasser Theater', price: 20, rows: 5, cols: 10, limit: 4, soldPct: 1,
      rules: { transfers: true, cutoff24h: true, faceValue: true, studentsOnly: false },
      color: 'linear-gradient(135deg,#1f2a44,#3b6e8f)', waitlist: 38 },
    { id: 'tech-talk', name: 'Cybersecurity Career Panel', category: 'Talks', date: '2027-03-10', time: '18:00',
      venue: 'Student Center Ballroom', price: 0, rows: 5, cols: 10, limit: 2, soldPct: 0.2,
      rules: { transfers: false, cutoff24h: true, faceValue: true, studentsOnly: true },
      color: 'linear-gradient(135deg,#1f8a4c,#16a085)' },
    { id: 'comedy-show', name: 'Stand-Up Comedy Night', category: 'Comedy', date: '2027-03-27', time: '21:00',
      venue: 'Leshowitz Recital Hall', price: 12, rows: 5, cols: 10, limit: 4, soldPct: 0.6,
      rules: { transfers: true, cutoff24h: true, faceValue: true, studentsOnly: false },
      color: 'linear-gradient(135deg,#b7791f,#d35400)' },
    { id: 'film-fest', name: 'Student Film Festival', category: 'Film', date: '2027-05-14', time: '17:30',
      venue: 'Cinema Room 102', price: 5, rows: 5, cols: 10, limit: 4, soldPct: 0.15,
      rules: { transfers: true, cutoff24h: true, faceValue: true, studentsOnly: false },
      color: 'linear-gradient(135deg,#6c3483,#c0392b)' }
  ],
  // One-click demo login shown on the sign-in page.
  demoAccount: { email: 'demo@secureticket.com', password: 'Demo1234', legalName: 'Alex Rivera', phone: '973-555-0100' },
  // Demo accounts that count as "verified SecureTicket users" for transfers and group orders.
  verifiedUsers: [
    { email: 'kevin@example.com', name: 'Kevin Martin' },
    { email: 'layahari@example.com', name: 'Layahari Kone' },
    { email: 'anaelle@example.com', name: 'Anaelle Diallo' }
  ],
  flagged: [
    { id: 'f1', text: '6 accounts created from one device', event: 'Campus Spring Concert' },
    { id: 'f2', text: '3 different cards using 1 billing address', event: 'Red Hawks vs. TCNJ' },
    { id: 'f3', text: '40 checkout attempts in 2 minutes (possible bot)', event: 'Jazz Night' }
  ]
};
