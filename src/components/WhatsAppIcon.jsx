import React from 'react';

export function WhatsAppIcon({ className = 'w-4 h-4' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      <path d="M9.5 9.5c.3 1.8 2.2 3.7 4 4l1.2-1.2a.7.7 0 0 1 .8-.1l1.5.7a.7.7 0 0 1 .4.7 2.2 2.2 0 0 1-2.2 2c-3.5 0-6.8-3.3-6.8-6.8a2.2 2.2 0 0 1 2-2.2.7.7 0 0 1 .7.4l.7 1.5a.7.7 0 0 1-.1.8L9.5 9.5z" />
    </svg>
  );
}

export default WhatsAppIcon;
