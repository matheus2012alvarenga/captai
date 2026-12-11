"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2, MapPin, QrCode, Search, Smartphone, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { siteConfig } from "@/config/site";
import { titleCase } from "@/features/companies/format";
import { NICHOS, normalizeTerm, type Nicho } from "@/features/companies/nichos";
import { ABERTURAS, PORTES, PORTE_LABEL, type Abertura, type Porte } from "@/features/companies/schemas";
import { Logo } from "@/features/landing/components/logo";
import { OFERTAS, SUGESTOES_OFERTA } from "@/features/messages/templates";
import { useChannels } from "@/features/whatsapp/components/channels-provider";
import { formatNumero } from "@/features/whatsapp/types";
import { cn } from "@/lib/utils";
import { fetchBairros, finishOnboarding, previewCount, saveStep1, saveStep2, saveStep3 } from "../actions";
import type { ActionResult } from "../schemas";
import { FieldShell, Pill, inputCls } from "./form-ui";

const CityMap = dynamic(() => import("./city-map"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-surface" />,
});

export interface WizardInitial {
  step: number;
  bemvindo: boolean;
  profile: { nome: string; empresa: string; oQueVende: string; oferta: string | null; ticketMedio: number | null; diferencial: string };
  prefs: {
    uf: string | null;
    municipioIbge: number | null;
    bairros: string[];
    nicho: string | null;
    portes: Porte[];
    abertura: Abertura;
    soMatriz: boolean;
    soCelular: boolean;
    excluirAbordadas: boolean;
    semSite: boolean;
  };
  cidades: { uf: string; ibge: number; nome: string; total: number }[];
  estados: { sigla: string; nome: string }[];
}

const STEPS = ["O que você vende?", "Onde?", "Quem abordar?", "Conectar WhatsApp"] as const;
const fmtN = (n: number) => n.toLocaleString("pt-BR");

function detectOferta(text: string): string {
  const t = ` ${normalizeTerm(text)} `;
  let best: { slug: string; len: number } | null = null;
  for (const o of OFERTAS) for (const termo of o.termos) if (t.includes(` ${termo} `) || t.includes(` ${termo}s `)) if (!best || termo.length > best.len) best = { slug: o.slug, len: termo.length };
  return best?.slug ?? "outro";
}

export function OnboardingWizard({ initial }: { initial: WizardInitial }) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(Math.min(Math.max(initial.step, 1), 4));
  const [dir, setDir] = useState(1);
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  // ── estado dos passos ──────────────────────────────────────────────
  const [s1, setS1] = useState({
    oQueVende: initial.profile.oQueVende,
    oferta: initial.profile.oferta ?? "",
    ticketMedio: initial.profile.ticketMedio ? String(initial.profile.ticketMedio).replace(".", ",") : "",
    diferencial: initial.profile.diferencial,
    nome: initial.profile.nome,
    empresa: initial.profile.empresa,
  });
  const ufs = useMemo(() => [...new Set(initial.cidades.map((c) => c.uf))], [initial.cidades]);
  const [s2, setS2] = useState({
    uf: initial.prefs.uf ?? ufs[0] ?? "",
    municipioIbge: initial.prefs.municipioIbge,
    bairros: initial.prefs.bairros,
  });
  const [s3, setS3] = useState({
    nicho: initial.prefs.nicho,
    portes: initial.prefs.portes,
    abertura: initial.prefs.abertura,
    soMatriz: initial.prefs.soMatriz,
    soCelular: initial.prefs.soCelular,
    excluirAbordadas: initial.prefs.excluirAbordadas,
    semSite: initial.prefs.semSite,
  });

  useEffect(() => {
    if (initial.bemvindo) toast.success("Assinatura confirmada! Seu teste grátis começou.", { description: "Vamos configurar sua prospecção em 4 passos." });
  }, [initial.bemvindo]);

  // Ao editar, some o erro dos campos que mudaram
  const withClear =
    <T extends Record<string, unknown>>(prev: T, set: (v: T) => void) =>
    (next: T) => {
      const changed = Object.keys(next).filter((k) => next[k] !== prev[k]);
      if (changed.length) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !changed.includes(k))));
      set(next);
    };

  const go = (to: number) => {
    setDir(to > step ? 1 : -1);
    setErrors({});
    setStep(to);
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const submit = (fn: () => Promise<ActionResult>, next: number) =>
    startTransition(async () => {
      const r = await fn();
      if (r.ok) go(next);
      else {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.error);
      }
    });

  const onContinue = () => {
    if (step === 1) submit(() => saveStep1({ ...s1, oferta: s1.oferta || detectOferta(s1.oQueVende) }), 2);
    else if (step === 2) submit(() => saveStep2(s2), 3);
    else if (step === 3) submit(() => saveStep3(s3), 4);
  };

  return (
    <div className="min-h-dvh bg-surface">
      {/* Topo com progresso */}
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-4 px-4">
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
            <Logo /> <span className="truncate">{siteConfig.name}</span>
          </span>
          <span className="shrink-0 text-xs text-ink-muted">
            Passo {step} de 4 · <span className="text-ink">{STEPS[step - 1]}</span>
          </span>
        </div>
        <div className="h-1 bg-line" role="progressbar" aria-label="Progresso do onboarding" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step}>
          <motion.div className="h-full bg-brand" initial={false} animate={{ width: `${(step / 4) * 100}%` }} transition={{ duration: reduce ? 0 : 0.25, ease: "easeOut" }} />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.section
            key={step}
            custom={dir}
            initial={reduce ? false : { opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: dir * -24 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            aria-labelledby="passo-titulo"
          >
            {step === 1 && <Step1 value={s1} onChange={withClear(s1, setS1)} errors={errors} />}
            {step === 2 && <Step2 value={s2} onChange={withClear(s2, setS2)} errors={errors} cidades={initial.cidades} estados={initial.estados} ufs={ufs} />}
            {step === 3 && <Step3 value={s3} onChange={withClear(s3, setS3)} errors={errors} cidadeNome={initial.cidades.find((c) => c.ibge === s2.municipioIbge)?.nome ?? ""} bairros={s2.bairros} />}
            {step === 4 && <Step4 />}
          </motion.section>
        </AnimatePresence>

        {/* Navegação */}
        <div className="mt-8 flex items-center justify-between gap-3">
          {step > 1 ? (
            <Button type="button" variant="ghost" onClick={() => go(step - 1)} disabled={pending} className="h-10">
              <ArrowLeft /> Voltar
            </Button>
          ) : (
            <span />
          )}
          {step < 4 ? (
            <Button type="button" onClick={onContinue} disabled={pending} className="h-10 min-w-36 bg-brand text-white hover:bg-brand-hover">
              {pending ? <Loader2 className="animate-spin" /> : null}
              Continuar {!pending && <ArrowRight />}
            </Button>
          ) : (
            <form action={finishOnboarding}>
              <FinishButton />
            </form>
          )}
        </div>
      </main>
    </div>
  );
}

function FinishButton() {
  const [clicked, setClicked] = useState(false);
  return (
    <Button type="submit" onClick={() => setClicked(true)} className="h-10 bg-brand text-white hover:bg-brand-hover">
      {clicked ? <Loader2 className="animate-spin" /> : <Sparkles />}
      Ver minhas empresas
    </Button>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-6">
      <h1 id="passo-titulo" className="text-2xl text-ink sm:text-3xl">
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>
    </div>
  );
}

// ── Passo 1 ───────────────────────────────────────────────────────────
type S1 = { oQueVende: string; oferta: string; ticketMedio: string; diferencial: string; nome: string; empresa: string };

function Step1({ value, onChange, errors }: { value: S1; onChange: (v: S1) => void; errors: Record<string, string> }) {
  const set = (patch: Partial<S1>) => onChange({ ...value, ...patch });
  return (
    <>
      <StepTitle title="O que você vende?" subtitle="Eu uso isso para escrever as mensagens do seu jeito." />
      <div className="card-soft space-y-5 p-5 sm:p-6">
        <FieldShell label="Seu produto ou serviço" error={errors.oQueVende}>
          {(p) => (
            <input
              {...p}
              className={inputCls}
              value={value.oQueVende}
              maxLength={200}
              placeholder="Ex.: sites para clínicas e consultórios"
              onChange={(e) => set({ oQueVende: e.target.value, oferta: detectOferta(e.target.value) })}
            />
          )}
        </FieldShell>
        <div className="-mt-2 flex flex-wrap gap-2" aria-label="Sugestões">
          {SUGESTOES_OFERTA.map((s) => (
            <Pill key={s.oferta} active={value.oferta === s.oferta} onClick={() => set({ oferta: s.oferta, oQueVende: value.oQueVende && value.oferta === s.oferta ? value.oQueVende : s.texto })}>
              {value.oferta === s.oferta && <Check className="size-3.5" />} {s.label}
            </Pill>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FieldShell label="Ticket médio" hint="opcional" error={errors.ticketMedio}>
            {(p) => (
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-ink-muted">R$</span>
                <input {...p} inputMode="decimal" className={cn(inputCls, "pl-9")} value={value.ticketMedio} placeholder="1.500" onChange={(e) => set({ ticketMedio: e.target.value.replace(/[^\d.,]/g, "") })} />
              </div>
            )}
          </FieldShell>
          <FieldShell label="Seu diferencial" hint="opcional" error={errors.diferencial}>
            {(p) => <input {...p} className={inputCls} value={value.diferencial} maxLength={300} placeholder="Ex.: entrega em 7 dias" onChange={(e) => set({ diferencial: e.target.value })} />}
          </FieldShell>
        </div>

        <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <FieldShell label="Seu nome" error={errors.nome}>
            {(p) => <input {...p} className={inputCls} value={value.nome} maxLength={60} autoComplete="given-name" placeholder="Ex.: Ana" onChange={(e) => set({ nome: e.target.value })} />}
          </FieldShell>
          <FieldShell label="Nome da sua empresa" error={errors.empresa}>
            {(p) => <input {...p} className={inputCls} value={value.empresa} maxLength={80} autoComplete="organization" placeholder="Ex.: Studio Web" onChange={(e) => set({ empresa: e.target.value })} />}
          </FieldShell>
        </div>
        <p className="text-xs text-ink-muted">
          Nas mensagens: <em>&ldquo;Sou {value.nome.split(" ")[0] || "Ana"}, da {value.empresa || "Studio Web"}…&rdquo;</em>
        </p>
      </div>
    </>
  );
}

// ── Passo 2 ───────────────────────────────────────────────────────────
type S2 = { uf: string; municipioIbge: number | null; bairros: string[] };

function Step2({
  value,
  onChange,
  errors,
  cidades,
  estados,
  ufs,
}: {
  value: S2;
  onChange: (v: S2) => void;
  errors: Record<string, string>;
  cidades: WizardInitial["cidades"];
  estados: WizardInitial["estados"];
  ufs: string[];
}) {
  const [bairros, setBairros] = useState<{ bairro: string; total: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const cidadesUf = cidades.filter((c) => c.uf === value.uf).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  useEffect(() => {
    if (!value.municipioIbge) return;
    let alive = true;
    setLoading(true);
    fetchBairros(value.municipioIbge)
      .then((list) => alive && setBairros(list))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [value.municipioIbge]);

  const nq = normalizeTerm(q);
  const filtered = (nq ? bairros.filter((b) => normalizeTerm(b.bairro).includes(nq)) : bairros).slice(0, 80);
  const toggle = (b: string) => onChange({ ...value, bairros: value.bairros.includes(b) ? value.bairros.filter((x) => x !== b) : [...value.bairros, b].slice(0, 30) });

  return (
    <>
      <StepTitle title="Onde estão seus clientes?" subtitle="Escolha a cidade e, se quiser, os bairros. Sem bairro = cidade toda." />
      <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
        <div className="card-soft space-y-4 p-5 sm:p-6">
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <FieldShell label="Estado">
              {(p) => (
                <select {...p} className={inputCls} value={value.uf} onChange={(e) => onChange({ uf: e.target.value, municipioIbge: null, bairros: [] })}>
                  {ufs.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              )}
            </FieldShell>
            <FieldShell label="Cidade" error={errors.municipioIbge}>
              {(p) => (
                <select {...p} className={inputCls} value={value.municipioIbge ?? ""} onChange={(e) => onChange({ ...value, municipioIbge: Number(e.target.value) || null, bairros: [] })}>
                  <option value="" disabled>
                    Escolha…
                  </option>
                  {cidadesUf.map((c) => (
                    <option key={c.ibge} value={c.ibge}>
                      {c.nome} · {fmtN(c.total)} empresas
                    </option>
                  ))}
                </select>
              )}
            </FieldShell>
          </div>
          <p className="text-xs text-ink-muted">
            {estados.find((e) => e.sigla === value.uf)?.nome ?? value.uf}: por enquanto a base cobre {cidadesUf.map((c) => c.nome).join(", ")}. Novas cidades
            entram nas próximas atualizações.
          </p>

          {value.municipioIbge && (
            <div className="space-y-2 border-t border-line pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-ink">Bairros</span>
                <span className="text-xs text-ink-muted">{value.bairros.length ? `${value.bairros.length} escolhido(s)` : "Cidade toda"}</span>
              </div>
              {value.bairros.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {value.bairros.map((b) => (
                    <button key={b} type="button" onClick={() => toggle(b)} className="inline-flex h-7 items-center gap-1 rounded-full bg-brand-soft px-2.5 text-xs font-medium text-brand hover:bg-brand/15" aria-label={`Remover ${titleCase(b)}`}>
                      {titleCase(b)} <X className="size-3" />
                    </button>
                  ))}
                </div>
              )}
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
                <input className={cn(inputCls, "pl-9")} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar bairro…" aria-label="Buscar bairro" />
              </div>
              <div className="max-h-56 overflow-y-auto rounded-lg border border-line" role="listbox" aria-multiselectable aria-label="Bairros">
                {loading ? (
                  <div className="space-y-2 p-3">
                    {Array.from({ length: 5 }, (_, i) => (
                      <div key={i} className="h-5 animate-pulse rounded bg-surface" />
                    ))}
                  </div>
                ) : filtered.length === 0 ? (
                  <p className="p-3 text-sm text-ink-muted">Nenhum bairro encontrado.</p>
                ) : (
                  filtered.map((b) => {
                    const on = value.bairros.includes(b.bairro);
                    return (
                      <button
                        key={b.bairro}
                        type="button"
                        role="option"
                        aria-selected={on}
                        onClick={() => toggle(b.bairro)}
                        className={cn("flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-surface", on && "bg-brand-soft/60")}
                      >
                        <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-brand bg-brand text-white" : "border-[#C9C9CE]")}>
                          {on && <Check className="size-3" />}
                        </span>
                        <span className="flex-1 truncate text-ink">{titleCase(b.bairro)}</span>
                        <span className="text-xs text-ink-muted tabular-nums">{fmtN(b.total)}</span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="card-soft relative isolate h-72 overflow-hidden md:h-auto md:min-h-[420px]">
          <CityMap municipioIbge={value.municipioIbge} />
          {!value.municipioIbge && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[500] flex items-center gap-2 rounded-lg bg-white/95 px-3 py-2 text-xs text-ink-muted shadow-card">
              <MapPin className="size-3.5 text-brand" /> Escolha uma cidade para ver a região
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ── Passo 3 ───────────────────────────────────────────────────────────
type S3 = { nicho: string | null; portes: Porte[]; abertura: Abertura; soMatriz: boolean; soCelular: boolean; excluirAbordadas: boolean; semSite: boolean };
const POPULARES = ["dentistas", "academias", "saloes-de-beleza", "restaurantes", "pet-shops", "oficinas-mecanicas", "imobiliarias", "advocacia", "contabilidade", "clinicas-medicas"];

function searchNichos(q: string): Nicho[] {
  const nq = normalizeTerm(q);
  if (!nq) return [];
  const scored = NICHOS.map((n) => {
    const nome = normalizeTerm(n.nome);
    let score = 0;
    if (nome.startsWith(nq)) score = 3;
    else if (n.termos.some((t) => t.startsWith(nq))) score = 2;
    else if (nome.includes(nq) || n.termos.some((t) => t.includes(nq) || nq.includes(t))) score = 1;
    return { n, score };
  }).filter((x) => x.score > 0);
  return scored.sort((a, b) => b.score - a.score || a.n.nome.localeCompare(b.n.nome)).slice(0, 8).map((x) => x.n);
}

function Step3({ value, onChange, errors, cidadeNome, bairros }: { value: S3; onChange: (v: S3) => void; errors: Record<string, string>; cidadeNome: string; bairros: string[] }) {
  const set = (patch: Partial<S3>) => onChange({ ...value, ...patch });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState<{ loading: boolean; total: number | null; error?: string }>({ loading: false, total: null });
  const selected = NICHOS.find((n) => n.slug === value.nicho) ?? null;
  const results = searchNichos(q);
  const reqId = useRef(0);

  // Prévia ao vivo de quantas empresas os filtros encontram
  useEffect(() => {
    if (!value.nicho) return;
    const id = ++reqId.current;
    setCount((c) => ({ ...c, loading: true }));
    const t = setTimeout(async () => {
      const r = await previewCount(value);
      if (id !== reqId.current) return;
      setCount("total" in r ? { loading: false, total: r.total } : { loading: false, total: null, error: r.error });
    }, 350);
    return () => clearTimeout(t);
  }, [value]);

  const togglePorte = (p: Porte) => set({ portes: value.portes.includes(p) ? value.portes.filter((x) => x !== p) : [...value.portes, p] });
  const onde = bairros.length ? `${bairros.slice(0, 2).map(titleCase).join(", ")}${bairros.length > 2 ? ` +${bairros.length - 2}` : ""} · ${cidadeNome}` : cidadeNome;

  return (
    <>
      <StepTitle title="Quem você quer abordar?" subtitle="Digite do seu jeito: dentista, academia, salão, oficina…" />
      <div className="card-soft space-y-5 p-5 sm:p-6">
        <FieldShell label="Tipo de negócio" error={errors.nicho}>
          {(p) => (
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
              <input
                {...p}
                role="combobox"
                aria-expanded={open && results.length > 0}
                aria-controls="nichos-lista"
                aria-autocomplete="list"
                className={cn(inputCls, "pl-9")}
                value={q}
                placeholder={selected ? `${selected.nome} (troque digitando outro)` : "Ex.: dentista"}
                onChange={(e) => {
                  setQ(e.target.value);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 120)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results[0]) {
                    e.preventDefault();
                    set({ nicho: results[0].slug });
                    setQ("");
                    setOpen(false);
                  }
                }}
              />
              {open && results.length > 0 && (
                <ul id="nichos-lista" role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-lg border border-line bg-white p-1 shadow-float">
                  {results.map((n) => (
                    <li key={n.slug} role="option" aria-selected={n.slug === value.nicho}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          set({ nicho: n.slug });
                          setQ("");
                          setOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm hover:bg-surface"
                      >
                        <span className="text-ink">{n.nome}</span>
                        <span className="text-xs text-ink-muted">{n.categoria}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </FieldShell>

        {selected ? (
          <div className="-mt-2 flex items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 font-medium text-brand">
              <Check className="size-3.5" /> {selected.nome}
            </span>
            <span className="text-xs text-ink-muted">{selected.categoria}</span>
          </div>
        ) : (
          <div className="-mt-2 flex flex-wrap gap-2">
            {POPULARES.map((slug) => {
              const n = NICHOS.find((x) => x.slug === slug)!;
              return (
                <Pill key={slug} active={false} onClick={() => set({ nicho: slug })}>
                  {n.nome}
                </Pill>
              );
            })}
          </div>
        )}

        <div className="space-y-4 border-t border-line pt-5">
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">
              Porte <span className="font-normal text-ink-muted">(nenhum marcado = todos)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {PORTES.map((p) => (
                <Pill key={p} active={value.portes.includes(p)} onClick={() => togglePorte(p)}>
                  {PORTE_LABEL[p]}
                </Pill>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">Tempo de abertura</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ABERTURAS) as Abertura[]).map((a) => (
                <Pill key={a} active={value.abertura === a} onClick={() => set({ abertura: a })}>
                  {ABERTURAS[a].label}
                </Pill>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Toggle label="Só celular" hint="Telefones que podem ter WhatsApp" checked={value.soCelular} onChange={(v) => set({ soCelular: v })} />
            <Toggle label="Só matriz" hint="Ignora filiais" checked={value.soMatriz} onChange={(v) => set({ soMatriz: v })} />
            <Toggle label="Excluir já abordadas" hint="Não repete empresas de campanhas anteriores" checked={value.excluirAbordadas} onChange={(v) => set({ excluirAbordadas: v })} />
            <Toggle label="Só empresas sem site" hint="Verificamos de graça se a empresa já tem site" checked={value.semSite} onChange={(v) => set({ semSite: v })} />
          </div>
        </div>
      </div>

      {/* Prévia */}
      <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-white p-4" aria-live="polite">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          {count.loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
        </span>
        <p className="text-sm text-ink">
          {!selected ? (
            "Escolha o tipo de negócio para eu contar as empresas."
          ) : count.error ? (
            count.error
          ) : count.total === null ? (
            "Contando…"
          ) : (
            <>
              Encontrei <strong className="tabular-nums">{fmtN(count.total)}</strong> {selected.nome.toLowerCase()} em {onde}.
            </>
          )}
        </p>
      </div>
    </>
  );
}

function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={cn("flex items-start gap-3 rounded-lg border border-line p-3", disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-[#D4D4D8]")}>
      <Switch checked={checked} onCheckedChange={(v) => onChange(Boolean(v))} disabled={disabled} className="mt-0.5 data-checked:bg-brand" />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
    </label>
  );
}

// ── Passo 4 ───────────────────────────────────────────────────────────
function WhatsAppBox() {
  const { instances, openConnect } = useChannels();
  const conectado = instances.find((i) => i.status === "connected");
  if (conectado)
    return (
      <div className="grid aspect-square place-items-center rounded-xl border border-success/30 bg-success-soft p-4 text-center">
        <div className="space-y-2">
          <CheckCircle2 className="mx-auto size-10 text-success" />
          <p className="text-sm font-semibold text-ink">WhatsApp conectado</p>
          <p className="text-xs text-ink-muted tabular-nums">{formatNumero(conectado.numero)}</p>
        </div>
      </div>
    );
  return (
    <div className="grid aspect-square place-items-center rounded-xl border border-dashed border-line bg-surface p-4 text-center">
      <div className="space-y-3">
        <QrCode className="mx-auto size-10 text-ink-muted/60" />
        <Button type="button" onClick={() => openConnect()} className="bg-brand text-white hover:bg-brand-hover">
          Gerar QR Code
        </Button>
        <p className="text-xs text-ink-muted">Se preferir, conecte depois pela barra lateral.</p>
      </div>
    </div>
  );
}

function Step4() {
  return (
    <>
      <StepTitle title="Conecte seu WhatsApp" subtitle="As mensagens saem do seu próprio número, como se você tivesse digitado." />
      <div className="card-soft grid gap-6 p-5 sm:p-6 md:grid-cols-[1fr_220px]">
        <ol className="space-y-4 text-sm">
          {[
            ["Abra o WhatsApp no celular", "Use o número que vai conversar com os clientes."],
            ["Toque em Aparelhos conectados", "No Android fica nos três pontinhos; no iPhone, em Configurações."],
            ["Escaneie o QR Code", "Pronto: o status muda para conectado na hora."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span>
              <span>
                <span className="block font-medium text-ink">{t}</span>
                <span className="block text-ink-muted">{d}</span>
              </span>
            </li>
          ))}
        </ol>
        <WhatsAppBox />
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-ink-muted">
        <Smartphone className="size-3.5" /> Seu número fica seguro: enviamos em lotes, com intervalos e limite diário para evitar bloqueios.
      </p>
    </>
  );
}
