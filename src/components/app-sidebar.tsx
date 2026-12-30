import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeDollarSign,
  Bell,
  Bot,
  Briefcase,
  Building2,
  Crown,
  FileText,
  FileUp,
  Files,
  Gauge,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  LogOut,
  Map,
  Mic,
  Radar,
  ScanSearch,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  User,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useApp } from "@/lib/store";
import { useSubscription } from "@/lib/subscription";
import { PLANS } from "@/lib/plans";
import { adminCheck } from "@/lib/admin.functions";

type Item = { title: string; url: string; icon: typeof Search; soon?: boolean; exact?: boolean };

const main: Item[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, exact: true },
  { title: "Encontrar Vagas", url: "/jobs", icon: Search, exact: true },
  { title: "Analisar Vaga", url: "/jobs/import", icon: Link2 },
  { title: "Meus Matches", url: "/matches", icon: Target },
  { title: "ATS Score", url: "/ats-score", icon: ScanSearch },
  { title: "Currículo Inteligente", url: "/curriculo-inteligente", icon: Sparkles },
  { title: "Meu Currículo", url: "/resume", icon: FileText },
  { title: "Importar Currículo", url: "/import-curriculo", icon: FileUp },
  { title: "Currículos", url: "/resumes", icon: Files },
  { title: "Candidaturas", url: "/candidaturas", icon: Briefcase },
];

const ai: Item[] = [
  { title: "Job Hunter AI", url: "/job-hunter", icon: Radar },
  { title: "Interview Simulator", url: "/interview-simulator", icon: Mic },
  { title: "Alertas de vagas", url: "/job-alerts", icon: Bell },
  { title: "Notificações", url: "/notificacoes", icon: Bell },
  { title: "Matchfy Copilot", url: "/copilot", icon: Bot },
  { title: "Career Score", url: "/career-score", icon: Gauge },
  { title: "Career Roadmap", url: "/roadmap", icon: Map },
];

const pro: Item[] = [
  { title: "Company Intelligence", url: "/company-intelligence", icon: Building2 },
  { title: "Salary Intelligence", url: "/salary-intelligence", icon: BadgeDollarSign },
  { title: "Smart Application", url: "/smart-application", icon: Send },
];

const account: Item[] = [
  { title: "Planos", url: "/planos", icon: Crown },
  { title: "Meu Perfil", url: "/profile", icon: User },
  { title: "Suporte", url: "/support", icon: LifeBuoy },
  { title: "Portal da empresa", url: "/empresas", icon: Building2 },
  { title: "Configurações", url: "/settings", icon: Settings },
];

function Group({ label, items, pathname }: { label: string; items: Item[]; pathname: string }) {
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                asChild
                tooltip={item.title}
                isActive={item.exact ? pathname === item.url : pathname.startsWith(item.url)}
              >
                <Link to={item.url}>
                  <item.icon aria-hidden />
                  <span>{item.title}</span>
                </Link>
              </SidebarMenuButton>
              {item.soon && <SidebarMenuBadge className="text-[10px]">Em breve</SidebarMenuBadge>}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const { state, signOut } = useApp();
  const { subscription } = useSubscription();
  const { data: adminData } = useQuery({
    queryKey: ["admin-check"],
    queryFn: () => adminCheck(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const acc = state.account;
  const initials = `${acc?.firstName?.[0] ?? ""}${acc?.lastName?.[0] ?? ""}`.toUpperCase();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-4">
        <Link to="/dashboard" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <span className="text-base font-semibold tracking-tight group-data-[collapsible=icon]:hidden">
            Matchfy
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <Group label="Navegação" items={main} pathname={pathname} />
        <Group label="Inteligência de carreira" items={ai} pathname={pathname} />
        <Group label="Pro" items={pro} pathname={pathname} />
        <Group label="Conta" items={account} pathname={pathname} />
        {adminData?.isAdmin && (
          <Group
            label="Administração"
            items={[{ title: "Painel Admin", url: "/admin", icon: ShieldCheck, exact: true }]}
            pathname={pathname}
          />
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="Meu perfil" size="lg">
              <Link to="/profile">
                <Avatar className="h-7 w-7">
                  <AvatarFallback className="bg-primary text-xs text-primary-foreground">
                    {initials || "?"}
                  </AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">
                    {acc ? `${acc.firstName} ${acc.lastName}` : "Visitante"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Plano {PLANS[subscription.plan].name}
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => void signOut()} tooltip="Sair">
              <LogOut aria-hidden />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
