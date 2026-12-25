import { Facebook, Instagram, Linkedin } from "lucide-react";

const links = [
  ["LinkedIn", "https://www.linkedin.com/in/craft2career/", Linkedin],
  ["Facebook", "https://www.facebook.com/profile.php?id=61593825969106", Facebook],
  ["Instagram", "https://www.instagram.com/craft2career/", Instagram],
] as const;

/** Social profile icons for the dark footers. */
export function SocialLinks() {
  return (
    <ul className="mt-6 flex items-center gap-3">
      {links.map(([name, href, Icon]) => (
        <li key={name}>
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Craft to Career on ${name}`} className="flex size-11 items-center justify-center rounded-full border border-ink-foreground/15 text-ink-foreground/80 transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground">
            <Icon className="size-5" aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
