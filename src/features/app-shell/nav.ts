import { KanbanSquare, Megaphone, MessagesSquare, Sparkles, Users, type LucideIcon } from "lucide-react";
import { talkToAssistantLabel } from "@/config/site";

export interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/app", label: talkToAssistantLabel, short: "Assistente", icon: Sparkles },
  { href: "/app/campanhas", label: "Campanhas", short: "Campanhas", icon: Megaphone },
  { href: "/app/conversas", label: "Conversas", short: "Conversas", icon: MessagesSquare },
  { href: "/app/contatos", label: "Contatos", short: "Contatos", icon: Users },
  { href: "/app/crm", label: "CRM", short: "CRM", icon: KanbanSquare },
];

export function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(`${href}/`);
}
