import { Loader2, ChevronDown, ImagePlus, Plus, X, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { brl } from "@/utils/format";
import { CategoryIcon } from "@/components/catalog/category-icons";
import { buildCategoryTree, categoryPathNames, flattenTree } from "@/utils/category-tree";
import { type CatalogCategory, uploadProductImage } from "@/services/db";
import { num, money2 } from "@/components/admin/products/product-model";

export function Section({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="border-b border-border/40 pb-4">
        <h3 className="text-sm font-bold uppercase tracking-[0.2em] text-foreground">{title}</h3>
        {description && <p className="mt-1 text-xs text-muted-foreground/60">{description}</p>}
      </div>
      <div className="grid gap-5">{children}</div>
    </div>
  );
}

/** Escolhe a categoria na árvore (categoria, subcategoria ou sub da sub), com busca. */
export function TreeCategoryPicker({
  valueId,
  fallback,
  categories,
  onChange,
}: {
  valueId: string;
  fallback: string;
  categories: CatalogCategory[];
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const rows = useMemo(() => flattenTree(buildCategoryTree(categories)), [categories]);
  const t = term.trim().toLowerCase();
  const filtered = t ? rows.filter((r) => r.path.join(" ").toLowerCase().includes(t)) : rows;
  const current = valueId ? categoryPathNames(valueId, categories) : [];
  const label = current.length
    ? current.join(" › ")
    : fallback && fallback !== "Sem categoria"
      ? fallback
      : "";
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-muted/20 px-3.5 py-2 text-sm shadow-sm transition-all hover:bg-accent focus:border-primary focus:outline-none"
        >
          <span
            className={cn(
              "truncate",
              label ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {label || "Selecione"}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80 rounded-xl border-border bg-popover p-2 shadow-2xl"
      >
        <Input
          placeholder="Buscar categoria..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="h-10 rounded-xl border-border bg-muted/20 text-sm text-foreground focus:border-primary"
        />
        <ul className="mt-2 max-h-72 space-y-0.5 overflow-y-auto pr-1">
          {filtered.map(({ node, path }) => (
            <li key={node.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(node.id);
                  setOpen(false);
                  setTerm("");
                }}
                style={{ paddingLeft: t ? 10 : 10 + (node.depth - 1) * 18 }}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg py-2 pr-3 text-left text-sm transition-all hover:bg-accent",
                  valueId === node.id ? "bg-primary font-bold text-white" : "text-foreground",
                  node.depth > 1 && valueId !== node.id && "text-muted-foreground",
                )}
              >
                <CategoryIcon name={node.icon} className="h-4 w-4 shrink-0 opacity-80" />
                <span className="truncate">{t ? path.join(" › ") : node.name}</span>
              </button>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-3 py-3 text-xs text-muted-foreground">
              Nenhuma categoria encontrada. Crie na aba Categorias.
            </li>
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function CategoryPicker({
  value,
  options,
  onChange,
  placeholder = "Escolha ou digite...",
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const filtered = options.filter((o) => o.toLowerCase().includes(term.toLowerCase()));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-11 w-full items-center justify-between rounded-xl border border-border bg-muted/20 px-3.5 py-2 text-sm transition-all hover:bg-accent focus:border-primary focus:outline-none shadow-sm"
        >
          <span className={value ? "text-foreground font-medium" : "text-muted-foreground"}>
            {value || placeholder}
          </span>
          <ChevronDown className="h-4 w-4 text-[var(--muted-foreground)]" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-64 border-border bg-popover p-2 rounded-xl shadow-2xl animate-in fade-in zoom-in-95 duration-100"
      >
        <Input
          placeholder="Buscar ou criar..."
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="h-10 border-border bg-muted/20 text-sm text-foreground focus:border-primary rounded-xl"
        />

        <ul className="mt-2 max-h-56 overflow-y-auto space-y-1 pr-1 scrollbar-thin">
          {filtered.map((o) => (
            <li key={o}>
              <button
                type="button"
                onClick={() => {
                  onChange(o);
                  setOpen(false);
                }}
                className={`w-full rounded-lg px-3 py-2.5 text-left text-sm transition-all hover:bg-accent ${value === o ? "bg-primary font-bold text-white shadow-md shadow-primary/20" : "text-muted-foreground"}`}
              >
                {o}
              </button>
            </li>
          ))}
          {term.trim() && !filtered.some((o) => o.toLowerCase() === term.toLowerCase()) && (
            <li>
              <button
                type="button"
                onClick={() => {
                  onChange(term.trim());
                  setOpen(false);
                }}
                className="w-full rounded-lg bg-primary px-3 py-2.5 text-left text-sm font-bold text-white hover:bg-primary/90 shadow-lg shadow-primary/20 border-none"
              >
                Criar "{term.trim()}"
              </button>
            </li>
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function FormSection({
  index,
  title,
  children,
}: {
  index: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-muted/20 p-5">
      <header className="mb-4 flex items-center gap-2">
        <span className="grid h-6 w-6 place-items-center rounded-sm bg-card text-[10px] font-bold text-foreground border border-border">
          {index}
        </span>
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          {title}
        </h3>
      </header>
      {children}
    </section>
  );
}

export function MoneyField({
  label,
  value,
  onChange,
  readOnly,
  required,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  required?: boolean;
}) {
  return (
    <div>
      <FieldLabel required={required}>{label}</FieldLabel>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-extrabold text-muted-foreground">
          R$
        </span>
        <Input
          value={value}
          readOnly={readOnly}
          title={readOnly ? "Calculado sozinho" : undefined}
          onChange={(e) => onChange?.(e.target.value.replace(/[^0-9,.]/g, ""))}
          inputMode="decimal"
          placeholder="0,00"
          className={cn(
            "h-11 rounded-xl border-border bg-muted/30 pl-9 text-foreground transition-all focus:border-primary",
            readOnly && "border-dashed bg-primary/5 text-muted-foreground",
          )}
        />
      </div>
    </div>
  );
}

export function FieldLabel({
  children,
  required,
}: {
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <Label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
      {children}
      {required && <span className="text-[#ff8a8a]"> *</span>}
    </Label>
  );
}

export function PlainField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Input
        value={value}
        inputMode="numeric"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-xl border-border bg-muted/30"
      />
    </div>
  );
}

export function ChoiceField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-11 rounded-xl border-border bg-muted/30">
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-popover">
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function SwitchLine({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5 text-sm font-semibold text-foreground">
      {label}
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

export function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3 transition-colors hover:bg-accent">
      <Switch checked={checked} onCheckedChange={onChange} />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </label>
  );
}

export function Card({
  icon,
  title,
  subtitle,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5",
        className,
      )}
    >
      <header className="flex items-start gap-3">
        <span className="mt-0.5 text-muted-foreground">{icon}</span>
        <div className="min-w-0">
          <h3 className="text-base font-bold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

export const STEP_NAMES = ["Produto", "Preço", "Detalhes", "Descrição", "Na loja"];

/** Rótulo de campo do cadastro em etapas. */
export function StepLabel({
  children,
  required,
  optional,
  small,
}: {
  children: React.ReactNode;
  required?: boolean;
  optional?: boolean;
  small?: boolean;
}) {
  return (
    <span
      className={cn(
        "mb-1.5 flex items-center gap-1 font-semibold",
        small ? "text-xs text-muted-foreground" : "text-[13px] text-foreground/90",
      )}
    >
      {children}
      {required && <span className="text-primary">*</span>}
      {optional && (
        <span className="ml-0.5 text-xs font-medium text-muted-foreground">opcional</span>
      )}
    </span>
  );
}

/** Campo de número (R$, %, ampolas...), com um botão opcional no canto. */
export function NumBox({
  value,
  onChange,
  ariaLabel,
  prefix = "R$",
  suffix,
  placeholder,
  money = true,
  integer,
  readOnly,
  autoFocus,
  action,
}: {
  value: string;
  onChange?: (v: string) => void;
  ariaLabel: string;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
  /** Formata com 2 casas ao sair do campo. */
  money?: boolean;
  integer?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  action?: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void };
}) {
  return (
    <div
      className={cn(
        "flex h-11 items-center rounded-xl border border-border bg-[#12161b] transition focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20",
        readOnly && "border-dashed bg-transparent",
      )}
    >
      {prefix && (
        <span className="shrink-0 pl-3.5 text-xs font-extrabold text-muted-foreground">
          {prefix}
        </span>
      )}
      <input
        value={value}
        readOnly={readOnly}
        tabIndex={readOnly ? -1 : undefined}
        autoFocus={autoFocus}
        inputMode={integer ? "numeric" : "decimal"}
        autoComplete="off"
        placeholder={placeholder ?? (money ? "0,00" : "")}
        aria-label={ariaLabel}
        onChange={(e) => onChange?.(e.target.value.replace(integer ? /[^0-9]/g : /[^0-9,.]/g, ""))}
        onBlur={(e) => {
          const raw = e.target.value;
          if (!money || readOnly || !raw) return;
          const n = num(raw);
          if (!isFinite(n)) return;
          const f = money2(n);
          if (f !== value) onChange?.(f);
        }}
        className={cn(
          "num h-full min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/60",
          prefix ? "px-2" : "pl-3.5 pr-2",
          readOnly && "text-muted-foreground",
        )}
      />
      {suffix && (
        <span className="shrink-0 pr-3.5 text-xs font-bold text-muted-foreground">{suffix}</span>
      )}
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          aria-label={action.label}
          title={action.label}
          aria-expanded={!!action.active}
          className={cn(
            "mr-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition hover:bg-accent hover:text-foreground",
            action.active && "bg-primary/15 text-primary hover:bg-primary/15 hover:text-primary",
          )}
        >
          {action.icon}
        </button>
      )}
    </div>
  );
}

/** Escolha em cartões com ícone e nome. */
export function IconPick<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string, React.ReactNode][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2.5 sm:grid-cols-2">
      {options.map(([id, text, icon]) => {
        const on = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(id)}
            className={cn(
              "flex min-h-[60px] items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left transition",
              on
                ? "border-primary bg-primary/[0.07]"
                : "border-border bg-[#12161b] hover:border-[#323c47]",
            )}
          >
            <span
              className={cn(
                "grid h-10 w-10 shrink-0 place-items-center rounded-[11px]",
                on ? "bg-primary/15 text-[#6db5f7]" : "bg-[#1c232b] text-muted-foreground",
              )}
            >
              {icon}
            </span>
            <span className="text-sm font-extrabold text-foreground">{text}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Escolha entre poucas opções, lado a lado. */
export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-xl border border-border bg-[#12161b] p-[3px]"
    >
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "min-h-[44px] min-w-0 flex-1 whitespace-nowrap rounded-[10px] px-2.5 text-sm font-bold transition",
            value === id
              ? "bg-[#26303a] text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function SelectBox({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="min-w-0">
      <StepLabel>{label}</StepLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          aria-label={label}
          className="h-11 rounded-xl border-border bg-[#12161b] text-[15px]"
        >
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-popover">
          {options.map((o) => (
            <SelectItem key={o} value={o} className="py-2.5">
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** "+ Adicionar preço promocional": abre o campo; o X tira a promoção. */
export function PromoField({
  open,
  value,
  label = "Preço promocional",
  onOpen,
  onChange,
  onRemove,
}: {
  open: boolean;
  value: string;
  label?: string;
  onOpen: () => void;
  onChange: (v: string) => void;
  onRemove: () => void;
}) {
  if (!open)
    return (
      <button
        type="button"
        onClick={onOpen}
        className="-my-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 text-sm font-bold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <Plus className="h-4 w-4" strokeWidth={2.4} /> Adicionar {label.toLowerCase()}
      </button>
    );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="min-w-0">
        <StepLabel>{label}</StepLabel>
        <NumBox
          ariaLabel={label}
          value={value}
          onChange={onChange}
          autoFocus={!value}
          action={{
            icon: <X className="h-4 w-4" />,
            label: "Tirar preço promocional",
            onClick: onRemove,
          }}
        />
        <p className="mt-1.5 text-xs text-muted-foreground">Na loja aparece “De … por …”.</p>
      </div>
    </div>
  );
}

export function ProfitLine({
  profit,
  margin,
  label = "Lucro",
}: {
  profit: number;
  margin: number;
  label?: string;
}) {
  const tone = profit >= 0 ? "text-emerald-400" : "text-red-400";
  return (
    <p className="text-sm text-muted-foreground">
      {label} <b className={cn("num font-extrabold", tone)}>{brl(profit)}</b>
      <span className="mx-1.5">·</span>
      margem <b className={cn("num font-extrabold", tone)}>{Math.round(margin)}%</b>
    </p>
  );
}

/** Foto do produto: arraste ou clique. A Cloudflare tira o fundo; se falhar, a foto fica como está. */
/** Espaço pequeno para uma foto extra da galeria: clique para enviar, X para tirar. */
export function ExtraPhotoSlot({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (url: string) => void;
  /** Os espaços enchem em ordem: o próximo só abre depois do anterior. */
  disabled?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const send = async (f: File) => {
    if (!f.type.startsWith("image/")) return void toast.error("Envie uma imagem (JPG ou PNG)");
    if (f.size > 8 * 1024 * 1024) return void toast.error("Imagem até 8MB");
    setUploading(true);
    try {
      // Fotos extras vão como estão (embalagem, verso, rótulo): sem tirar o fundo.
      onChange(await uploadProductImage(f));
    } catch {
      toast.error("Não foi possível enviar a foto. Tente novamente.");
    } finally {
      setUploading(false);
    }
  };
  if (value)
    return (
      <div className="relative grid h-full min-h-[44px] place-items-center rounded-xl border-[1.5px] border-border bg-[#12161b]">
        <img
          src={value}
          alt="Foto extra do produto"
          className="max-h-[40px] max-w-[85%] object-contain"
        />
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Tirar esta foto extra"
          className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-destructive text-destructive-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  return (
    <label
      className={cn(
        "relative grid h-full min-h-[44px] place-items-center rounded-xl border-[1.5px] border-dashed border-border bg-[#12161b] text-muted-foreground transition",
        disabled
          ? "cursor-not-allowed opacity-40"
          : "cursor-pointer hover:border-primary hover:text-primary",
      )}
      title={disabled ? "Envie as fotos em ordem" : "Enviar foto extra"}
    >
      {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={disabled || uploading}
        aria-label="Enviar foto extra do produto"
        onChange={(e) => {
          const input = e.currentTarget;
          const f = input.files?.[0];
          if (f) void send(f).finally(() => (input.value = ""));
        }}
      />
    </label>
  );
}

export function PhotoDrop({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState("Enviando...");
  const [over, setOver] = useState(false);
  const send = async (f: File) => {
    if (!f.type.startsWith("image/")) return void toast.error("Envie uma imagem (JPG ou PNG)");
    if (f.size > 8 * 1024 * 1024) return void toast.error("Imagem até 8MB");
    setUploading(true);
    try {
      const url = await uploadProductImage(f, {
        removeBg: true,
        onBgStart: () => setStatus("Tirando o fundo..."),
        onBgError: () =>
          toast.warning("Não deu para tirar o fundo desta foto. Ela foi enviada como está."),
      });
      onChange(url);
    } catch {
      toast.error("Não foi possível enviar a foto. Tente novamente.");
    } finally {
      setUploading(false);
      setStatus("Enviando...");
    }
  };
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && !uploading) void send(f);
      }}
      className={cn(
        "relative grid min-h-[150px] cursor-pointer place-items-center overflow-hidden rounded-xl border-[1.5px] border-dashed border-border bg-[#12161b] p-3 text-center transition hover:border-primary",
        over && "border-primary bg-primary/5",
        value && "border-solid",
      )}
    >
      {value ? (
        <>
          <img
            src={value}
            alt="Foto do produto"
            className="absolute inset-0 h-full w-full object-contain p-2"
          />
          <span className="absolute bottom-2 right-2 rounded-lg bg-background/85 px-2 py-1 text-xs font-bold text-foreground">
            Trocar foto
          </span>
        </>
      ) : (
        <span className="flex flex-col items-center gap-1.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary">
            <Upload className="h-5 w-5" />
          </span>
          <b className="text-sm font-bold text-foreground">Enviar foto</b>
          <span className="text-xs text-muted-foreground">Arraste ou clique · JPG ou PNG</span>
        </span>
      )}
      {uploading && (
        <span className="absolute inset-0 grid place-items-center bg-background/80 px-2 text-center text-xs font-medium text-foreground">
          {status}
        </span>
      )}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={uploading}
        aria-label="Enviar foto do produto"
        onChange={(e) => {
          const input = e.currentTarget;
          const f = input.files?.[0];
          if (f) void send(f).finally(() => (input.value = ""));
        }}
      />
    </label>
  );
}
