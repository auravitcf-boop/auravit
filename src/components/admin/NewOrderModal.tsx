
import { WhatsAppButton } from "@/components/ui/WhatsAppButton";
import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { 
  ChevronDown, History, MessageSquareText, Pencil, Percent, Plus, Search, Trash2, X, Package, 
  UserPlus, Minus, User, Phone, CreditCard, Mail, MapPin, Building, ChevronRight, Check,
  AlertCircle, ArrowRight, LayoutList, Link, Copy, CheckCircle2, ShoppingBag, Truck, FileText
} from "lucide-react";

import { toast } from "sonner";
import { cn } from "@/lib/utils";

import type { DiscountType, Order, OrderItem, OrderStatus, Product, Client } from "@/types";
import type { OrderInput } from "@/services/db";
import { computeLineTotal, computeOrderProfit, computeOrderTotals, hasAmpouleVariant, ORDER_STATUS_LABEL } from "@/types";
import { brl, digitsOnly, formatDate, maskPhone } from "@/utils/format";
import { StatusBadge } from "./DashboardTab";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

import {
  useOrders, useOrderMutations, useProducts, useClients, useClientMutations
} from "@/hooks/useDb";
import { OrderMessageDialog } from "./OrderMessageDialog";
import { OrderMessageDropdown } from "./OrderMessageDropdown";

const STATUSES: OrderStatus[] = [
  "pending", "confirmed", "delivering", "delivered", "dispatched", "cancelled",
];
const LABEL = ORDER_STATUS_LABEL;

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const local = new Date(d.getTime() - (d.getTimezoneOffset() * 60000));
  return local.toISOString().slice(0, 16);
}

function parseDateInput(s: string, fallback: Date): number {
  if (!s) return fallback.getTime();
  const d = new Date(s);
  return isNaN(d.getTime()) ? fallback.getTime() : d.getTime();
}

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-6", className)}>
      <div>
        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
        <div className="mt-4 h-px bg-border/20" />
      </div>
      <div className="space-y-4">
        {children}
      </div>
    </div>
  );
}

function StepIndicator({ current }: { current: number }) {
  const steps = ["Cliente", "Itens", "Entrega", "Resumo"];
  return (
    <div className="flex items-center justify-between px-6 mb-8 mt-2">
      {steps.map((step, i) => (
        <div key={step} className="flex flex-col items-center gap-2">
          <div className={cn(
            "h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold transition-all",
            i < current ? "bg-primary text-primary-foreground" : 
            i === current ? "border-2 border-primary text-primary" : 
            "bg-muted/10 text-muted-foreground"
          )}>
            {i < current ? <Check className="h-4 w-4" /> : i + 1}
          </div>
          <span className={cn("text-[10px] font-bold uppercase tracking-wider", i === current ? "text-primary" : "text-muted-foreground")}>{step}</span>
        </div>
      ))}
    </div>
  );
}

// (Rest of the file follows, truncated for brevity, I will re-implement the dialog)
