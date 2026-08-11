import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowUpRight, ShoppingCart, TrendingUp, CheckCircle2, AlarmClock } from "lucide-react";

export function KpiCard({
  icon: Icon, label, value, hint, tone = "brand"
}: {
  icon: any; label: string; value: string | number; hint?: string; tone?: string;
}) {
  return (
    <Card className="glass-card border-t-0 p-5 shadow-none transition-all hover:border-white/15">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
          <h3 className="mt-2 text-3xl font-bold tracking-tight text-foreground">{value}</h3>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className="rounded-xl bg-white/5 p-2 text-primary">
          <Icon size={20} />
        </div>
      </div>
    </Card>
  );
}
