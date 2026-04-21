import { useEffect } from "react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { 
  useGetCredits, 
  useListCreditPacks, 
  usePurchaseCredits, 
  useListCreditTransactions,
  getGetCreditsQueryKey,
  getListCreditTransactionsQueryKey
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Zap, CheckCircle2, CreditCard, ArrowRight } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function Credits() {
  useEffect(() => {
    document.title = "Credits | InvoiceAI";
  }, []);

  const { data: creditsData } = useGetCredits();
  const { data: packs } = useListCreditPacks();
  const { data: transactions } = useListCreditTransactions();
  
  const purchase = usePurchaseCredits();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handlePurchase = (packId: string) => {
    purchase.mutate({ data: { packId } }, {
      onSuccess: () => {
        toast({ title: "Purchase successful", description: "Credits have been added to your account." });
        queryClient.invalidateQueries({ queryKey: getGetCreditsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListCreditTransactionsQueryKey() });
      },
      onError: () => {
        toast({ title: "Purchase failed", description: "There was an error processing your payment.", variant: "destructive" });
      }
    });
  };

  return (
    <DashboardLayout>
      <div className="p-6 md:p-10 max-w-5xl mx-auto w-full space-y-12">
        
        {/* Header & Balance */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-card border border-border p-8 rounded-3xl shadow-sm">
          <div>
            <h1 className="text-3xl font-display font-bold">Credits</h1>
            <p className="text-muted-foreground mt-1">One generated invoice costs one credit.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">Current Balance</p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-display font-bold text-primary">{creditsData?.credits || 0}</span>
                <span className="text-muted-foreground font-medium">credits</span>
              </div>
            </div>
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary">
              <Zap className="w-8 h-8 fill-current" />
            </div>
          </div>
        </div>

        {/* Pricing Grid */}
        <div>
          <h2 className="text-2xl font-display font-bold mb-6">Top up your balance</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {packs?.map((pack) => (
              <div 
                key={pack.id} 
                className={cn(
                  "bg-card rounded-2xl p-6 border text-left flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-lg",
                  pack.popular ? "border-primary shadow-lg shadow-primary/10 relative" : "border-border"
                )}
              >
                {pack.popular && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap shadow-sm">
                    Most Popular
                  </span>
                )}
                <h3 className="font-bold text-lg mb-2">{pack.label || `${pack.credits} Credits`}</h3>
                <div className="flex items-baseline gap-1 mb-4">
                  <span className="text-3xl font-display font-bold">₹{pack.priceInr}</span>
                </div>
                <ul className="text-sm text-muted-foreground mb-6 space-y-2 flex-1">
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" /> {pack.credits} AI Invoices</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" /> ₹{(pack.priceInr / pack.credits).toFixed(1)} per invoice</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary" /> Never expires</li>
                </ul>
                <Button 
                  variant={pack.popular ? "default" : "outline"} 
                  className={cn("w-full mt-auto", pack.popular && "shadow-md shadow-primary/20")}
                  onClick={() => handlePurchase(pack.id)}
                  disabled={purchase.isPending}
                >
                  {purchase.isPending ? "Processing..." : "Buy Now"}
                </Button>
              </div>
            ))}
          </div>
        </div>

        {/* History */}
        <div>
          <h2 className="text-xl font-display font-bold mb-4">Transaction History</h2>
          <Card className="border-border shadow-sm overflow-hidden">
            {transactions?.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No transactions yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 border-b border-border">
                    <tr>
                      <th className="text-left p-4 font-medium text-muted-foreground">Date</th>
                      <th className="text-left p-4 font-medium text-muted-foreground">Description</th>
                      <th className="text-right p-4 font-medium text-muted-foreground">Amount</th>
                      <th className="text-right p-4 font-medium text-muted-foreground">Balance After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {transactions?.map((tx) => (
                      <tr key={tx.id} className="hover:bg-muted/30 transition-colors">
                        <td className="p-4 text-muted-foreground">
                          {format(new Date(tx.createdAt), 'MMM d, yyyy h:mm a')}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            {tx.delta > 0 ? (
                              <div className="bg-emerald-100 p-1 rounded text-emerald-600"><CreditCard className="w-3 h-3" /></div>
                            ) : (
                              <div className="bg-red-100 p-1 rounded text-red-600"><FileText className="w-3 h-3" /></div>
                            )}
                            <span className="font-medium">{tx.description || tx.kind.replace('_', ' ')}</span>
                          </div>
                        </td>
                        <td className={cn("p-4 text-right font-medium", tx.delta > 0 ? "text-emerald-600" : "text-red-600")}>
                          {tx.delta > 0 ? '+' : ''}{tx.delta}
                        </td>
                        <td className="p-4 text-right text-muted-foreground">{tx.balanceAfter}</td>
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
