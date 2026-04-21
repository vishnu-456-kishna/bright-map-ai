import { Link, useLocation } from "wouter";
import { Zap, LayoutDashboard, FileText, CreditCard, Settings, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetProfile } from "@workspace/api-client-react";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const [location] = useLocation();
  const { data: profile } = useGetProfile();

  const navItems = [
    { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/generate", icon: Zap, label: "Generate Invoice" },
    { href: "/credits", icon: CreditCard, label: "Credits" },
    { href: "/settings", icon: Settings, label: "Settings" },
  ];

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-card border-r border-border flex flex-col md:fixed md:inset-y-0 z-10">
        <div className="p-6 flex items-center gap-3 border-b border-border md:border-none">
          <div className="bg-primary/10 p-2 rounded-xl text-primary">
            <Zap className="w-6 h-6 fill-current" />
          </div>
          <span className="font-display font-bold text-xl tracking-tight">InvoiceAI</span>
        </div>

        <nav className="flex-1 px-4 py-6 flex flex-col gap-2 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className="block">
                <div
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border mt-auto">
          <div className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-muted transition-colors">
            <div className="w-8 h-8 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold">
              {profile?.fullName?.charAt(0).toUpperCase() || profile?.businessName?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">{profile?.fullName || "User"}</p>
              <p className="text-xs text-muted-foreground truncate">{profile?.businessName}</p>
            </div>
            <LogOut className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>
      </aside>
      
      <main className="flex-1 md:ml-64 relative min-h-screen flex flex-col">
        {children}
      </main>
    </div>
  );
}
