import { useLocation } from "react-router";
import {
  Archive,
  FolderKanban,
  LayoutDashboard,
  ScrollText,
  Timer,
  type LucideIcon,
} from "@nocoo/basalt/icons";
import { Avatar, AvatarFallback, AvatarImage } from "@nocoo/basalt/components/avatar";
import {
  Sidebar as BasaltSidebar,
  SidebarBrand,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarItem,
  SidebarNav,
  SidebarToggle,
  SidebarUser,
} from "@nocoo/basalt/components/sidebar";
import { cn } from "@/lib/utils";
import { APP_VERSION } from "@/lib/version";
import { useMe } from "@/lib/useMe";
import { CF_ACCESS_LOGOUT_URL } from "@/lib/RequireAuth";

const AVATAR_COLORS = [
  "bg-basalt-tag-danger text-basalt-tag-danger-foreground",
  "bg-basalt-tag-warning text-basalt-tag-warning-foreground",
  "bg-basalt-tag-amber text-basalt-tag-amber-foreground",
  "bg-basalt-tag-success text-basalt-tag-success-foreground",
  "bg-basalt-tag-teal text-basalt-tag-teal-foreground",
  "bg-basalt-tag-info text-basalt-tag-info-foreground",
  "bg-basalt-tag-blue text-basalt-tag-blue-foreground",
  "bg-basalt-tag-slate text-basalt-tag-slate-foreground",
  "bg-basalt-tag-violet text-basalt-tag-violet-foreground",
  "bg-basalt-tag-rose text-basalt-tag-rose-foreground",
] as const;

export function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length] ?? AVATAR_COLORS[6];
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const navGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/projects", label: "Projects", icon: FolderKanban },
      { href: "/backups", label: "Backups", icon: Archive },
    ],
  },
  {
    label: "Monitoring",
    items: [
      { href: "/logs", label: "Webhook Logs", icon: ScrollText },
      { href: "/cron-logs", label: "Cron Logs", icon: Timer },
    ],
  },
];

function isActiveRoute(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Sidebar({
  onDismiss,
  resizable = true,
}: {
  onDismiss?: (() => void) | undefined;
  resizable?: boolean | undefined;
}) {
  const { pathname } = useLocation();
  const { email, name, avatar: avatarUrl } = useMe();
  const userEmail = email ?? "";
  const userName = name || userEmail.split("@")[0] || "User";
  const userInitial = userName[0]?.toUpperCase() ?? "?";
  const avatar = (
    <Avatar>
      {avatarUrl ? <AvatarImage src={avatarUrl} alt={userName} /> : null}
      <AvatarFallback className={cn("text-basalt-xs font-medium", getAvatarColor(userName))}>
        {userInitial}
      </AvatarFallback>
    </Avatar>
  );

  return (
    <BasaltSidebar resizable={resizable}>
      <SidebarHeader>
        <SidebarBrand
          logo={<img src="/logo-24.png" alt="" />}
          name="backy"
          version={`v${APP_VERSION}`}
          action={
            onDismiss ? <SidebarToggle mode="dismiss" onDismiss={onDismiss} /> : <SidebarToggle />
          }
        />
      </SidebarHeader>
      <SidebarNav aria-label="Application navigation">
        {navGroups.map((group) => (
          <SidebarGroup key={group.label} label={group.label} defaultOpen>
            {group.items.map((item) => (
              <SidebarItem
                key={item.href}
                href={item.href}
                active={isActiveRoute(pathname, item.href)}
                icon={<item.icon className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />}
                label={item.label}
              />
            ))}
          </SidebarGroup>
        ))}
      </SidebarNav>
      <SidebarFooter>
        <SidebarUser
          name={userName}
          email={userEmail}
          avatar={avatar}
          signOutHref={CF_ACCESS_LOGOUT_URL}
        />
      </SidebarFooter>
    </BasaltSidebar>
  );
}
