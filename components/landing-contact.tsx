import { Globe, Mail, Phone, MessageCircle } from "lucide-react";
import { Brand } from "./ui";

const profiles = [
  {
    name: "Facebook",
    url: "https://www.facebook.com/anurag.yadav.988770",
    icon: (
      <path d="M14 22v-9h3l.5-3.5H14V7.3c0-1.1.4-1.8 1.9-1.8H18V2.3c-.5-.1-1.7-.3-3-.3-3.1 0-5 1.9-5 5.1v2.4H7V13h3v9z" />
    ),
  },
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/in/anuragyadav2641/",
    icon: (
      <>
        <circle cx="4.6" cy="4.6" r="2.2" />
        <path d="M2.7 8.2h3.8V21H2.7zm6.5 0h3.7V10c.7-1.3 2-2.1 3.8-2.1 3.8 0 4.6 2.4 4.6 5.8V21h-3.9v-6.6c0-1.8-.3-3.1-2-3.1-1.9 0-2.3 1.4-2.3 3.1V21H9.2z" />
      </>
    ),
  },
  {
    name: "GitHub",
    url: "https://github.com/mrperfect2641",
    icon: (
      <path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.06c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.61-1.22-1.61-1-.68.08-.67.08-.67 1.1.08 1.68 1.13 1.68 1.13.99 1.68 2.58 1.2 3.2.92.1-.71.38-1.2.7-1.47-2.44-.28-5.01-1.22-5.01-5.44 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.91 0 0 .93-.3 3.03 1.13a10.6 10.6 0 0 1 5.52 0c2.1-1.43 3.03-1.13 3.03-1.13.6 1.51.22 2.63.11 2.91.7.77 1.13 1.75 1.13 2.95 0 4.23-2.57 5.16-5.02 5.43.4.35.75 1 .75 2.04v3.03c0 .3.2.64.76.53A11 11 0 0 0 12 1Z" />
    ),
  },
  {
    name: "Instagram",
    url: "https://www.instagram.com/anurag__2641",
    icon: (
      <>
        <g fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.5" />
        </g>
        <circle cx="17.8" cy="6.3" r="1.25" />
      </>
    ),
  },
  {
    name: "Portfolio",
    url: "https://anuragyadav2641.netlify.app/",
    icon: null,
  },
];

export function LandingContact() {
  return (
    <address className="landing-contact" aria-label="Contact Anurag Yadav">
      <div className="contact-columns">
        <div>
          <Brand />
          <div className="contact-socials">
            {profiles.map(({ name, url, icon }) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                title={name}
              >
                {icon ? (
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    {icon}
                  </svg>
                ) : (
                  <Globe size={18} aria-hidden="true" />
                )}
              </a>
            ))}
          </div>
        </div>
        <div className="contact-links">
          <strong>Email</strong>
          {["anuragyadav2641@gmail.com", "info@myperfectsolutions.in"].map(
            (email) => (
              <a key={email} href={"mailto:" + email}>
                <Mail size={16} aria-hidden="true" />
                {email}
              </a>
            ),
          )}
        </div>
        <div className="contact-links">
          <strong>Call or chat</strong>
          <a href="tel:+917741036350">
            <Phone size={16} aria-hidden="true" />
            +91 7741036350
          </a>
          <a
            href="https://wa.me/917741036350"
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={16} aria-hidden="true" />
            WhatsApp
          </a>
        </div>
      </div>
    </address>
  );
}
