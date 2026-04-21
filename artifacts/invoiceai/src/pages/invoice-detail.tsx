import { useEffect } from "react";
import { useParams, Link } from "wouter";
import { useGetInvoice, useGetProfile } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Send, Download } from "lucide-react";
import { format } from "date-fns";

export default function InvoiceDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0", 10);

  const { data: invoice, isLoading, error } = useGetInvoice(id, {
    query: { enabled: !!id }
  });
  const { data: profile } = useGetProfile();

  useEffect(() => {
    if (invoice) {
      document.title = `Invoice ${invoice.invoiceNumber} | InvoiceAI`;
    }
  }, [invoice]);

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) return <div className="min-h-screen flex items-center justify-center">Loading invoice...</div>;
  if (error || !invoice) return <div className="min-h-screen flex items-center justify-center">Invoice not found.</div>;

  return (
    <div className="min-h-screen bg-muted/20 pb-20">
      {/* Top action bar - Hidden during print */}
      <div className="sticky top-0 z-10 bg-background border-b border-border p-4 print:hidden shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="gap-2" onClick={handlePrint}>
              <Printer className="w-4 h-4" /> Print / PDF
            </Button>
            <Button size="sm" className="gap-2">
              <Send className="w-4 h-4" /> Send to Client
            </Button>
          </div>
        </div>
      </div>

      {/* Invoice Paper */}
      <div className="max-w-4xl mx-auto mt-8 bg-white border border-border shadow-xl print:shadow-none print:border-none print:mt-0 print:max-w-full">
        <div className="p-10 md:p-16 text-black">
          
          {/* Header */}
          <div className="flex justify-between items-start mb-12">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2 font-display">INVOICE</h1>
              <p className="text-gray-500 font-medium">#{invoice.invoiceNumber}</p>
            </div>
            <div className="text-right">
              <h2 className="text-xl font-bold text-gray-900">{profile?.businessName || "Your Business"}</h2>
              {profile?.businessAddress && <p className="text-gray-600 text-sm whitespace-pre-line mt-1">{profile.businessAddress}</p>}
              {profile?.city && <p className="text-gray-600 text-sm">{profile.city}{profile.state ? `, ${profile.state}` : ''}</p>}
              {profile?.gstin && <p className="text-gray-600 text-sm mt-1 font-medium">GSTIN: {profile.gstin}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-12 mb-12">
            {/* Bill To */}
            <div>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 border-b pb-2">Bill To</h3>
              <p className="font-bold text-gray-900 text-lg">{invoice.clientName}</p>
              {invoice.clientAddress && <p className="text-gray-600 text-sm whitespace-pre-line mt-1">{invoice.clientAddress}</p>}
              {invoice.clientCity && <p className="text-gray-600 text-sm">{invoice.clientCity}{invoice.clientState ? `, ${invoice.clientState}` : ''}</p>}
              {invoice.clientGstin && <p className="text-gray-600 text-sm mt-1 font-medium">GSTIN: {invoice.clientGstin}</p>}
            </div>
            
            {/* Details */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Invoice Date</h3>
                <p className="text-gray-900 font-medium">{format(new Date(invoice.invoiceDate), 'dd MMM yyyy')}</p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Due Date</h3>
                <p className="text-gray-900 font-medium">{format(new Date(invoice.dueDate), 'dd MMM yyyy')}</p>
              </div>
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">State of Supply</h3>
                <p className="text-gray-900 font-medium">{invoice.clientState || 'N/A'}</p>
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="mb-10">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-y border-gray-200">
                  <th className="text-left py-3 px-4 font-bold text-gray-700">Description</th>
                  <th className="text-center py-3 px-4 font-bold text-gray-700">HSN/SAC</th>
                  <th className="text-right py-3 px-4 font-bold text-gray-700">Qty</th>
                  <th className="text-right py-3 px-4 font-bold text-gray-700">Rate</th>
                  <th className="text-right py-3 px-4 font-bold text-gray-700">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoice.items.map((item, i) => (
                  <tr key={i}>
                    <td className="py-4 px-4 text-gray-900">{item.description}</td>
                    <td className="py-4 px-4 text-center text-gray-600">{item.hsnSac || '-'}</td>
                    <td className="py-4 px-4 text-right text-gray-900">{item.quantity}</td>
                    <td className="py-4 px-4 text-right text-gray-900">₹{item.rate.toLocaleString('en-IN')}</td>
                    <td className="py-4 px-4 text-right font-medium text-gray-900">₹{item.amount.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end mb-16">
            <div className="w-72">
              <div className="flex justify-between py-2 text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium text-gray-900">₹{invoice.subtotal.toLocaleString('en-IN')}</span>
              </div>
              
              {invoice.cgstAmount && (
                <div className="flex justify-between py-2 text-sm border-t border-gray-100">
                  <span className="text-gray-600">CGST ({invoice.cgstRate}%)</span>
                  <span className="font-medium text-gray-900">₹{invoice.cgstAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              {invoice.sgstAmount && (
                <div className="flex justify-between py-2 text-sm border-t border-gray-100">
                  <span className="text-gray-600">SGST ({invoice.sgstRate}%)</span>
                  <span className="font-medium text-gray-900">₹{invoice.sgstAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              {invoice.igstAmount && (
                <div className="flex justify-between py-2 text-sm border-t border-gray-100">
                  <span className="text-gray-600">IGST ({invoice.igstRate}%)</span>
                  <span className="font-medium text-gray-900">₹{invoice.igstAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              
              <div className="flex justify-between py-4 border-y-2 border-gray-900 mt-2 font-bold text-lg">
                <span className="text-gray-900">Total</span>
                <span className="text-gray-900">₹{invoice.totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Footer Info */}
          <div className="grid grid-cols-2 gap-12 text-sm">
            <div>
              {(profile?.bankAccountNumber || profile?.upiId) && (
                <>
                  <h3 className="font-bold text-gray-900 mb-2">Payment Details</h3>
                  <div className="text-gray-600 space-y-1">
                    {profile.bankName && <p>Bank: {profile.bankName}</p>}
                    {profile.bankAccountName && <p>Account Name: {profile.bankAccountName}</p>}
                    {profile.bankAccountNumber && <p>A/c No: <span className="font-mono">{profile.bankAccountNumber}</span></p>}
                    {profile.bankIfsc && <p>IFSC: <span className="font-mono">{profile.bankIfsc}</span></p>}
                    {profile.upiId && <p className="mt-2 pt-2 border-t border-gray-100">UPI ID: {profile.upiId}</p>}
                  </div>
                </>
              )}
            </div>
            
            <div className="text-right flex flex-col justify-end">
              <div className="mt-8">
                <p className="text-gray-400 mb-8 border-b pb-2 inline-block min-w-[200px] text-center">
                  {profile?.signatureName ? "Digitally Signed" : "Authorized Signatory"}
                </p>
                {profile?.signatureName && <p className="font-bold text-gray-900">{profile.signatureName}</p>}
                <p className="text-gray-500">{profile?.businessName}</p>
              </div>
            </div>
          </div>

          {(invoice.notes || profile?.invoiceNotes) && (
            <div className="mt-12 pt-8 border-t border-gray-200 text-sm text-gray-500">
              <h3 className="font-bold text-gray-700 mb-1">Notes</h3>
              <p className="whitespace-pre-line">{invoice.notes || profile?.invoiceNotes}</p>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
