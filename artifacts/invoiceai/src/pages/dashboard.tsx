import { useEffect, useState } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { 
  useGetProfile, 
  useGetDashboardSummary, 
  useGetMonthlyRevenue, 
  useListInvoices,
  useUpdateInvoiceStatus,
  useDeleteInvoice,
  getListInvoicesQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetMonthlyRevenueQueryKey,
  getGetRecentInvoicesQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FileText, CreditCard, Send, CheckCircle2, Clock, Trash, Printer, MoreVertical } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { format } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export default function Dashboard() {
  useEffect(() => {
    document.title = "Dashboard | InvoiceAI";
  }, []);

  const { data: profile } = useGetProfile();
  const { data: summary } = useGetDashboardSummary();
  const { data: revenue } = useGetMonthlyRevenue();
  
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<any>("all");
  
  const { data: invoices, isLoading: invoicesLoading } = useListInvoices({ 
    q: search || undefined, 
    status: statusFilter === "all" ? undefined : statusFilter 
  });

  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const updateStatus = useUpdateInvoiceStatus();
  const deleteInvoice = useDeleteInvoice();

  const handleUpdateStatus = (id: number, newStatus: any) => {
    updateStatus.mutate({ id, data: { status: newStatus } }, {
      onSuccess: () => {
        toast({ title: "Status updated" });
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      }
    });
  };

  const handleDelete = (id: number) => {
    if(confirm("Are you sure you want to delete this invoice?")) {
      deleteInvoice.mutate({ id }, {
        onSuccess: () => {
          toast({ title: "Invoice deleted" });
          queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetMonthlyRevenueQueryKey() });
        }
      });
    }
  };

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  return (
    <DashboardLayout>
      <div className="p-6 md:p-10 max-w-6xl mx-auto w-full space-y-8">
        
        <div>
          <h1 className="text-3xl font-display font-bold tracking-tight">
            {greeting()}, {profile?.fullName?.split(" ")[0] || profile?.businessName || "there"}
          </h1>
          <p className="text-muted-foreground mt-1">Here's what's happening with your business today.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-border shadow-sm">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="bg-primary/10 p-3 rounded-xl text-primary">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Invoices</p>
                <h3 className="text-2xl font-bold font-display">{summary?.totalInvoices || 0}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border shadow-sm">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="bg-emerald-50 p-3 rounded-xl text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Paid (This Month)</p>
                <h3 className="text-2xl font-bold font-display">{summary?.paidInvoices || 0}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border shadow-sm">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="bg-blue-50 p-3 rounded-xl text-blue-600">
                <Send className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Revenue (This Month)</p>
                <h3 className="text-2xl font-bold font-display">₹{(summary?.revenueThisMonth || 0).toLocaleString('en-IN')}</h3>
              </div>
            </CardContent>
          </Card>
          <Card className="border-border shadow-sm">
            <CardContent className="p-6 flex items-center gap-4">
              <div className="bg-amber-50 p-3 rounded-xl text-amber-600">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Credits Remaining</p>
                <h3 className="text-2xl font-bold font-display">{summary?.creditsRemaining || 0}</h3>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Revenue Chart */}
        <Card className="border-border shadow-sm col-span-full">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Revenue Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full mt-4">
              {revenue && revenue.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenue} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize: 12, fill: 'hsl(var(--muted-foreground))'}} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: 'hsl(var(--muted-foreground))'}} tickFormatter={(val) => `₹${val/1000}k`} />
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}
                      formatter={(value: number) => [`₹${value.toLocaleString('en-IN')}`, 'Revenue']}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                  Not enough data for chart
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Invoices List */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
            <h2 className="text-xl font-display font-bold">Recent Invoices</h2>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Input 
                placeholder="Search clients..." 
                className="max-w-[200px] bg-card border-border"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select 
                className="h-10 px-3 py-2 rounded-md border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Status</option>
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="paid">Paid</option>
              </select>
              <Link href="/generate">
                <Button size="sm" className="hidden sm:flex">New Invoice</Button>
              </Link>
            </div>
          </div>

          <Card className="border-border shadow-sm overflow-hidden">
            {invoicesLoading ? (
              <div className="p-8 text-center text-muted-foreground">Loading invoices...</div>
            ) : invoices?.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center text-muted-foreground mb-4">
                  <FileText className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-bold mb-1">No invoices found</h3>
                <p className="text-muted-foreground mb-6">You haven't created any invoices matching this criteria yet.</p>
                <Link href="/generate">
                  <Button>Create your first invoice</Button>
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="text-left p-4 font-medium text-muted-foreground">Client</th>
                      <th className="text-left p-4 font-medium text-muted-foreground hidden md:table-cell">Invoice #</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Date</th>
                      <th className="text-right p-4 font-medium text-muted-foreground">Amount</th>
                      <th className="text-center p-4 font-medium text-muted-foreground">Status</th>
                      <th className="p-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invoices?.map((inv) => (
                      <tr key={inv.id} className="hover:bg-muted/30 transition-colors group">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                              {inv.clientName.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium truncate max-w-[150px] sm:max-w-[200px]">{inv.clientName}</span>
                          </div>
                        </td>
                        <td className="p-4 text-muted-foreground hidden md:table-cell">{inv.invoiceNumber}</td>
                        <td className="p-4 text-muted-foreground whitespace-nowrap">
                          {format(new Date(inv.invoiceDate), 'MMM d, yyyy')}
                        </td>
                        <td className="p-4 text-right font-medium">₹{inv.totalAmount?.toLocaleString('en-IN')}</td>
                        <td className="p-4 text-center">
                          {inv.status === 'draft' && <Badge variant="outline" className="bg-amber-50 text-amber-600 hover:bg-amber-50 border-amber-200">Draft</Badge>}
                          {inv.status === 'sent' && <Badge variant="outline" className="bg-blue-50 text-blue-600 hover:bg-blue-50 border-blue-200">Sent</Badge>}
                          {inv.status === 'paid' && <Badge variant="outline" className="bg-emerald-50 text-emerald-600 hover:bg-emerald-50 border-emerald-200">Paid</Badge>}
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                            <Link href={`/invoices/${inv.id}`}>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <FileText className="w-4 h-4 text-muted-foreground" />
                              </Button>
                            </Link>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="w-4 h-4 text-muted-foreground" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {inv.status !== 'sent' && inv.status !== 'paid' && (
                                  <DropdownMenuItem onClick={() => handleUpdateStatus(inv.id, 'sent')}>
                                    <Send className="w-4 h-4 mr-2" /> Mark as Sent
                                  </DropdownMenuItem>
                                )}
                                {inv.status !== 'paid' && (
                                  <DropdownMenuItem onClick={() => handleUpdateStatus(inv.id, 'paid')}>
                                    <CheckCircle2 className="w-4 h-4 mr-2" /> Mark as Paid
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleDelete(inv.id)}>
                                  <Trash className="w-4 h-4 mr-2" /> Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

      </div>
    </DashboardLayout>
  );
}
