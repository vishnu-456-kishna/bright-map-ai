import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import {
  useGetCredits,
  useListCreditPacks,
  useListCreditTransactions,
  getGetCreditsQueryKey,
  getListCreditTransactionsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Zap, CheckCircle2, CreditCard, FileText } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface CashfreeInstance {
  checkout: (opts: {
    paymentSessionId: string;
    redirectTarget?: "_self" | "_blank" | "_modal";
  }) => Promise<{ error?: { message?: string }; redirect?: boolean; paymentDetails?: unknown }>;
}

declare global {
  interface Window {
    Cashfree?: (opts: { mode: "production" | "sandbox" }) => CashfreeInstance;
  }
}

let sdkPromise: Promise<void> | null = null;
function loadCashfreeSdk(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.Cashfree) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Cashfree SDK"));
    document.head.appendChild(script);
  });
  return sdkPromise;
}

interface PaymentConfig {
  provider: string;
  configured: boolean;
  mode: "production" | "sandbox";
  appId: string;
}

export default function Credits() {
  const [, setLocation] = useLocation();
  const [pendingPackId, setPendingPackId] = useState<string | null>(null);
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const verifiedOrders = useRef<Set<string>>(new Set());

  useEffect(() => {
    document.title = "Credits | InvoiceAI";
  }, []);

  const { data: creditsData } = useGetCredits();
  const { data: packs } = useListCreditPacks();
  const { data: transactions } = useListCreditTransactions();

  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/credits/payment-config")
      .then((r) => r.json())
      .then((c: PaymentConfig) => setConfig(c))
      .catch(() => setConfig({ provider: "cashfree", configured: false, mode: "sandbox", appId: "" }));
    loadCashfreeSdk().catch(() => undefined);
  }, []);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: getGetCreditsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListCreditTransactionsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  };

  const verifyOrder = async (orderId: string, packId: string) => {
    if (verifiedOrders.current.has(orderId)) return;
    verifiedOrders.current.add(orderId);
    try {
      const res = await fetch("/api/credits/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, packId }),
      });
      const data = await res.json();
      if (data.credited) {
        toast({
          title: "Payment received",
          description: `Credits added. New balance: ${data.credits}.`,
        });
      } else if (data.status === "PAID") {
        toast({ title: "Already credited", description: "This payment was already processed." });
      } else {
        toast({
          title: "Payment not completed",
          description: `Status: ${data.status ?? "unknown"}.`,
          variant: "destructive",
        });
      }
      refreshAll();
    } catch {
      toast({ title: "Verification failed", description: "Please refresh in a moment.", variant: "destructive" });
    }
  };

  // Auto-verify if user came back via Cashfree return_url with ?order_id=
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("order_id");
    const lastPackId = sessionStorage.getItem("invoiceai:lastPackId");
    if (orderId && lastPackId) {
      verifyOrder(orderId, lastPackId).finally(() => {
        sessionStorage.removeItem("invoiceai:lastPackId");
        setLocation("/credits");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePurchase = async (packId: string) => {
    if (!config?.configured) {
      toast({
        title: "Payments not configured",
        description: "The payment provider is not set up yet.",
        variant: "destructive",
      });
      return;
    }
    setPendingPackId(packId);
    try {
      await loadCashfreeSdk();
      if (!window.Cashfree) throw new Error("Cashfree SDK unavailable");

      const res = await fetch("/api/credits/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to start checkout");
      }
      const { paymentSessionId, mode, orderId } = (await res.json()) as {
        paymentSessionId: string;
        mode: "production" | "sandbox";
        orderId: string;
      };

      sessionStorage.setItem("invoiceai:lastPackId", packId);

      const cashfree = window.Cashfree({ mode });
      const result = await cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_modal",
      });

      if (result.error) {
        toast({
          title: "Payment cancelled",
          description: result.error.message ?? "Checkout was closed.",
          variant: "destructive",
        });
      }
      // Whether modal redirected or completed, verify on the server.
      await verifyOrder(orderId, packId);
    } catch (err) {
      toast({
        title: "Could not start payment",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setPendingPackId(null);
    }
  };

  const showSandboxBanner = config?.configured && config.mode === "sandbox";
  const showUnconfiguredBanner = config && !config.configured;

  return (
    <DashboardLayout>
      <div className="p-6 md:p-10 max-w-5xl mx-auto w-full space-y-12">
        {showUnconfiguredBanner && (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-4 text-sm">
            Payments are not configured yet. Add Cashfree credentials to enable real purchases.
          </div>
        )}
        {showSandboxBanner && (
          <div className="bg-blue-50 border border-blue-200 text-blue-900 rounded-2xl p-4 text-sm">
            Cashfree is in sandbox mode. Use test cards from the Cashfree docs — no real money will move.
          </div>
        )}

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 bg-card border border-border p-8 rounded-3xl shadow-sm">
          <div>
            <h1 className="text-3xl font-display font-bold">Credits</h1>
            <p className="text-muted-foreground mt-1">
              One generated invoice costs one credit. Pay securely with Cashfree.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-1">
                Current Balance
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-display font-bold text-primary">
                  {creditsData?.credits ?? 0}
                </span>
                <span className="text-muted-foreground font-medium">credits</span>
              </div>
            </div>
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary">
              <Zap className="w-8 h-8 fill-current" />
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-display font-bold mb-6">Top up your balance</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {packs?.map((pack) => {
              const isThisPending = pendingPackId === pack.id;
              return (
                <div
                  key={pack.id}
                  className={cn(
                    "bg-card rounded-2xl p-6 border text-left flex flex-col transition-all duration-200 hover:-translate-y-1 hover:shadow-lg",
                    pack.popular ? "border-primary shadow-lg shadow-primary/10 relative" : "border-border",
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
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-primary" /> {pack.credits} AI Invoices
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-primary" /> ₹
                      {(pack.priceInr / pack.credits).toFixed(1)} per invoice
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-primary" /> Never expires
                    </li>
                  </ul>
                  <Button
                    variant={pack.popular ? "default" : "outline"}
                    className={cn("w-full mt-auto", pack.popular && "shadow-md shadow-primary/20")}
                    onClick={() => handlePurchase(pack.id)}
                    disabled={isThisPending || pendingPackId !== null}
                  >
                    {isThisPending ? "Opening checkout..." : "Buy Now"}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>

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
                          {format(new Date(tx.createdAt), "MMM d, yyyy h:mm a")}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            {tx.delta > 0 ? (
                              <div className="bg-emerald-100 p-1 rounded text-emerald-600">
                                <CreditCard className="w-3 h-3" />
                              </div>
                            ) : tx.delta < 0 ? (
                              <div className="bg-red-100 p-1 rounded text-red-600">
                                <FileText className="w-3 h-3" />
                              </div>
                            ) : (
                              <div className="bg-muted p-1 rounded text-muted-foreground">
                                <CreditCard className="w-3 h-3" />
                              </div>
                            )}
                            <span className="font-medium">
                              {tx.description || tx.kind.replace("_", " ")}
                            </span>
                          </div>
                        </td>
                        <td
                          className={cn(
                            "p-4 text-right font-medium",
                            tx.delta > 0
                              ? "text-emerald-600"
                              : tx.delta < 0
                                ? "text-red-600"
                                : "text-muted-foreground",
                          )}
                        >
                          {tx.delta > 0 ? "+" : ""}
                          {tx.delta}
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
