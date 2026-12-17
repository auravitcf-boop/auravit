import {
  Activity,
  Apple,
  Baby,
  Bone,
  Brain,
  Droplet,
  Dumbbell,
  FlaskConical,
  Flower2,
  HeartPulse,
  Leaf,
  Package,
  Pill,
  Scale,
  Shield,
  Smile,
  Sparkles,
  SprayCan,
  Stethoscope,
  Sun,
  Syringe,
  Tag,
  TestTube,
  Zap,
} from "lucide-react";
import type { ComponentType } from "react";

type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" | "false" }>;

/** Ícone desenhado para a loja: grade 24 px, traço arredondado mais fino que o padrão. */
function drawn(paths: string[]) {
  const d = paths.join("");
  return function DrawnIcon({ className }: { className?: string }) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden
      >
        <path d={d} />
      </svg>
    );
  };
}

const Waist = drawn([
  "M6.5 2c.5 1.8 1.3 3.2 1.7 4.6.4 1.6.4 3-.4 4.8-1 2-1.4 4.2-1.4 10.1",
  "M17.5 2c-.5 1.8-1.3 3.2-1.7 4.6-.3 1-.4 1.8-.4 2.4",
  "M15.6 11.2c.3 1.2 1 2.1 1.4 3.2.5 1.6.6 4 .6 7.1",
  "M8.2 6.6c2.5-.7 5.1-.7 7.6 0",
  "M12 10.6v.6",
  "M7.2 14.1c.6.3 1.2.4 1.8.5",
  "M10.9 14.7c2 .1 4-.1 5.8-.7",
  "M6.4 20c1.6.5 3 .5 4.2-.1.9.4 1.9.4 2.8 0 1.2.6 2.6.6 4.2.1",
  "M1 10h3.6",
  "M3.2 8.6 4.6 10l-1.4 1.4",
  "M23 10h-3.6",
  "M20.8 8.6 19.4 10l1.4 1.4",
]);

const Peptide = drawn([
  "M20.6 5.98A10.5 4.2 -35 1 0 3.4 18.02A10.5 4.2 -35 1 0 20.6 5.98",
  "M20.04 18.75A10.5 4.2 40 1 0 3.96 5.25A10.5 4.2 40 1 0 20.04 18.75",
  "M9.8 12a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0",
  "M10.8 4a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0",
  "M17.8 12.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0",
  "M12 9.8V5.2",
  "M13 5l5.2 6.4",
  "M14.2 12.2h3.6",
]);

const PerfumeBottle = drawn([
  "M8 2h8a.8.8 0 0 1 .8.8v1.6L15 5.4H9L7.2 4.4V2.8A.8.8 0 0 1 8 2z",
  "M9.6 5.4V8",
  "M14.4 5.4V8",
  "M5.3 8h13.4a.8.8 0 0 1 .8.8v11.9a.8.8 0 0 1-.8.8H5.3a.8.8 0 0 1-.8-.8V8.8a.8.8 0 0 1 .8-.8z",
  "M9.1 11.5h5.8a.6.6 0 0 1 .6.6v5.3a.6.6 0 0 1-.6.6H9.1a.6.6 0 0 1-.6-.6v-5.3a.6.6 0 0 1 .6-.6z",
  "M11 14.7h2",
]);

const Shine = drawn([
  "M9.5 6.5Q10.7 12.8 17 14Q10.7 15.2 9.5 21.5Q8.3 15.2 2 14Q8.3 12.8 9.5 6.5z",
  "M18.5 2Q19.06 4.94 22 5.5Q19.06 6.06 18.5 9Q17.94 6.06 15 5.5Q17.94 4.94 18.5 2z",
]);

/** Ícones que o admin pode escolher para cada categoria (guardados pela chave). */
export const CATEGORY_ICONS: { key: string; label: string; Icon: IconComponent }[] = [
  { key: "waist", label: "Emagrecimento", Icon: Waist },
  { key: "peptide", label: "Peptídeos", Icon: Peptide },
  { key: "perfume-bottle", label: "Perfumes", Icon: PerfumeBottle },
  { key: "shine", label: "Estética (brilho)", Icon: Shine },
  { key: "tag", label: "Etiqueta", Icon: Tag },
  { key: "scale", label: "Balança", Icon: Scale },
  { key: "syringe", label: "Seringa", Icon: Syringe },
  { key: "pill", label: "Comprimido", Icon: Pill },
  { key: "flask", label: "Frasco", Icon: FlaskConical },
  { key: "test-tube", label: "Tubo", Icon: TestTube },
  { key: "dumbbell", label: "Treino", Icon: Dumbbell },
  { key: "heart", label: "Saúde", Icon: HeartPulse },
  { key: "stethoscope", label: "Médico", Icon: Stethoscope },
  { key: "activity", label: "Energia", Icon: Activity },
  { key: "zap", label: "Raio", Icon: Zap },
  { key: "brain", label: "Mente", Icon: Brain },
  { key: "bone", label: "Ossos", Icon: Bone },
  { key: "shield", label: "Proteção", Icon: Shield },
  { key: "sparkles", label: "Estética", Icon: Sparkles },
  { key: "smile", label: "Beleza", Icon: Smile },
  { key: "spray", label: "Perfume", Icon: SprayCan },
  { key: "flower", label: "Flor", Icon: Flower2 },
  { key: "droplet", label: "Gota", Icon: Droplet },
  { key: "leaf", label: "Natural", Icon: Leaf },
  { key: "apple", label: "Nutrição", Icon: Apple },
  { key: "sun", label: "Sol", Icon: Sun },
  { key: "baby", label: "Infantil", Icon: Baby },
  { key: "package", label: "Caixa", Icon: Package },
];

export function CategoryIcon({ name, className }: { name: string | undefined; className?: string }) {
  const Icon = CATEGORY_ICONS.find((i) => i.key === name)?.Icon ?? Tag;
  return <Icon className={className} aria-hidden="true" />;
}
