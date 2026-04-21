import { useEffect, useState, useRef } from "react";
import { useLocation, Link } from "wouter";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { 
  useGetCredits, 
  useExtractInvoiceFromText, 
  useExtractInvoiceFromImage,
  useCreateInvoice,
  getGetCreditsQueryKey,
  getListInvoicesQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetMonthlyRevenueQueryKey,
  getGetRecentInvoicesQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Zap, UploadCloud, FileText, CheckCircle2, ArrowRight, Printer, Send } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

export default function Generate() {
  useEffect(() => {
    document.title = "Generate Invoice | InvoiceAI";
  }, []);

  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const { data: creditsData, isLoading: loadingCredits } = useGetCredits();
  const credits = creditsData?.credits ?? 0;

  const [textInput, setTextInput] = useState("");
  const [activeTab, setActiveTab] = useState("text");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const extractText = useExtractInvoiceFromText();
  const extractImage = useExtractInvoiceFromImage();
  const createInvoice = useCreateInvoice();

  const [draftPreview, setDraftPreview] = useState<any>(null);
  const [createdInvoiceId, setCreatedInvoiceId] = useState<number | null>(null);

  const handleGenerateFromText = () => {
    if (credits <= 0) {
      toast({ title: "Out of credits", description: "Please purchase more credits to generate invoices.", variant: "destructive" });
      setLocation("/credits");
      return;
    }
    if (!textInput.trim()) {
      toast({ title: "Empty input", description: "Please enter some invoice details.", variant: "destructive" });
      return;
    }

    extractText.mutate({ data: { text: textInput } }, {
      onSuccess: (data) => {
        setDraftPreview(data);
        toast({ title: "Details extracted!", description: "Review the draft and click Save." });
      },
      onError: () => {
        toast({ title: "Generation failed", description: "Could not parse details. Try being more specific.", variant: "destructive" });
      }
    });
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file: File) => {
    if (credits <= 0) {
      toast({ title: "Out of credits", description: "Please purchase more credits to generate invoices.", variant: "destructive" });
      setLocation("/credits");
      return;
    }
    
    if (!file.type.startsWith('image/')) {
      toast({ title: "Invalid file", description: "Please upload an image file.", variant: "destructive" });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64Str = event.target?.result as string;
      // Extract just the base64 part
      const base64Data = base64Str.split(',')[1];
      
      extractImage.mutate({ data: { imageBase64: base64Data, mediaType: file.type } }, {
        onSuccess: (data) => {
          setDraftPreview(data);
          toast({ title: "Details extracted from image!", description: "Review the draft and click Save." });
        },
        onError: () => {
          toast({ title: "Generation failed", description: "Could not parse details from image.", variant: "destructive" });
        }
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSaveInvoice = () => {
    if (!draftPreview) return;

    createInvoice.mutate({ data: { draft: draftPreview } }, {
      onSuccess: (savedInvoice) => {
        setCreatedInvoiceId(savedInvoice.id);
        toast({ title: "Invoice saved successfully!" });
        // Invalidate all relevant queries
        queryClient.invalidateQueries({ queryKey: getGetCreditsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMonthlyRevenueQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetRecentInvoicesQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Failed to save invoice", description: err?.error || "Unknown error", variant: "destructive" });
      }
    });
  };

  const isGenerating = extractText.isPending || extractImage.isPending;

  return (
    <DashboardLayout>
      <div className="p-6 md:p-10 max-w-4xl mx-auto w-full">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-display font-bold">Generate Invoice</h1>
            <p className="text-muted-foreground mt-1">Create a new GST-compliant invoice instantly.</p>
          </div>
          <div className="bg-primary/10 text-primary px-4 py-2 rounded-full font-medium flex items-center gap-2 border border-primary/20">
            <Zap className="w-4 h-4 fill-current" />
            {!loadingCredits && <span>{credits} Credits</span>}
            {loadingCredits && <span className="w-16 h-4 bg-primary/20 animate-pulse rounded"></span>}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {createdInvoiceId ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-card border border-primary/20 rounded-2xl p-8 md:p-12 text-center shadow-xl shadow-primary/5"
            >
              <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-3xl font-display font-bold mb-3">Invoice Created!</h2>
              <p className="text-muted-foreground text-lg mb-8">Your invoice has been successfully saved and 1 credit was deducted.</p>
              
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href={`/invoices/${createdInvoiceId}`}>
                  <Button size="lg" className="w-full sm:w-auto h-14 px-8 rounded-full">
                    <FileText className="mr-2 w-5 h-5" />
                    View Invoice
                  </Button>
                </Link>
                <Button 
                  size="lg" 
                  variant="outline" 
                  className="w-full sm:w-auto h-14 px-8 rounded-full"
                  onClick={() => {
                    setDraftPreview(null);
                    setCreatedInvoiceId(null);
                    setTextInput("");
                  }}
                >
                  Create Another
                </Button>
              </div>
            </motion.div>
          ) : draftPreview ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <Card className="border-border shadow-sm">
                <CardHeader className="bg-muted/30 border-b border-border pb-4">
                  <CardTitle className="flex justify-between items-center">
                    <span>Draft Preview</span>
                    <Button variant="ghost" size="sm" onClick={() => setDraftPreview(null)} className="h-8">Discard</Button>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid grid-cols-2 gap-6 mb-8">
                    <div>
                      <h4 className="text-sm font-semibold text-muted-foreground mb-1">Bill To</h4>
                      <p className="font-medium text-lg">{draftPreview.clientName}</p>
                      <p className="text-sm">{draftPreview.clientAddress}</p>
                      <p className="text-sm">{draftPreview.clientCity}{draftPreview.clientState ? `, ${draftPreview.clientState}` : ""}</p>
                      {draftPreview.clientGstin && <p className="text-sm mt-1 text-muted-foreground">GSTIN: <span className="font-mono text-foreground">{draftPreview.clientGstin}</span></p>}
                    </div>
                    <div className="text-right">
                      <h4 className="text-sm font-semibold text-muted-foreground mb-1">Summary</h4>
                      <p className="text-sm">GST Type: <span className="font-medium">{draftPreview.gstType}</span></p>
                      <p className="text-sm mt-2">Total Amount</p>
                      <p className="text-3xl font-display font-bold text-primary">₹{draftPreview.totalAmount?.toLocaleString('en-IN')}</p>
                    </div>
                  </div>

                  <div className="border border-border rounded-xl overflow-hidden mb-6">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 border-b border-border">
                        <tr>
                          <th className="text-left p-3 font-medium text-muted-foreground">Description</th>
                          <th className="text-right p-3 font-medium text-muted-foreground">Qty</th>
                          <th className="text-right p-3 font-medium text-muted-foreground">Rate</th>
                          <th className="text-right p-3 font-medium text-muted-foreground">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {draftPreview.items.map((item: any, i: number) => (
                          <tr key={i}>
                            <td className="p-3">{item.description}</td>
                            <td className="p-3 text-right">{item.quantity}</td>
                            <td className="p-3 text-right">₹{item.rate?.toLocaleString('en-IN')}</td>
                            <td className="p-3 text-right font-medium">₹{item.amount?.toLocaleString('en-IN')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex justify-end border-t border-border pt-4 mt-4">
                    <div className="w-64 space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Subtotal</span>
                        <span>₹{draftPreview.subtotal?.toLocaleString('en-IN')}</span>
                      </div>
                      {draftPreview.cgstAmount ? (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">CGST ({draftPreview.cgstRate}%)</span>
                          <span>₹{draftPreview.cgstAmount?.toLocaleString('en-IN')}</span>
                        </div>
                      ) : null}
                      {draftPreview.sgstAmount ? (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">SGST ({draftPreview.sgstRate}%)</span>
                          <span>₹{draftPreview.sgstAmount?.toLocaleString('en-IN')}</span>
                        </div>
                      ) : null}
                      {draftPreview.igstAmount ? (
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">IGST ({draftPreview.igstRate}%)</span>
                          <span>₹{draftPreview.igstAmount?.toLocaleString('en-IN')}</span>
                        </div>
                      ) : null}
                      <div className="flex justify-between border-t border-border pt-2 font-bold text-lg">
                        <span>Total</span>
                        <span className="text-primary">₹{draftPreview.totalAmount?.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button 
                  size="lg" 
                  onClick={handleSaveInvoice}
                  disabled={createInvoice.isPending}
                  className="rounded-full px-8 shadow-lg shadow-primary/20 h-12"
                >
                  {createInvoice.isPending ? "Saving..." : "Save Invoice & Deduct 1 Credit"}
                  {!createInvoice.isPending && <ArrowRight className="ml-2 w-4 h-4" />}
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-8 bg-muted/50 p-1 rounded-xl h-14">
                  <TabsTrigger value="text" className="rounded-lg text-base h-full data-[state=active]:bg-background data-[state=active]:shadow-sm">
                    <FileText className="w-4 h-4 mr-2" />
                    Text Input
                  </TabsTrigger>
                  <TabsTrigger value="image" className="rounded-lg text-base h-full data-[state=active]:bg-background data-[state=active]:shadow-sm">
                    <UploadCloud className="w-4 h-4 mr-2" />
                    Screenshot Upload
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="text" className="mt-0">
                  <Card className="border-border shadow-sm">
                    <CardContent className="p-6">
                      <div className="relative">
                        <Textarea 
                          placeholder={"Type invoice details in Hindi or English\n\nExample: Rahul website 50000 Delhi"}
                          className="min-h-[240px] text-lg p-6 bg-muted/30 border-muted focus-visible:ring-primary/20 resize-none"
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                        />
                        <div className="absolute bottom-4 right-4 text-xs text-muted-foreground">
                          {textInput.length} chars
                        </div>
                      </div>
                      <div className="mt-6 flex justify-end">
                        <Button 
                          size="lg" 
                          onClick={handleGenerateFromText}
                          disabled={isGenerating || !textInput.trim() || credits <= 0}
                          className="rounded-full px-8 shadow-lg shadow-primary/20 group h-12"
                        >
                          {isGenerating ? (
                            <>Generating...</>
                          ) : (
                            <>
                              Generate Magic
                              <Zap className="ml-2 w-4 h-4 fill-current group-hover:scale-110 transition-transform" />
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
                
                <TabsContent value="image" className="mt-0">
                  <Card className="border-border shadow-sm">
                    <CardContent className="p-6">
                      <div 
                        className={`border-2 border-dashed rounded-2xl p-12 text-center transition-colors duration-200 flex flex-col items-center justify-center min-h-[300px] cursor-pointer ${isDragging ? 'border-primary bg-primary/5' : 'border-border bg-muted/20 hover:bg-muted/50'}`}
                        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleFileDrop}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <input 
                          type="file" 
                          ref={fileInputRef} 
                          onChange={handleFileSelect} 
                          className="hidden" 
                          accept="image/*"
                        />
                        
                        {isGenerating ? (
                          <div className="space-y-4">
                            <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto"></div>
                            <p className="text-lg font-medium">Extracting details with AI...</p>
                          </div>
                        ) : (
                          <>
                            <div className="w-20 h-20 bg-background rounded-full shadow-sm flex items-center justify-center text-primary mb-6 border border-border">
                              <UploadCloud className="w-10 h-10" />
                            </div>
                            <h3 className="text-xl font-bold mb-2">Upload WhatsApp Screenshot</h3>
                            <p className="text-muted-foreground max-w-md mx-auto mb-6">
                              Drag and drop an image of chat, handwritten note, or bill, or click to browse files.
                            </p>
                            <Button variant="outline" className="rounded-full bg-background">Select Image</Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DashboardLayout>
  );
}
