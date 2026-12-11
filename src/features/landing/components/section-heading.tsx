import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  muted?: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
}

/** Título de seção no padrão da marca: 1ª frase forte, 2ª em cinza. */
export function SectionHeading({ eyebrow, title, muted, description, align = "center", className }: SectionHeadingProps) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && (
        <p className="mb-4 text-xs font-medium tracking-[0.14em] text-brand uppercase">{eyebrow}</p>
      )}
      <h2 className="headline text-3xl text-balance sm:text-[2.75rem]">
        {title} {muted && <span className="headline-muted">{muted}</span>}
      </h2>
      {description && <p className="mt-5 text-base text-pretty text-muted-foreground">{description}</p>}
    </div>
  );
}
